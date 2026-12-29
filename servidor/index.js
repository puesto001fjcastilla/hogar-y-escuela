// Servidor de cobros y códigos (Cloudflare Workers). También sirve los archivos de la app.
// Secretos, que se ponen en el panel de Cloudflare y nunca aquí:
//   STRIPE_CLAVE, STRIPE_FIRMA, STRIPE_PRECIO, FIREBASE_CUENTA (el JSON de la cuenta de servicio) y ADMIN_CORREO.
class Fallo extends Error{constructor(estado,claro){super(claro);this.estado=estado}}
const J=(o,estado=200)=>new Response(JSON.stringify(o),{status:estado,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const enc=new TextEncoder(),DIA=864e5,SIEMPRE=Date.UTC(2099,0,1);
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const de64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const RSA={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};

/* quién llama: se comprueba la firma de Google de su sesión de Firebase */
let claves=null;
async function clavesGoogle(renueva){
  if(!claves||renueva||claves.hasta<Date.now()){
    const r=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');if(!r.ok)throw Error('claves de Google');
    claves={hasta:Date.now()+36e5,k:(await r.json()).keys}}
  return claves.k}
async function quien(req,env){
  const no=()=>new Fallo(401,'Vuelve a entrar con tu usuario.'),t=(req.headers.get('Authorization')||'').replace(/^Bearer /,'').split('.');if(t.length!==3)throw no();
  let c,d,f;try{c=JSON.parse(new TextDecoder().decode(de64(t[0])));d=JSON.parse(new TextDecoder().decode(de64(t[1])));f=de64(t[2])}catch{throw no()}
  if(c.alg!=='RS256')throw no();
  const k=(await clavesGoogle()).find(x=>x.kid===c.kid)||(await clavesGoogle(true)).find(x=>x.kid===c.kid);if(!k)throw no();
  const llave=await crypto.subtle.importKey('jwk',{kty:k.kty,n:k.n,e:k.e},RSA,false,['verify']),s=Date.now()/1000;
  if(!await crypto.subtle.verify(RSA,llave,f,enc.encode(t[0]+'.'+t[1])))throw no();
  if(d.aud!==env.PROYECTO||d.iss!=='https://securetoken.google.com/'+env.PROYECTO||!(d.exp>s)||!(d.iat<=s+60)||typeof d.sub!=='string'||!/^[\w-]{1,128}$/.test(d.sub))throw no();
  return{uid:d.sub,correo:d.email||'',admin:!!env.ADMIN_CORREO&&d.email_verified===true&&(d.email||'').toLowerCase()===env.ADMIN_CORREO.trim().toLowerCase()}}

/* Firestore, con la cuenta de servicio */
let pase=null;
async function paseGoogle(env){
  if(pase&&pase.hasta>Date.now())return pase.t;
  const c=JSON.parse(env.FIREBASE_CUENTA),s=Math.floor(Date.now()/1000),p=o=>b64(enc.encode(JSON.stringify(o)));
  const cuerpo=p({alg:'RS256',typ:'JWT'})+'.'+p({iss:c.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:'https://oauth2.googleapis.com/token',iat:s,exp:s+3600});
  const llave=await crypto.subtle.importKey('pkcs8',de64(c.private_key.replace(/-----[^-]+-----|\s/g,'')),RSA,false,['sign']);
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:cuerpo+'.'+b64(await crypto.subtle.sign(RSA,llave,enc.encode(cuerpo)))})});
  if(!r.ok)throw Error('pase de Google '+r.status);
  pase={t:(await r.json()).access_token,hasta:Date.now()+50*6e4};return pase.t}
const aV=v=>v instanceof Date?{timestampValue:v.toISOString()}:typeof v==='number'?{integerValue:String(Math.round(v))}:typeof v==='boolean'?{booleanValue:v}:{stringValue:String(v)};
const deV=v=>'timestampValue'in v?new Date(v.timestampValue):'integerValue'in v?+v.integerValue:'booleanValue'in v?v.booleanValue:v.stringValue;
const plano=d=>Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,deV(v)])),campos=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,aV(v)]));
const raiz=env=>`projects/${env.PROYECTO}/databases/(default)/documents`;
async function fire(env,metodo,ruta,cuerpo){
  return fetch('https://firestore.googleapis.com/v1/'+raiz(env)+ruta,{method:metodo,headers:{Authorization:'Bearer '+await paseGoogle(env),'Content-Type':'application/json'},body:cuerpo&&JSON.stringify(cuerpo)})}
async function lee(env,doc){const r=await fire(env,'GET','/'+doc);if(r.status===404)return null;if(!r.ok)throw Error('leer '+r.status);const d=await r.json();return{...plano(d),_v:d.updateTime}}
const escribe=(env,doc,o,cond)=>({update:{name:raiz(env)+'/'+doc,fields:campos(o)},updateMask:{fieldPaths:Object.keys(o)},...(cond?{currentDocument:cond}:{})});
// Todo o nada. Devuelve false si alguien cambió algo a la vez.
async function graba(env,writes){const r=await fire(env,'POST',':commit',{writes});if(r.ok)return true;if(r.status===409||r.status===400&&(await r.text()).includes('FAILED_PRECONDITION'))return false;throw Error('grabar '+r.status)}

/* Stripe */
async function stripe(env,metodo,ruta,datos){
  const r=await fetch('https://api.stripe.com/v1/'+ruta,{method:metodo,headers:{Authorization:'Bearer '+env.STRIPE_CLAVE},body:datos&&new URLSearchParams(datos)}),j=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(Error('Stripe '+r.status+' '+(j.error?.code||j.error?.type||'')),{codigo:j.error?.code});return j}
async function firmaOk(env,cab,cuerpo){
  const p=(cab||'').split(',').map(x=>x.split('=')),t=p.find(x=>x[0]==='t')?.[1];if(!t||Math.abs(Date.now()/1000-t)>300)return false;
  const k=await crypto.subtle.importKey('raw',enc.encode(env.STRIPE_FIRMA),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  for(const[n,v]of p)if(n==='v1'&&/^[0-9a-f]{64}$/.test(v)&&await crypto.subtle.verify('HMAC',k,Uint8Array.from(v.match(/../g),h=>parseInt(h,16)),enc.encode(t+'.'+cuerpo)))return true;
  return false}
// Hasta cuándo da acceso una suscripción. Si falla un cobro, una semana de margen mientras Stripe lo reintenta.
export function hastaCuando(s){
  const i=s.items?.data||[],fin=Math.max(s.current_period_end||0,...i.map(x=>x.current_period_end||0)),ini=Math.max(s.current_period_start||0,...i.map(x=>x.current_period_start||0));
  if(s.status==='active'||s.status==='trialing')return s.cancel_at_period_end||s.cancel_at?Math.min(fin,s.cancel_at||fin)*1000:fin*1000+2*DIA;
  if(s.status==='past_due')return ini*1000+7*DIA;
  return 0}
// Se pregunta a Stripe el estado actual: así da igual en qué orden lleguen los avisos.
async function aplica(env,id){
  const s=await stripe(env,'GET','subscriptions/'+encodeURIComponent(id)),uid=s.metadata?.uid;if(!uid||!/^[\w-]{1,128}$/.test(uid))return;
  const h=hastaCuando(s),a=await lee(env,'accesos/'+uid);
  if(!a&&!h)return;
  if(a?.suscripcion&&a.suscripcion!==s.id&&h<=+(a.pago||0))return;
  if(!await graba(env,[escribe(env,'accesos/'+uid,{pago:new Date(h),suscripcion:s.id,cliente:typeof s.customer==='string'?s.customer:s.customer.id,seCancela:!!(s.cancel_at_period_end||s.cancel_at)})]))throw Error('acceso ocupado')}

let precio=null;
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const limpia=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,40);
const cuerpoJ=async r=>{try{const o=await r.json();return o&&typeof o==='object'?o:{}}catch{return{}}};
const RUTAS={
'GET precio':async(r,env)=>{
  if(!precio||precio.hasta<Date.now()){const p=await stripe(env,'GET','prices/'+env.STRIPE_PRECIO);precio={hasta:Date.now()+36e5,o:{centimos:p.unit_amount,moneda:p.currency,cada:p.recurring?.interval||''}}}
  return precio.o},
'GET yo':async(r,env)=>({admin:(await quien(r,env)).admin}),
'POST pagar':async(r,env)=>{
  const u=await quien(r,env),a=await lee(env,'accesos/'+u.uid),web=new URL(r.url).origin;
  if(a?.suscripcion&&+a.pago>Date.now())throw new Fallo(409,'Ya tienes una suscripción activa.');
  const s=await stripe(env,'POST','checkout/sessions',{mode:'subscription','line_items[0][price]':env.STRIPE_PRECIO,'line_items[0][quantity]':'1',client_reference_id:u.uid,'subscription_data[metadata][uid]':u.uid,locale:'es',success_url:web+'/?pago=ok',cancel_url:web+'/',...(a?.cliente?{customer:a.cliente}:u.correo?{customer_email:u.correo}:{})});
  return{url:s.url}},
'POST gestionar':async(r,env)=>{
  const u=await quien(r,env),a=await lee(env,'accesos/'+u.uid);if(!a?.cliente)throw new Fallo(404,'No tienes ninguna suscripción.');
  return{url:(await stripe(env,'POST','billing_portal/sessions',{customer:a.cliente,return_url:new URL(r.url).origin+'/',locale:'es'})).url}},
// Antes de borrar la cuenta: se deja de cobrar en ese momento.
'POST baja':async(r,env)=>{
  const u=await quien(r,env),a=await lee(env,'accesos/'+u.uid);
  if(a?.cliente){const l=await stripe(env,'GET','subscriptions?limit=100&customer='+encodeURIComponent(a.cliente));for(const s of l.data)try{await stripe(env,'DELETE','subscriptions/'+s.id)}catch(e){if(e.codigo!=='resource_missing')throw e}}
  if(a){const x=await fire(env,'DELETE','/accesos/'+u.uid);if(!x.ok&&x.status!==404)throw Error('borrar '+x.status)}
  return{ok:true}},
'POST codigo':async(r,env)=>{
  const u=await quien(r,env),c=limpia((await cuerpoJ(r)).codigo);if(c.length<8)throw new Fallo(400,'Ese código no es válido.');
  for(let n=0;n<4;n++){
    const k=await lee(env,'codigos/'+c);if(!k||!k.activo)throw new Fallo(400,'Ese código no es válido.');
    if(await lee(env,`codigos/${c}/usos/${u.uid}`))throw new Fallo(409,'Ya has usado este código.');
    if(k.usos>=k.max)throw new Fallo(409,'Ese código ya se ha usado.');
    const a=await lee(env,'accesos/'+u.uid),h=Math.max(k.dias?Date.now()+k.dias*DIA:SIEMPRE,+(a?.codigo||0));
    if(await graba(env,[escribe(env,'codigos/'+c,{usos:k.usos+1},{updateTime:k._v}),escribe(env,`codigos/${c}/usos/${u.uid}`,{fecha:new Date()},{exists:false}),escribe(env,'accesos/'+u.uid,{codigo:new Date(h)})]))return{ok:true}}
  throw new Fallo(409,'Inténtalo otra vez dentro de un momento.')},
'GET codigos':async(r,env)=>{
  if(!(await quien(r,env)).admin)throw new Fallo(403,'Solo para quien administra la app.');
  const x=await fire(env,'GET','/codigos?pageSize=300');if(!x.ok)throw Error('codigos '+x.status);
  return{codigos:((await x.json()).documents||[]).map(d=>({codigo:d.name.split('/').pop(),...plano(d)}))}},
'POST codigos':async(r,env)=>{
  if(!(await quien(r,env)).admin)throw new Fallo(403,'Solo para quien administra la app.');
  const o=await cuerpoJ(r);
  if(o.quitar){const c=limpia(o.quitar);if(!await graba(env,[escribe(env,'codigos/'+c,{activo:false},{exists:true})]))throw new Fallo(404,'Ese código no existe.');return{ok:true}}
  const n=(v,m,x)=>Math.min(x,Math.max(m,Math.round(+v)||m)),c=[...crypto.getRandomValues(new Uint8Array(12))].map(b=>ABC[b%32]).join('');
  if(!await graba(env,[escribe(env,'codigos/'+c,{activo:true,usos:0,max:n(o.max,1,1000),dias:n(o.dias,0,3650),nota:String(o.nota||'').slice(0,80),creado:new Date()},{exists:false})]))throw Error('código repetido');
  return{codigo:c}},
'POST stripe':async(r,env)=>{
  const t=await r.text();if(!await firmaOk(env,r.headers.get('Stripe-Signature'),t))throw new Fallo(400,'Firma no válida.');
  const e=JSON.parse(t),o=e.data?.object||{},id=o.object==='subscription'?o.id:o.object==='checkout.session'?o.subscription:null;
  if(id)await aplica(env,typeof id==='string'?id:id.id);return{ok:true}}};

export default{async fetch(req,env){
  const u=new URL(req.url);if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(req);
  const f=RUTAS[req.method+' '+u.pathname.slice(5)];if(!f)return J({error:'No existe.'},404);
  try{return J(await f(req,env))}
  catch(e){if(e instanceof Fallo)return J({error:e.message},e.estado);console.error(u.pathname,e.message);return J({error:'No ha funcionado. Inténtalo dentro de un momento.'},500)}}};
