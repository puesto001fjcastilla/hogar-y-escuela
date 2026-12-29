// node servidor/prueba.mjs : prueba el servidor con Google, Firestore y Stripe simulados. No usa la red.
import{readFileSync}from'node:fs';import assert from'node:assert/strict';import{webcrypto as wc,createHmac}from'node:crypto';
globalThis.crypto??=wc;
const{default:srv,hastaCuando}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('./index.js',import.meta.url))).toString('base64'));
const RSA={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])};
const par=await wc.subtle.generateKey(RSA,true,['sign','verify']),otro=await wc.subtle.generateKey(RSA,true,['sign','verify']),jwk={...await wc.subtle.exportKey('jwk',par.publicKey),kid:'k1'};
const pem='-----BEGIN PRIVATE KEY-----\n'+Buffer.from(await wc.subtle.exportKey('pkcs8',par.privateKey)).toString('base64').replace(/.{64}/g,'$&\n')+'\n-----END PRIVATE KEY-----\n';
const env={PROYECTO:'proy',ADMIN_CORREO:'Jefe@x.test',STRIPE_CLAVE:'simulada',STRIPE_FIRMA:'firma-simulada',STRIPE_PRECIO:'precio1',FIREBASE_CUENTA:JSON.stringify({client_email:'s@x',private_key:pem}),ASSETS:{fetch:()=>new Response('app')}};
const docs=new Map(),subs=new Map(),pedidos=[];let ver=0,choque=0;
const R=(o,s=200)=>new Response(JSON.stringify(o),{status:s}),ID='projects/proy/databases/(default)/documents/';
globalThis.fetch=async(u,o={})=>{u=String(u);const m=o.method||'GET';
  if(u.includes('/jwk/'))return R({keys:[jwk]});
  if(u.includes('oauth2'))return R({access_token:'pase'});
  if(u.includes('firestore')){const p=u.split('/documents')[1];
    if(p===':commit'){const{writes}=JSON.parse(o.body);if(choque-->0)return R({error:{status:'ABORTED'}},409);
      for(const w of writes){const d=docs.get(w.update.name.slice(ID.length)),c=w.currentDocument;if(c&&(c.exists===true&&!d||c.exists===false&&d||c.updateTime&&d?.updateTime!==c.updateTime))return R({error:{status:'FAILED_PRECONDITION'}},400)}
      for(const w of writes){const n=w.update.name.slice(ID.length);docs.set(n,{name:w.update.name,fields:{...docs.get(n)?.fields,...w.update.fields},updateTime:'v'+ ++ver})}return R({})}
    if(p.startsWith('/codigos?'))return R({documents:[...docs].filter(([k])=>/^codigos\/\w+$/.test(k)).map(x=>x[1])});
    const n=p.slice(1);if(m==='DELETE'){docs.delete(n);return R({})}return docs.has(n)?R(docs.get(n)):R({},404)}
  if(u.includes('stripe')){const p=u.split('/v1/')[1],b=Object.fromEntries(new URLSearchParams(o.body||''));pedidos.push([m,p,b]);
    if(p.startsWith('prices'))return R({unit_amount:500,currency:'eur',recurring:{interval:'month'}});
    if(p==='checkout/sessions')return R({url:'https://stripe/pago'});if(p==='billing_portal/sessions')return R({url:'https://stripe/portal'});
    if(p.startsWith('subscriptions?'))return R({data:[...subs.values()].filter(s=>s.status!=='canceled')});
    const s=subs.get(p.slice(14));if(m==='DELETE')s.status='canceled';return s?R(s):R({error:{code:'resource_missing'}},404)}
  throw Error('red inesperada '+u)};
const e=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),S=()=>Math.floor(Date.now()/1000);
async function ses(uid,x={},llave=par.privateKey){const c=e({alg:'RS256',kid:'k1'})+'.'+e({aud:'proy',iss:'https://securetoken.google.com/proy',sub:uid,iat:S()-5,exp:S()+3000,email:uid+'@x.test',email_verified:true,...x});return c+'.'+Buffer.from(await wc.subtle.sign(RSA,llave,Buffer.from(c))).toString('base64url')}
const pide=async(m,r,t,b)=>{const x=await srv.fetch(new Request('https://app.test/api/'+r,{method:m,headers:t?{Authorization:'Bearer '+t}:{},body:b&&JSON.stringify(b)}),env);return{s:x.status,...await x.json()}};
const aviso=async(o,clave=env.STRIPE_FIRMA,t=S())=>{const b=JSON.stringify({data:{object:o}}),f=createHmac('sha256',clave).update(t+'.'+b).digest('hex');return(await srv.fetch(new Request('https://app.test/api/stripe',{method:'POST',headers:{'Stripe-Signature':`t=${t},v1=${f}`},body:b}),env)).status};
const sub=(id,uid,status,x={})=>{const s={object:'subscription',id,status,customer:'cli-'+uid,metadata:{uid},items:{data:[{current_period_start:S()-100,current_period_end:S()+30*86400}]},...x};subs.set(id,s);return s};
const campo=(uid,c)=>docs.get('accesos/'+uid)?.fields[c],pago=uid=>new Date(campo(uid,'pago')?.timestampValue||0).getTime(),abierto=uid=>pago(uid)>Date.now();
let n=0;const P=async(t,f)=>{await f();n++;console.log('bien:',t)};
console.error=()=>{};
const ana=await ses('ana'),leo=await ses('leo'),jefe=await ses('jefe');

await P('sirve la app fuera de /api',async()=>assert.equal(await(await srv.fetch(new Request('https://app.test/'),env)).text(),'app'));
await P('rechaza sesiones falsas, caducadas o de otro proyecto',async()=>{for(const t of[null,'a.b.c',await ses('ana',{},otro.privateKey),await ses('ana',{exp:S()-1}),await ses('ana',{aud:'otro'}),await ses('ana',{iss:'x'}),await ses('../x'),e({alg:'none',kid:'k1'})+'.'+ana.split('.')[1]+'.'])assert.equal((await pide('POST','pagar',t)).s,401)});
await P('precio y página de pago',async()=>{assert.equal((await pide('GET','precio')).centimos,500);const r=await pide('POST','pagar',ana);assert.equal(r.url,'https://stripe/pago');const b=pedidos.at(-1)[2];assert.equal(b['subscription_data[metadata][uid]'],'ana');assert.equal(b['line_items[0][price]'],'precio1');assert.equal(b.success_url,'https://app.test/?pago=ok')});
await P('avisos con firma mala o vieja no hacen nada',async()=>{const s=sub('s1','ana','active');assert.equal(await aviso(s,'otra'),400);assert.equal(await aviso(s,undefined,S()-900),400);assert.equal(docs.size,0)});
await P('pagar abre el acceso',async()=>{assert.equal(await aviso({object:'checkout.session',subscription:'s1'}),200);assert.ok(abierto('ana'));assert.ok(!abierto('leo'))});
await P('no deja suscribirse dos veces',async()=>assert.equal((await pide('POST','pagar',ana)).s,409));
await P('un aviso atrasado no cierra a quien paga',async()=>{await aviso({...subs.get('s1'),status:'canceled'});assert.ok(abierto('ana'));await aviso(sub('s0','ana','canceled'));assert.ok(abierto('ana'))});
await P('cobro fallido: una semana de margen y después se cierra',async()=>{subs.get('s1').status='past_due';await aviso(subs.get('s1'));assert.ok(abierto('ana')&&pago('ana')<Date.now()+8*864e5);subs.get('s1').status='unpaid';await aviso(subs.get('s1'));assert.ok(!abierto('ana'))});
await P('cancelar mantiene lo pagado, sin días de más',async()=>{const s=subs.get('s1');Object.assign(s,{status:'active',cancel_at_period_end:true});assert.equal(hastaCuando(s),s.items.data[0].current_period_end*1000);await aviso(s);assert.ok(abierto('ana'));assert.equal(campo('ana','seCancela').booleanValue,true)});
await P('fechas en el formato antiguo de Stripe',async()=>assert.ok(hastaCuando({status:'active',current_period_end:S()+100})>Date.now()));
await P('dejar de pagar cierra el acceso',async()=>{subs.get('s1').status='canceled';await aviso(subs.get('s1'));assert.ok(!abierto('ana'))});
await P('volver a pagar usa el mismo cliente',async()=>{await pide('POST','pagar',ana);assert.equal(pedidos.at(-1)[2].customer,'cli-ana');await aviso(sub('s2','ana','active'));assert.ok(abierto('ana'))});
await P('gestionar solo si hay suscripción',async()=>{assert.equal((await pide('POST','gestionar',ana)).url,'https://stripe/portal');assert.equal((await pide('POST','gestionar',leo)).s,404)});
let cod;
await P('solo quien administra crea y ve códigos',async()=>{assert.equal((await pide('POST','codigos',ana,{})).s,403);assert.equal((await pide('GET','codigos',ana)).s,403);assert.equal((await pide('GET','codigos',await ses('x',{email:'jefe@x.test',email_verified:false}))).s,403);assert.equal((await pide('GET','yo',jefe)).admin,true);cod=(await pide('POST','codigos',jefe,{max:1,dias:0})).codigo;assert.match(cod,/^[A-Z2-9]{12}$/)});
await P('un código abre sin pagar y no se repite',async()=>{assert.equal((await pide('POST','codigo',leo,{codigo:'NOEXISTE99'})).s,400);assert.equal((await pide('POST','codigo',leo,{codigo:cod.toLowerCase().replace(/(....)/g,'$1-')})).ok,true);assert.ok(campo('leo','codigo').timestampValue.startsWith('2099'));assert.equal((await pide('POST','codigo',leo,{codigo:cod})).s,409);assert.equal((await pide('POST','codigo',ana,{codigo:cod})).s,409)});
await P('dos personas a la vez no gastan el mismo uso',async()=>{const c=(await pide('POST','codigos',jefe,{max:1,dias:30})).codigo,t=await Promise.all(['p1','p2','p3'].map(async u=>pide('POST','codigo',await ses(u),{codigo:c})));assert.equal(t.filter(x=>x.ok).length,1)});
await P('si hay un choque, reintenta',async()=>{const c=(await pide('POST','codigos',jefe,{max:2})).codigo;choque=2;assert.equal((await pide('POST','codigo',await ses('p9'),{codigo:c})).ok,true)});
await P('un código retirado deja de servir',async()=>{const c=(await pide('POST','codigos',jefe,{max:5})).codigo;await pide('POST','codigos',jefe,{quitar:c});assert.equal((await pide('POST','codigo',await ses('p8'),{codigo:c})).s,400);assert.equal((await pide('GET','codigos',jefe)).codigos.length,4)});
await P('borrar la cuenta corta el cobro y no reaparece',async()=>{assert.equal((await pide('POST','baja',ana)).ok,true);assert.equal(subs.get('s2').status,'canceled');await aviso(subs.get('s2'));assert.ok(!docs.has('accesos/ana'))});
await P('los fallos internos no cuentan detalles',async()=>{const f=globalThis.fetch;globalThis.fetch=async u=>String(u).includes('stripe')?R({error:{code:'secreto'}},500):f(u);const r=await pide('POST','pagar',leo);assert.equal(r.s,500);assert.ok(!JSON.stringify(r).includes('secreto'));globalThis.fetch=f});
console.log(n+' pruebas correctas');
