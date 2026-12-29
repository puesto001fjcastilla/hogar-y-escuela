{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DIA=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'],MES=L('enero;febrero;marzo;abril;mayo;junio;julio;agosto;septiembre;octubre;noviembre;diciembre');
const cap=s=>s[0].toUpperCase()+s.slice(1),p2=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),D=s=>{const[a,b,c]=s.split('-');return new Date(a,b-1,c)};
const add=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)},wd=s=>(D(s).getDay()+6)%7,mon=s=>add(s,-wd(s)),hoy=()=>iso(new Date());
const fd=s=>DIA[wd(s)]+' '+D(s).getDate()+' de '+MES[D(s).getMonth()];
const uid=()=>'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let view='hoy',date=hoy(),last=hoy(),dl=null,dirty=false;
const VISTAS={hoy:'Hoy',estudios:'Estudios',casa:'Casa',agenda:'Agenda'};

const VI=['comenzar','lecturas','herramientas','tarde'].map(n=>`<img src="img/bloque-${n}.webp" alt="">`);
const ART={hoy:'Una coneja lee un libro a sus tres crías en el jardín',estudios:'Las crías pintan una hoja en el cuaderno de naturaleza',casa:'La familia de conejos amasa, pone la mesa y barre',agenda:'La familia de conejos sale de casa'};
/* datos: una ficha por elemento; las fichas guardadas sustituyen a la propuesta */
const def=new Map([...BASE,...TAREAS].map(x=>[x.id,x])),store=new Map(),pend={},queue={};
let mode='load',db=null;
const get=id=>store.get(id)||def.get(id);
const all=k=>[...new Map([...def,...store]).values()].filter(x=>x.k===k&&!x.del);
const msg={load:'Conectando con el servidor…',db:'Todo guardado en el servidor',saving:'Guardando en el servidor…',err:'Sin conexión con el servidor. Puedes consultar, pero no se guardará nada. Abre la app con tu cuenta de Claude iniciada y pulsa «Reintentar».'};
function setMode(m){mode=m;pinta(m);$('cp').hidden=!(m==='db'&&db?.pon);pintaCuenta()}
function pinta(m){const e=$('st');e.textContent=msg[m];e.className=m;if(m==='err'){const b=document.createElement('button');b.textContent='Reintentar';b.onclick=()=>location.reload();e.append(' ',b)}}
function save(x){
  if(mode!=='db'){toast(mode==='load'?'Espera un momento: aún estoy conectando con el servidor.':'No se ha guardado: ahora mismo no es posible guardar.');return false}
  x=JSON.parse(JSON.stringify(x));const old=store.get(x.id);store.set(x.id,x);
  pend[x.id]=(pend[x.id]||0)+1;pinta('saving');
  queue[x.id]=(db.nube?db.doc('items/'+x.id).set(x):(queue[x.id]||Promise.resolve()).then(()=>db.doc('items/'+x.id).set(x))).catch(()=>{if(store.get(x.id)===x){old?store.set(x.id,old):store.delete(x.id)}toast('No se ha guardado. Revisa la conexión y repítelo.');render()}).finally(()=>{pend[x.id]--;if(mode==='db'&&!Object.values(pend).some(Boolean))pinta('db')});
  return true}
// Fuera de Claude, las fichas se guardan en este navegador con la misma forma que la base de datos.
const LOCAL='hogar-escuela-local';
function dbLocal(){
  const lee=()=>JSON.parse(localStorage.getItem(LOCAL)||'{}'),escribe=o=>localStorage.setItem(LOCAL,JSON.stringify(o));
  escribe(lee());let avisa=()=>{};
  return{todo:lee,pon(o){escribe(o);avisa()},doc:p=>({set:async x=>{const o=lee();o[p.replace('items/','')]=x;escribe(o)}}),
    collection:()=>({onSnapshot(ok){const emite=()=>ok({docs:Object.entries(lee()).map(([id,x])=>({id,data:()=>x})),metadata:{}});avisa=emite;emite();addEventListener('storage',e=>{if(e.key===LOCAL||e.key===null)emite()})}})}}
// Usuario: la marca indica que en este navegador hay una sesión; sin ella no se carga nada de Firebase.
const MARCA='hogar-escuela-sesion';let user=null;
function marca(v){try{if(v===undefined)return localStorage.getItem(MARCA)==='1';v?localStorage.setItem(MARCA,'1'):localStorage.removeItem(MARCA)}catch{}return false}
const donde=()=>db?.nube?'en tu cuenta':'en este dispositivo';
const LOGOS={mama:'Mamá coneja',verde:'Conejito del chaleco verde',rosa:'Conejita del vestido rosa',amarillo:'Conejito de la bufanda amarilla',lector:'Conejito en el jardín',escoba:'Conejita con la escoba',conejoazul:'Conejo de la chaqueta azul',oca:'Oca con sombrero',ardilla:'Ardilla con bellota',erizocofia:'Eriza con cofia',conejobufanda:'Conejo del abrigo amarillo',ratonfresa:'Ratón con una fresa',gatoazul:'Gatito de la chaqueta azul',tejon:'Tejón con chaleco',rana:'Rana con gabardina',conejorosa:'Conejita de orejas caídas',cerdito:'Cerdito con chaleco',buho:'Búho con gafas',cordero:'Corderito con lazo',zorro:'Zorro con gorra',topo:'Topo jardinero',conejoboina:'Conejo con boina',ratonmoras:'Ratona con moras',nutria:'Nutria con jersey',gatita:'Gatita con vestido',patito:'Patito con sombrero',erizo:'Erizo con chaleco',cobaya:'Cobaya con chaqueta',cervatillo:'Cervatillo con flores',liron:'Lirón dormilón',petirrojo:'Petirrojo con bufanda'};
// Los que además tienen versión animada: mismo nombre acabado en «mov».
const MUEVE=new Set(['erizocofia','conejobufanda','ratonfresa','conejorosa','cerdito','buho','cordero','zorro','topo','conejoboina','ratonmoras','nutria','gatita','patito','erizo','cobaya','cervatillo','liron','petirrojo']);
const quieto=l=>l.replace(/mov$/,'');
const logo=()=>{const l=user?.logo||'',q=quieto(l);return Object.hasOwn(LOGOS,q)&&(q===l||MUEVE.has(q))?l:'mama'};
// Quien pide menos movimiento en su dispositivo ve la imagen quieta.
const imgLogo=(l,x='loading="lazy"')=>`<picture>${l===quieto(l)?'':`<source media="(prefers-reduced-motion:no-preference)" srcset="img/av-${l}.webp">`}<img src="img/av-${quieto(l)}.webp" alt="" ${x}></picture>`;
function pintaCuenta(){
  const e=$('cu');e.hidden=!!window.claude?.use||!window.NUBE;if(e.hidden)return;
  e.innerHTML=marca()?`${user?`<button class="pf" data-a="perfil" aria-label="Cambiar mi nombre y mi logo">${imgLogo(logo(),'')}<b>${esc(user.nombre||'Poner mi nombre')}</b></button>`:''}${btn('salir','Salir','t')}`:btn('entrar','Entrar con mi usuario')}
const FALLO={'auth/invalid-credential':'El correo o la contraseña no son correctos.','auth/wrong-password':'El correo o la contraseña no son correctos.','auth/user-not-found':'El correo o la contraseña no son correctos.','auth/invalid-email':'Ese correo no está bien escrito.','auth/user-disabled':'Este usuario está desactivado.','auth/too-many-requests':'Demasiados intentos. Espera unos minutos.','auth/network-request-failed':'No hay conexión. Inténtalo de nuevo.'};
const fallo=e=>FALLO[e?.code]||'No he podido conectar. Inténtalo dentro de un momento.';
async function entra(){
  const b=$('fe').querySelector('button.p');b.disabled=true;$('fe-e').textContent='Entrando…';
  try{await NUBE.entrar($('fe-c').value.trim(),$('fe-p').value);marca(true);location.reload()}catch(e){if($('fe')){b.disabled=false;$('fe-e').textContent=fallo(e)}}}
// Logo elegido en el formulario; de paso muestra el movimiento solo en ese.
function eligeLogo(pinta){
  const k=$('fp').querySelector('[name=logo]:checked').value,m=MUEVE.has(k),l=m&&$('fp-m').checked?k+'mov':k;
  if(pinta){$('fp-m').disabled=!m;$('fp-mt').textContent=m?'Que se mueva':'Que se mueva (este animal no tiene movimiento)';$('fp').querySelectorAll('.lg label').forEach(e=>{const c=e.querySelector('input').value,n=c===k?l:c,p=e.querySelector('picture');if(p.dataset.l!==n){p.outerHTML=imgLogo(n);e.querySelector('picture').dataset.l=n}})}
  return l}
async function guardaPerfil(){
  const b=$('fp').querySelector('button.p'),nombre=$('fp-n').value.trim(),l=eligeLogo();
  if(!nombre){$('fp-e').textContent='Escribe el nombre que quieres que aparezca.';$('fp-n').focus();return}
  b.disabled=true;$('fp-e').textContent='Guardando…';
  try{await NUBE.perfil(nombre,l);Object.assign(user,{nombre,logo:l});pintaCuenta();$('dlg').close();toast('Perfil guardado.')}catch(e){if($('fp')){b.disabled=false;$('fp-e').textContent=fallo(e)}}}
// Primera entrada con la cuenta vacía: se ofrece subir lo que ya había en este navegador.
function ofreceSubir(){
  let v;try{v=Object.keys(JSON.parse(localStorage.getItem(LOCAL)||'{}')).length}catch{}
  if(v&&!$('dlg').open)dlgCopia('Pasar tus datos a tu cuenta','<p style="margin-top:14px">En este navegador ya habías guardado datos. Si los pasas a tu cuenta, los verás en todos tus dispositivos.</p>',btn('subir','Pasarlos a mi cuenta','p')+btn('close','Ahora no'))}
async function boot(){
  const enClaude=!!window.claude?.use;
  if(!enClaude)Object.assign(msg,{db:'Todo guardado en este navegador',saving:'Guardando…',err:'Este navegador no permite guardar datos. Prueba fuera del modo privado y pulsa «Reintentar».'});
  const t=setTimeout(()=>{if(mode==='load')$('st').textContent='Sigo conectando con el servidor. Puede tardar un minuto…'},10000);
  if(!enClaude&&marca()){
    Object.assign(msg,{load:'Conectando con tu cuenta…',db:'Todo guardado en tu cuenta',saving:'Guardando en tu cuenta…',err:'No he podido conectar con tu cuenta. Revisa la conexión y pulsa «Reintentar».'});pinta('load');
    try{user=await NUBE.usuario(()=>location.reload());db=user&&await NUBE.db(user.uid)}catch{clearTimeout(t);setMode('err');return}
    if(!user){marca(false);clearTimeout(t);location.reload();return}
  }else try{db=enClaude?await claude.use('db'):dbLocal()}catch{db=null}
  if(!db){clearTimeout(t);setMode('err');return}
  db.collection('items').onSnapshot(s=>{
    const seen=new Set();s.docs.forEach(d=>{const x=d.data();seen.add(d.id);if((db.nube||!pend[d.id])&&x&&x.k)store.set(d.id,{...x,id:d.id})});
    if(!s.metadata?.fromCache){[...store.keys()].forEach(i=>{if(!seen.has(i)&&(db.nube||!pend[i]))store.delete(i)});clearTimeout(t);if(mode!=='db'){setMode('db');if(Object.values(pend).some(Boolean))pinta('saving');mudar();if(db.nube&&!s.docs.length)ofreceSubir();iaVuelta()}}
    render()},()=>{clearTimeout(t);setMode('err')})}
// Lo que una versión anterior dejó en este navegador se sube una vez al servidor y se borra de aquí.
async function mudar(){
  let v;try{v=JSON.parse(localStorage.getItem('hogar-escuela')||'null')}catch{return}
  if(!Array.isArray(v))return;
  try{for(const x of v)if(x?.id&&x.k&&!store.has(x.id))await db.doc('items/'+x.id).set(x);localStorage.removeItem('hogar-escuela')}catch{toast('Hay datos antiguos de este navegador que no he podido subir. Lo intentaré la próxima vez.')}}

/* copia de datos: solo fuera de Claude. Un archivo ajeno se revisa campo a campo antes de usarlo. */
const FECHA=/^\d{4}-\d\d-\d\d$/,txt=v=>typeof v==='string'?v:'',ent=(v,m,x=9999)=>Math.min(x,Math.max(m,Math.round(+v)||m)),lista=v=>Array.isArray(v)?v.filter(t=>typeof t==='string'):[];
const diasOk=v=>Array.isArray(v)?DIA.map((_,i)=>i).filter(i=>v.includes(i)):[],hechos=(v,f)=>Object.fromEntries(Object.entries(v&&typeof v==='object'?v:{}).filter(([k])=>FECHA.test(k)).map(([k,q])=>[k,f(q)]));
const LIMPIA={
mat:x=>({n:txt(x.n),libro:txt(x.libro),autor:txt(x.autor),b:ent(x.b,0,BLOQUES.length-1),d:diasOk(x.d),min:ent(x.min,1),lec:lista(x.lec),rep:ent(x.rep,1),pos:ent(x.pos,0),act:lista(x.act).length?lista(x.act):['Narración oral.'],peq:txt(x.peq),...(x.fijo?{fijo:txt(x.fijo)}:{}),done:hechos(x.done,q=>({i:ent(q?.i,0),t:txt(q?.t),nota:txt(q?.nota)}))}),
task:x=>({n:txt(x.n),who:txt(x.who),d:diasOk(x.d),done:hechos(x.done,()=>1)}),
ev:x=>FECHA.test(x.date)?{n:txt(x.n),tipo:txt(x.tipo),date:x.date,hora:txt(x.hora),hasta:FECHA.test(x.hasta)?x.hasta:'',who:txt(x.who),lugar:txt(x.lugar),sem:!!x.sem}:null,
buy:x=>({n:txt(x.n),ok:!!x.ok}),
curso:x=>FECHA.test(x.ini)?{ini:x.ini}:null,
menu:x=>({p:Array.from({length:14},(_,i)=>txt(x.p?.[i]))})};
function leeCopia(t){
  const c=JSON.parse(t);if(c?.app!=='hogar-y-escuela'||!Array.isArray(c.datos))throw Error('formato');
  const o={};for(const x of c.datos){if(!x||!/^[\w-]{1,80}$/.test(x.id)||x.id==='__proto__'||!Object.hasOwn(LIMPIA,x.k))throw Error('formato');
    const y=x.del?{del:true}:LIMPIA[x.k](x);if(!y)throw Error('formato');o[x.id]={id:x.id,k:x.k,...y}}
  return{o,fecha:FECHA.test(c.fecha)?c.fecha:''}}
let copia=null;
function dlgCopia(h,cuerpo,botones){dl=null;$('dlg').innerHTML=`<h2 id="dt">${h}</h2>${cuerpo}<div class="row">${botones}</div>`;if(!$('dlg').open)$('dlg').showModal()}
async function abreCopia(f){
  if(!f)return;
  try{if(f.size>2e7)throw Error('tamaño');copia=leeCopia(await f.text())}catch{copia=null;toast('Ese archivo no es una copia válida de Hogar y escuela. No se ha cambiado nada.');$('dlg').close();return}
  dlgCopia('Cargar esta copia',`<p style="margin-top:14px">${copia.fecha?'Es la copia del '+fd(copia.fecha)+' de '+copia.fecha.slice(0,4)+'. ':''}Sustituirá todo lo que hay guardado ${donde()}.</p>`,btn('ponCopia','Sustituir y cargar','p')+btn('close','Cancelar'))}

/* estudios */
const evs=s=>all('ev').filter(e=>e.tipo==='Vacaciones'?e.date<=s&&s<=(e.hasta||e.date):e.sem?wd(e.date)===wd(s)&&e.date<=s&&(!e.hasta||s<=e.hasta):e.date===s).sort((a,b)=>(a.hora||'').localeCompare(b.hora||''));
const vac=s=>evs(s).find(e=>e.tipo==='Vacaciones');
const toca=(m,s)=>m.done[s]||(m.d.includes(wd(s))&&!vac(s));
const lecc=s=>all('mat').filter(m=>toca(m,s)).sort((a,b)=>a.b-b.b);
function idx(m,s){if(m.done[s])return m.done[s].i;let i=m.pos;for(let x=hoy();x<s;x=add(x,1))if(!m.done[x]&&toca(m,x))i++;return i}
const total=m=>m.lec.length*m.rep;
function lec(m,i){
  if(!m.lec.length)return{t:m.fijo||'Lección '+(i+1),a:m.act[i%m.act.length]};
  if(i>=total(m))return{t:'Plan terminado: añade nuevas lecturas',a:''};
  const j=Math.floor(i/m.rep),[t,a,l]=m.lec[j].split('|');
  return{t:t.trim(),l:l?.trim(),a:a?.trim()||m.act[(m.rep>1?i%m.rep:j)%m.act.length]||'',s:m.rep>1?`día ${i%m.rep+1} de ${m.rep}`:''}}
/* progreso: lo hecho cada semana y por dónde tocaría ir desde el inicio del curso, sin contar vacaciones */
const abiertas=new Set([mon(hoy())]);
function inicio(){const c=get('curso');if(c&&!c.del)return{ini:c.ini,fijo:true};
  const p=all('mat').flatMap(m=>Object.keys(m.done)).sort()[0];return p?{ini:mon(p)}:null}
function progreso(){
  const c=inicio();if(!c)return null;
  const H=hoy(),esta=mon(H),hw=wd(H),mats=all('mat'),sems=new Map(),de=new Map();
  for(let l=mon(c.ini),n=0;l<=esta;l=add(l,7)){const w=[0,1,2,3,4,5,6].filter(i=>{const x=add(l,i);return x>=c.ini&&!vac(x)});
    if(w.some(i=>i<5))n++;sems.set(l,{l,w,n:w.some(i=>i<5)?n:0,plan:0,hecho:[]})}
  for(const m of mats){
    const tope=x=>m.lec.length?Math.min(x,total(m)):x,cuenta=w=>w.filter(i=>m.d.includes(i)).length;let ac=0,ayer=0,hasta=0;
    for(const q of sems.values()){const n=cuenta(q.w);q.plan+=tope(ac+n)-tope(ac);
      if(q.l===esta){ayer=tope(ac+cuenta(q.w.filter(i=>i<hw)));hasta=tope(ac+cuenta(q.w.filter(i=>i<=hw)))}ac+=n}
    if(m.lec.length){const p=Math.min(m.pos,total(m));de.set(m.id,{toca:ayer,dif:p<ayer?p-ayer:p>hasta?p-hasta:0})}
    for(const[x,q]of Object.entries(m.done)){const l=mon(x);if(!sems.has(l))sems.set(l,{l,w:[],n:0,plan:0,hecho:[]});sems.get(l).hecho.push({s:x,x:q,m})}}
  return{...c,de,sems:[...sems.values()].sort((a,b)=>b.l.localeCompare(a.l)),actual:sems.get(esta)}}
const corta=x=>D(x).getDate()+' '+MES[D(x).getMonth()].slice(0,3),lecs=n=>n+(n===1?' lección':' lecciones');
function ritmo(p,m){
  const r=p?.de.get(m.id);if(!r||p.ini>hoy())return'';
  if(m.pos>=total(m))return'<p class="rt">Plan terminado</p>';
  if(!r.dif)return'<p class="rt">Al día</p>';
  if(r.dif>0)return`<p class="rt">${lecs(r.dif)} por delante</p>`;
  return`<p class="rt tras">${lecs(-r.dif)} por detrás</p><p class="m">Según el calendario, tocaría: ${r.toca>=total(m)?'haber terminado el plan':esc(lec(m,r.toca).t)}</p>`}
function resumen(p){
  const cab='<section><div class="hd"><h2><img class="ic" src="img/icono.webp" alt="">Nuestro progreso</h2>';
  if(!p)return cab+btn('curso','Poner la fecha de inicio','t')+'</div><p class="em">Di qué día empezasteis el curso y aquí verás por dónde deberíais ir y lo que habéis hecho cada semana.</p></section>';
  const v=[...p.de.values()],tras=v.filter(r=>r.dif<0).length,del=v.filter(r=>r.dif>0).length,igual=v.length-tras-del,mt=n=>n+(n===1?' materia':' materias');
  const est=p.ini>hoy()?`<p style="padding-top:12px">El curso empieza el ${fd(p.ini)}.</p>`:`<p class="r" style="padding-top:12px">${p.actual.n?`Según el calendario, vais por la <b>semana ${p.actual.n}</b> del curso.`:'Esta semana no hay clase.'}</p><p>${[igual&&mt(igual)+' al día',tras&&mt(tras)+' por detrás',del&&mt(del)+' por delante'].filter(Boolean).join(' · ')}</p>`;
  return cab+btn('curso','Cambiar el inicio','t')+`</div>${est}<p class="m">${p.ini>hoy()?'':p.fijo?'El curso empezó el '+fd(p.ini)+'.':'Contando desde la primera lección marcada. Si empezasteis otro día, cámbialo.'} Las vacaciones apuntadas en la Agenda no cuentan.</p></section>`}
function semanas(p){
  const q=p?.sems||[];
  return`<section><div class="hd"><h2><img class="ic" src="img/icono.webp" alt="">Semana a semana</h2></div>${q.map(z=>{const n=z.hecho.length,ab=abiertas.has(z.l),id='sm-'+z.l;
    const h=z.hecho.sort((a,b)=>a.s.localeCompare(b.s)||a.m.b-b.m.b);
    return`<div class="sm"><button class="smb" id="${id}" data-a="semana" data-i="${z.l}" aria-expanded="${ab}"><b>${z.n?'Semana '+z.n:z.plan||n?'Semana sin numerar':'Vacaciones'}</b><span class="m">${corta(z.l)} – ${corta(add(z.l,6))}</span><span>${z.plan?`${n} de ${lecs(z.plan)}`:n?lecs(n):'Sin clase'}</span></button>${z.plan?`<div class="bar"><i style="width:${Math.min(100,n/z.plan*100)}%"></i></div>`:''}${ab?h.map(({s,x,m})=>`<div class="ev" style="grid-template-columns:86px minmax(0,1fr)"><span class="m">${cap(DIA[wd(s)].slice(0,3))} ${D(s).getDate()}</span><div>${esc(m.n)}: ${esc(x.t||lec(m,x.i).t)}${x.nota?`<p class="m">${esc(x.nota)}</p>`:''}</div></div>`).join('')||'<p class="em">Sin lecciones marcadas.</p>':''}</div>`}).join('')||'<p class="em">Cuando marques lecciones, aparecerán aquí semana a semana, con tus notas de narración.</p>'}</section>`}
// Lunes en que habría empezado el curso para estar hoy en la semana w
function inicioDe(w){let l=mon(hoy());for(let n=0,k=0;k<150;k++,l=add(l,-7)){if([0,1,2,3,4].some(i=>!vac(add(l,i))))n++;if(n>=w)break}return l}
const obra=m=>[m.libro,m.autor].filter(Boolean).join(', de ');
function filaL(m){const i=idx(m,date),l=lec(m,i),ok=m.done[date];
  return `<div class="it ${ok?'ok':''}"><input type="checkbox" class="ck" id="c-${esc(m.id)}" data-a="lec" data-i="${esc(m.id)}" ${ok?'checked':''} aria-label="Hecho: ${esc(m.n)}"><div class="b"><h3>${esc(m.n)}</h3><p class="r">${esc(l.t)}</p><p class="m">${esc([l.l||obra(m),l.s].filter(Boolean).join(' · '))}</p>${l.a?`<p>${esc(l.a)}</p>`:''}${m.peq?`<p class="pq"><b>Con los pequeños:</b> ${esc(m.peq)}</p>`:''}${ok?`<input class="note" id="n-${esc(m.id)}" data-c="nota" data-i="${esc(m.id)}" value="${esc(ok.nota)}" placeholder="¿Qué ha narrado? (opcional)" aria-label="Nota de ${esc(m.n)}">`:''}</div><span class="min">${m.min} min</span></div>`}
const tareas=s=>all('task').filter(t=>t.d.includes(wd(s)));
const filaT=(t,s)=>`<div class="it ${t.done[s]?'ok':''}"><input type="checkbox" class="ck" id="k-${esc(t.id)}-${s}" data-a="task" data-i="${esc(t.id)}" data-s="${s}" ${t.done[s]?'checked':''} aria-label="Hecho: ${esc(t.n)}"><div class="b"><p>${esc(t.n)}</p><p class="m">${esc(t.who)}</p></div>${view==='casa'?`<button class="t" data-a="edT" data-i="${esc(t.id)}" aria-label="Editar ${esc(t.n)}">Editar</button>`:''}</div>`;
const filaE=e=>`<div class="ev"><b>${e.tipo==='Vacaciones'?'Todo el día':esc(e.hora||'—')}</b><div>${esc(e.n)}<p class="m">${esc([e.tipo,e.who,e.lugar].filter(Boolean).join(' · '))}</p></div><button class="t" data-a="edE" data-i="${esc(e.id)}" aria-label="Editar ${esc(e.n)}">Editar</button></div>`;
const menu=w=>get('menu-'+w)||{id:'menu-'+w,k:'menu',p:MENU.flat(),ej:1};
const btn=(a,t,c='',x='')=>`<button data-a="${a}" class="${c}" ${x}>${t}</button>`;
const sem=()=>`${D(mon(date)).getDate()} de ${MES[D(mon(date)).getMonth()]} al ${D(add(mon(date),6)).getDate()} de ${MES[D(add(mon(date),6)).getMonth()]}`;

const V={
hoy(){
  const ls=lecc(date),n=ls.filter(m=>m.done[date]).length,min=ls.reduce((a,m)=>a+ +m.min,0),mm=menu(mon(date)),w=wd(date),es=evs(date),ts=tareas(date),v=vac(date);
  $('ti').textContent=cap(fd(date));
  $('sub').textContent=(ls.length?`${n} de ${ls.length} lecciones hechas`:'Sin lecciones')+` · ${ts.filter(t=>t.done[date]).length} de ${ts.length} tareas de casa · Comida: ${mm.p[w*2]||'sin decidir'}`;
  let nx=date;for(let k=0;k<60&&(k===0||!lecc(nx).length);k++)nx=add(nx,1);
  const est=ls.length?BLOQUES.map((b,i)=>{const x=ls.filter(m=>m.b===i);return x.length?`<section><div class="hd"><h2>${VI[i]}${b}</h2><span>${x.reduce((a,m)=>a+ +m.min,0)} min</span></div>${x.map(filaL).join('')}</section>`:''}).join('')+(date<hoy()&&n<ls.length?'<p class="m">Lo que quedó sin marcar no se pierde: es la siguiente lectura de esa materia.</p>':'')
   :`<section><div class="hd"><h2>${v?esc(v.n):'Día sin lecciones'}</h2></div><img class="rest" src="img/descanso.webp" width="1400" height="930" alt="La familia de conejos merienda junto al río"><p class="em">Descanso, juego y aire libre. La próxima mañana de estudio es el ${fd(nx)}.</p>${btn('go','Preparar el '+fd(nx),'p',`data-s="${nx}"`)}</section>`;
  const pa=mon(date)===mon(hoy())&&progreso()?.actual;
  return `<div class="g"><div>${pa&&pa.plan?`<p class="sh">${pa.n?'Semana '+pa.n+' del curso':'Esta semana'}: ${pa.hecho.length} de ${lecs(pa.plan)} ${btn('verP','Ver el progreso','t')}</p>`:''}${est}${date===hoy()?`<p class="vd">${esc(verso()[0])} <span class="m">${esc(verso()[1])}</span></p>`:''}</div><div class="side"><section><div class="hd"><h2><img class="vi" src="img/vi-citas.webp" alt="">Citas</h2>${btn('newE','Añadir','t')}</div>${es.map(filaE).join('')||'<p class="em">Nada apuntado.</p>'}</section><section><div class="hd"><h2><img class="vi" src="img/vi-comida.webp" alt="">Comida</h2></div><div class="food"><b>Comida</b><span>${esc(mm.p[w*2]||'Sin decidir')}</span><b>Cena</b><span>${esc(mm.p[w*2+1]||'Sin decidir')}</span></div></section><section><div class="hd"><h2><img class="vi" src="img/vi-limpieza.webp" alt="">Limpieza</h2></div>${ts.map(t=>filaT(t,date)).join('')||'<p class="em">Hoy no toca nada.</p>'}</section></div></div>`},
estudios(){
  $('ti').textContent='Estudios';$('sub').textContent='Plan de ejemplo: edita las materias o añade las tuyas.';
  const pr=progreso();
  return resumen(pr)+BLOQUES.map((b,i)=>`<section><div class="hd"><h2>${VI[i]}${b}</h2></div><div class="mats">${all('mat').filter(m=>m.b===i).map(m=>{const l=lec(m,m.pos),t=total(m);return `<div class="mat"><div class="row" style="justify-content:space-between"><h3>${esc(m.n)}</h3>${btn('edM','Editar','t',`data-i="${esc(m.id)}" aria-label="Editar ${esc(m.n)}"`)}</div><p class="m">${m.d.map(x=>cap(DIA[x].slice(0,3))).join(', ')} · ${m.min} min</p>${m.libro?`<p>${esc(m.libro)}</p>`:''}${m.autor?`<p class="m">Autor: ${esc(m.autor)}</p>`:''}<p>Siguiente: ${esc(l.t)}</p>${ritmo(pr,m)}<p class="m">${t?`${Math.min(m.pos,t)} de ${t} lecciones`:`${m.pos} lecciones hechas`}</p>${t?`<div class="bar"><i style="width:${Math.min(100,m.pos/t*100)}%"></i></div>`:''}</div>`}).join('')}</div></section>`).join('')+
  semanas(pr)},
casa(){
  const w=mon(date),mm=menu(w),bs=all('buy').sort((a,b)=>!!a.ok-!!b.ok);
  $('ti').textContent='Casa';$('sub').textContent='Semana del '+sem();
  return `<section><div class="hd"><h2><img class="vi" src="img/vi-comida.webp" alt="">Menú</h2>${btn('copyM','Copiar la semana anterior','t')}</div>${mm.ej?'<p class="m" style="padding-top:8px">Menú de ejemplo: escribe encima el vuestro.</p>':''}<div class="menu">${DIA.map((d,i)=>`<div class="${add(w,i)===hoy()?'now':''}"><h3>${cap(d)}</h3>${['Comida','Cena'].map((c,j)=>`<label><span class="m">${c}</span><input id="m-${i*2+j}" data-c="menu" data-i="${i*2+j}" value="${esc(mm.p[i*2+j])}"></label>`).join('')}</div>`).join('')}</div></section>
  <section><div class="hd"><h2><img class="vi" src="img/vi-compra.webp" alt="">Lista de la compra</h2>${bs.some(b=>b.ok)?btn('clrB','Quitar lo comprado','t'):''}</div><form id="fb" class="row" style="padding-top:12px;flex-wrap:nowrap"><input id="buy" placeholder="Leche, pan, tomates…" aria-label="Producto"><button class="p">Añadir</button></form><div class="mats">${bs.map(b=>`<div class="it ${b.ok?'ok':''}"><input type="checkbox" class="ck" id="b-${esc(b.id)}" data-a="buy" data-i="${esc(b.id)}" ${b.ok?'checked':''} aria-label="Comprado: ${esc(b.n)}"><div class="b"><p style="padding-top:4px">${esc(b.n)}</p></div></div>`).join('')||'<p class="em">La lista está vacía. Puedes añadir varios productos separados por comas.</p>'}</div></section>
  <section><div class="hd"><h2><img class="vi" src="img/vi-limpieza.webp" alt="">Limpieza</h2>${btn('newT','Añadir tarea','t')}</div>${all('task').some(t=>t.ej)?'<p class="m" style="padding-block:8px 14px">Reparto de ejemplo: edita las tareas para adaptarlas a vuestra casa.</p>':''}<div class="days">${DIA.map((d,i)=>{const s=add(w,i);return `<div class="${s===hoy()?'now':''}"><h3>${cap(d)}</h3>${tareas(s).map(t=>filaT(t,s)).join('')||'<p class="em">Libre</p>'}</div>`}).join('')}</div></section>`},
agenda(){
  const w=mon(date);$('ti').textContent='Agenda';$('sub').textContent='Semana del '+sem();
  const fut=all('ev').filter(e=>!e.sem&&(e.hasta||e.date)>add(w,6)&&(e.hasta||e.date)>=hoy()).sort((a,b)=>a.date.localeCompare(b.date));
  return `<section><div class="row">${btn('newE','Añadir extraescolar, reunión o cita','p')}</div></section><div class="days">${DIA.map((d,i)=>{const s=add(w,i),e=evs(s);return `<section class="${s===hoy()?'now':''}" style="margin:0"><div class="hd"><h3>${cap(d)} ${D(s).getDate()}</h3>${btn('newE','Añadir','t',`data-s="${s}" aria-label="Añadir el ${fd(s)}"`)}</div>${e.map(filaE).join('')||'<p class="em">Nada apuntado</p>'}</section>`}).join('')}</div>${fut.length?`<section style="margin-top:34px"><div class="hd"><h2>Más adelante</h2></div>${fut.map(e=>`<p class="m" style="padding-top:10px">${cap(fd(e.date))}</p>${filaE(e)}`).join('')}</section>`:''}`}};

function render(force){
  const a=document.activeElement,typing=a&&$('v').contains(a)&&a.matches('input:not(.ck)');
  if(typing&&!force){dirty=true;return}dirty=false;const f=a?.id;
  $('v').innerHTML=V[view]();if($('art').alt!==ART[view]){$('art').alt=ART[view];$('art').src='img/cabecera-'+view+'.webp'}
  $('ctl').innerHTML=view==='estudios'?btn('newM','Añadir materia')+btn('ia','Añadir con IA')+btn('week','Cambiar la semana del curso'):btn('prev','Anterior')+btn('today','Hoy')+btn('next','Siguiente');
  $('nav').innerHTML=Object.entries(VISTAS).map(([k,t])=>`<button data-a="nav" data-i="${k}" id="nav-${k}" ${k===view?'aria-current="page"':''}>${t}</button>`).join('');
  if(f&&!$('dlg').open)$(f)?.focus({preventScroll:true})}
$('v').addEventListener('focusout',()=>setTimeout(()=>dirty&&render(),0));

/* materias con IA: con la cuenta del usuario o copiando y pegando. Nada se añade sin revisarlo antes. */
let iaCorta=null,iaRes=null;
const iaErr=e=>{const x=$('ia-e');if(x)x.textContent=e?.claro||'No ha funcionado. Inténtalo de nuevo.'};
const PRIVADO='<p class="m" style="margin-top:12px">No escribas nombres ni datos personales de los niños, ni los incluyas en las fotos.</p>';
function iaInicio(){
  dlgCopia('Añadir materias con IA',`<p style="margin-top:14px">Dile a la IA qué estudiáis o enséñale una foto del índice de un libro. Ella prepara las materias y tú las revisas antes de añadirlas.</p><p style="margin-top:12px"><b>Con tu cuenta de IA.</b> Conectas tu propia cuenta de OpenRouter, que tiene opciones gratis y de pago. El uso va a tu cuenta. La conexión dura como mucho una hora y se pierde al cerrar o recargar la app.</p><p style="margin-top:12px"><b>Con tu ChatGPT, Claude u otra.</b> Copias unas instrucciones, se las das a tu IA y pegas aquí su respuesta.</p><p id="ia-e" role="status" style="margin-top:12px;color:var(--red)"></p>`,btn('iaCon','Conectar mi cuenta de IA','p')+btn('iaPega','Copiar y pegar')+btn('close','Cancelar'))}
function iaPide(){
  dlgCopia('Añadir materias con IA',`<form id="fi"><label for="ia-t">¿Qué estudiáis?<small>Por ejemplo: Matemáticas de lunes a viernes, 20 minutos, vamos por la lección 14.</small><textarea id="ia-t" style="min-height:130px" maxlength="20000"></textarea></label><label for="ia-f">Fotos (opcional)<small>Índices o programaciones. Hasta 6.</small><input type="file" id="ia-f" accept="image/*" multiple></label><label for="ia-m">IA<select id="ia-m">${IA.MODELOS.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select><small>Las dos últimas gastan saldo de tu cuenta de OpenRouter.</small></label>${PRIVADO}<p class="m">El texto y las fotos se envían a OpenRouter y a la IA elegida.</p><p id="ia-e" role="status" style="margin-top:8px;color:var(--red)"></p><div class="row"><button class="p">Preparar materias</button><button type="button" data-a="close">Cancelar</button></div></form>`,'');$('ia-t').focus()}
async function iaEnvia(){
  const texto=$('ia-t').value.trim(),fotos=[...$('ia-f').files],b=$('fi').querySelector('button.p');
  if(!texto&&!fotos.length){iaErr({claro:'Escribe algo o añade una foto.'});return}
  if(fotos.length>6){iaErr({claro:'Son demasiadas fotos: elige hasta 6.'});return}
  b.disabled=true;$('ia-e').textContent='Preparando las materias… Puede tardar un minuto.';
  const c=iaCorta=new AbortController(),t=setTimeout(()=>c.abort(),180000);
  try{const r=await IA.pide({texto,fotos,modelo:$('ia-m').value,bloques:BLOQUES,signal:c.signal});if(iaCorta===c)iaRevisa(r)}
  catch(e){if(iaCorta!==c)return;if(!IA.conectada()){iaInicio();iaErr(e);return}b.disabled=false;iaErr(c.signal.aborted?{claro:'La IA tarda demasiado. Prueba con menos cosas a la vez.'}:e)}
  finally{clearTimeout(t);if(iaCorta===c)iaCorta=null}}
const ejemplos=()=>BASE.map(m=>get(m.id)).filter(m=>!m.del&&m.id.startsWith('ej-'));
function iaRevisa(r){
  iaRes=r;const ya=new Set(all('mat').map(m=>m.n.toLowerCase())),ej=ejemplos();
  dlgCopia('Revisa las materias',`<p style="margin-top:14px">La IA puede equivocarse: comprueba sobre todo los títulos y las páginas. Después podrás cambiar cualquier materia con «Editar».</p>${r.avisos.length?`<ul class="m" style="padding-left:20px">${r.avisos.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:''}${r.mats.map((m,i)=>`<div class="it"><input type="checkbox" class="ck" id="ia-${i}" checked aria-label="Añadir ${esc(m.n)}"><div class="b"><h3>${esc(m.n)}</h3>${obra(m)?`<p>${esc(obra(m))}</p>`:''}<p class="m">${esc(BLOQUES[m.b])} · ${m.d.map(x=>cap(DIA[x].slice(0,3))).join(', ')||'sin días: ponlos en «Editar»'} · ${m.min} min</p>${ya.has(m.n.toLowerCase())?'<p class="rt tras">Ya tienes una materia con este nombre</p>':''}${m.lec.length?`<p class="m">Siguiente: ${esc(lec(m,m.pos).t)}</p><details><summary>${m.lec.length===1?'1 lectura':m.lec.length+' lecturas'}</summary><ol style="margin:6px 0;padding-left:26px">${m.lec.map(x=>`<li>${esc(x.replace(/\s*\|\s*/g,' · '))}</li>`).join('')}</ol></details>`:'<p class="m">Sin lista de lecturas</p>'}</div></div>`).join('')}${ej.length?`<label style="display:flex;gap:10px;align-items:center;font-weight:400"><input type="checkbox" id="ia-ej" style="width:22px;height:22px;min-height:0;flex:none">Quitar las ${ej.length} materias de ejemplo</label>`:''}`,btn('iaPon','Añadir a mis estudios','p')+btn('close','Cancelar'));$('dlg').scrollTop=0}
async function iaVuelta(){
  try{if(await IA.vuelta())iaPide()}catch(e){iaInicio();iaErr(e)}}

/* versículo del día: al abrir la app, una vez por apertura y día */
const verso=()=>{const[a,b,c]=hoy().split('-');return VERSOS[Date.UTC(a,b-1,c)/864e5%VERSOS.length]};
function bienvenida(){
  try{if(sessionStorage.getItem('hogar-escuela-verso')===hoy())return;sessionStorage.setItem('hogar-escuela-verso',hoy())}catch{}
  const[t,r]=verso();$('vs').innerHTML=`<img src="img/cabecera-hoy.webp" alt=""><blockquote id="vs-t">${esc(t)}</blockquote><p class="m">${esc(r)}</p><button class="p" data-a="empezar">Empezar</button>`;
  if(!$('vs').open)$('vs').showModal()}
$('vs').addEventListener('click',e=>{if(e.target===$('vs'))$('vs').close()});
let tt;function toast(t,undo){const e=$('toast');e.textContent=t;if(undo){const b=document.createElement('button');b.textContent='Deshacer';b.onclick=()=>{undo();e.hidden=true;render(true)};e.append(b)}e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,7000)}
function borrar(x){if(save({id:x.id,k:x.k,del:true}))toast('Eliminado.',()=>save(x))}

/* formularios */
const dias=v=>({id:'d',l:'Días',t:'dias',v});
const F={
mat:m=>({h:m.n?'Editar materia':'Nueva materia',f:[{id:'n',l:'Materia',v:m.n,q:1},{id:'libro',l:'Libro o material',v:m.libro},{id:'autor',l:'Autor',v:m.autor},{id:'b',l:'Bloque',t:'sel',o:BLOQUES.map((b,i)=>[i,b]),v:m.b},{id:'min',l:'Minutos',t:'number',v:m.min},dias(m.d),{id:'lec',l:'Lecturas',s:'Una por línea, por ejemplo: Capítulo 3, págs. 12 a 16. Puedes añadir | actividad | libro y páginas. Vacío = sin lista de lecturas.',t:'area',v:m.lec.join('\n')},{id:'rep',l:'Lecciones que dedicas a cada línea',t:'number',v:m.rep},{id:'pos',l:'Próxima lección',s:'Cámbialo si ya vais avanzados.',t:'number',v:m.pos+1},{id:'act',l:'Actividades que se van alternando',s:'Una por línea.',t:'area',v:m.act.join('\n')},{id:'peq',l:'Con los pequeños',v:m.peq}]}),
task:t=>({h:t.n?'Editar tarea':'Nueva tarea',f:[{id:'n',l:'Tarea',v:t.n,q:1},{id:'who',l:'Quién',v:t.who},dias(t.d)]}),
ev:e=>({h:e.n?'Editar cita':'Nueva cita',f:[{id:'n',l:'Qué',v:e.n,q:1},{id:'tipo',l:'Tipo',s:'En los días de «Vacaciones» no aparecen lecciones.',t:'sel',o:['Extraescolar','Reunión','Cita','Vacaciones'].map(x=>[x,x]),v:e.tipo},{id:'date',l:'Fecha',s:'Si se repite, el primer día.',t:'date',v:e.date,q:1},{id:'hora',l:'Hora',t:'time',v:e.hora},{id:'sem',l:'Se repite',t:'sel',o:[['','No'],['1','Cada semana']],v:e.sem?'1':''},{id:'hasta',l:'Hasta (opcional)',s:'Último día, si se repite o son vacaciones.',t:'date',v:e.hasta},{id:'who',l:'Quién va',v:e.who},{id:'lugar',l:'Lugar',v:e.lugar}]}),
curso:c=>({h:'Inicio del curso',f:[{id:'ini',l:'¿Qué día empezasteis el curso?',s:'Desde ese día se calcula por dónde deberíais ir. No cambia lo que ya habéis hecho.',t:'date',v:c.ini,q:1}]}),
week:()=>({h:'Semana del curso',f:[{id:'w',l:'¿En qué semana vais? (1 a 36)',s:'Coloca todas las materias y el calendario en esa semana. Lo que ya habéis marcado no se borra.',t:'number',v:1}]})};
const NEW={mat:()=>({k:'mat',n:'',b:1,d:[0],min:15,libro:'',autor:'',lec:[],rep:1,pos:0,act:['Narración oral.'],peq:'',done:{}}),task:()=>({k:'task',n:'',who:'Todos',d:[wd(date)],done:{}}),ev:s=>({k:'ev',n:'',tipo:'Extraescolar',date:s||date,hora:'',hasta:'',who:'',lugar:''}),week:()=>({k:'week'})};
function abrir(k,x,vals){
  dl={k,x};const f=F[k](x);
  $('dlg').innerHTML=`<form id="fd"><h2 id="dt">${f.h}</h2>${f.f.map(c=>{const i='f-'+c.id,at=`id="${i}" name="${c.id}" ${c.q?'required':''}`;if(c.t==='dias')return `<fieldset><legend>${c.l}</legend><div class="dd">${DIA.map((d,j)=>`<label><input type="checkbox" id="f-d${j}" ${c.v.includes(j)?'checked':''}>${cap(d.slice(0,3))}</label>`).join('')}</div></fieldset>`;
  return `<label for="${i}">${c.l}${c.s?`<small>${c.s}</small>`:''}${c.t==='sel'?`<select ${at}>${c.o.map(([v,t])=>`<option value="${v}" ${v==c.v?'selected':''}>${t}</option>`).join('')}</select>`:c.t==='area'?`<textarea ${at}>${esc(c.v)}</textarea>`:`<input ${at} type="${c.t||'text'}" ${c.t==='number'?'min="1" max="999" required':''} value="${esc(c.v)}">`}</label>`}).join('')}<div class="row"><button class="p">Guardar</button>${btn('close','Cancelar','','type="button"')}${x.id?btn('del','Eliminar','t','type="button"'):''}</div></form>`;
  if(vals)for(const[i,v]of Object.entries(vals)){const e=$(i);if(e)e.type==='checkbox'?e.checked=v:e.value=v}
  if(!$('dlg').open)$('dlg').showModal()}
const vals=()=>Object.fromEntries([...$('dlg').querySelectorAll('input,select,textarea')].map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]));
$('dlg').addEventListener('close',()=>{if($('dlg').open)return;dl=null;iaCorta?.abort();iaCorta=iaRes=null;$('dlg').innerHTML='';render()});
document.addEventListener('submit',e=>{e.preventDefault();
  if(e.target.id==='fe'){entra();return}
  if(e.target.id==='fp'){guardaPerfil();return}
  if(e.target.id==='fi'){iaEnvia();return}
  if(e.target.id==='fb'){const a=$('buy').value.split(',').map(s=>s.trim()).filter(Boolean);if(a.length&&a.every(n=>save({id:uid(),k:'buy',n}))){$('buy').value='';render(true);$('buy').focus()}return}
  const v=vals(),{k,x}=dl,d=DIA.map((_,i)=>i).filter(i=>v['f-d'+i]),lin=s=>s.split('\n').map(t=>t.trim()).filter(Boolean),num=(s,m=1)=>Math.max(m,Math.round(+s)||m);
  if(k==='curso'){if(save({id:'curso',k:'curso',ini:v['f-ini']}))$('dlg').close();return}
  if(k==='week'){const w=Math.min(36,num(v['f-w'])),old=all('mat');if(!old.every(m=>save({...m,pos:(w-1)*m.d.length})))return;
    const c=get('curso')||{id:'curso',k:'curso',del:true};save({id:'curso',k:'curso',ini:inicioDe(w)});$('dlg').close();toast(`Todo colocado en la semana ${w}.`,()=>{old.forEach(save);save(c)});return}
  const o={...x,id:x.id||uid()};delete o.ej;
  if(k==='mat'){
    // el diario conserva el título de lo ya hecho aunque cambien las lecturas
    o.done=Object.fromEntries(Object.entries(x.done).map(([s,q])=>[s,{...q,t:q.t||lec(x,q.i).t}]));
    Object.assign(o,{n:v['f-n'],libro:v['f-libro'],autor:v['f-autor'].trim(),b:+v['f-b'],min:num(v['f-min']),d,lec:lin(v['f-lec']),rep:num(v['f-rep']),pos:num(v['f-pos'])-1,act:lin(v['f-act']),peq:v['f-peq']});if(!o.act.length)o.act=['Narración oral.']}
  if(k==='task')Object.assign(o,{n:v['f-n'],who:v['f-who'],d});
  if(k==='ev'){for(const c of['n','tipo','date','hora','hasta','who','lugar'])o[c]=v['f-'+c];o.sem=!!v['f-sem']&&o.tipo!=='Vacaciones';if(o.hasta&&o.hasta<o.date){toast('«Hasta» no puede ser anterior a la fecha.');$('f-hasta').focus();return}}
  if(save(o))$('dlg').close()});

const A={
ia(){IA.conectada()?iaPide():iaInicio()},
async iaCon(b){if(Object.values(pend).some(Boolean)){iaErr({claro:'Espera un momento: aún se están guardando cambios.'});return}b.disabled=true;try{await IA.conectar()}catch(e){b.disabled=false;iaErr(e)}},
iaPega(){dlgCopia('Con tu ChatGPT, Claude u otra IA',`<ol style="padding-left:22px"><li>Copia las instrucciones y pégalas en tu IA.</li><li>Añade allí lo que estudiáis o una foto del índice.</li><li>Copia su respuesta y pégala aquí.</li></ol><div class="row" style="margin-top:0">${btn('iaCopia','Copiar instrucciones')}</div><label for="ia-r">Respuesta de la IA<textarea id="ia-r" style="min-height:130px"></textarea></label>${PRIVADO}<p id="ia-e" role="status" style="margin-top:8px;color:var(--red)"></p>`,btn('iaLee','Revisar','p')+btn('close','Cancelar'))},
async iaCopia(b){try{await navigator.clipboard.writeText(IA.INSTR(BLOQUES));b.textContent='Copiadas ✓'}catch{$('ia-r').value=IA.INSTR(BLOQUES);$('ia-r').select();iaErr({claro:'No he podido copiarlas. Están en el recuadro: cópialas y luego bórralas.'})}},
iaLee(){try{iaRevisa(IA.lee($('ia-r').value,BLOQUES.length))}catch(e){iaErr(e)}},
iaPon(){
  const x=iaRes.mats.filter((_,i)=>$('ia-'+i).checked).map(m=>({...m,id:uid()})),ej=$('ia-ej')?.checked?ejemplos():[];
  if(!x.length){toast('Marca al menos una materia.');return}
  if(![...x,...ej.map(m=>({id:m.id,k:'mat',del:true}))].every(save))return;
  $('dlg').close();toast(x.length===1?'1 materia añadida.':x.length+' materias añadidas.',()=>{x.forEach(m=>save({id:m.id,k:'mat',del:true}));ej.forEach(save)})},
empezar(){$('vs').close()},
entrar(){dlgCopia('Entrar con mi usuario','<form id="fe"><label for="fe-c">Correo<input id="fe-c" type="email" autocomplete="username" required></label><label for="fe-p">Contraseña<input id="fe-p" type="password" autocomplete="current-password" required></label><p id="fe-e" role="status" style="margin-top:12px;color:var(--red)"></p><div class="row"><button class="p">Entrar</button><button type="button" data-a="close">Cancelar</button></div><button type="button" class="t" data-a="olvido">Crear o recuperar mi contraseña</button></form>','');$('fe-c').focus()},
perfil(){dlgCopia('Mi perfil',`<form id="fp"><label for="fp-n">Mi nombre<input id="fp-n" maxlength="40" autocomplete="nickname" required value="${esc(user.nombre)}"></label><fieldset><legend>Mi logo</legend><div class="lg">${Object.entries(LOGOS).map(([k,t])=>`<label><input type="radio" name="logo" value="${k}" ${k===quieto(logo())?'checked':''} aria-label="${t}" data-c="logo">${imgLogo(k)}${MUEVE.has(k)?'<i aria-hidden="true">▶</i>':''}</label>`).join('')}</div></fieldset><label class="mv"><input type="checkbox" id="fp-m" data-c="logo" ${MUEVE.has(logo())?'':'checked'}><span id="fp-mt"></span></label><p class="m" style="margin-top:12px">Entras con ${esc(user.correo)}</p><p id="fp-e" role="status" style="margin-top:8px;color:var(--red)"></p><div class="row"><button class="p">Guardar</button><button type="button" data-a="close">Cancelar</button></div></form>`,'');eligeLogo(true);$('fp-n').focus();$('fp').querySelector('.lg :checked').scrollIntoView({block:'nearest'})},
async actualiza(){if(Object.values(pend).some(Boolean)){toast('Espera un momento: aún se están guardando cambios.');return}
  try{await fetch(location.pathname,{cache:'reload'})}catch{}location.reload()},
luego(){$('upd').hidden=true},
async olvido(){const c=$('fe-c');if(!c.value||!c.checkValidity()){$('fe-e').textContent='Escribe primero tu correo.';c.focus();return}
  $('fe-e').textContent='Enviando…';let m='Si ese correo tiene usuario, recibirás un mensaje para elegir tu contraseña. Mira también en el correo no deseado.';try{await NUBE.olvido(c.value.trim())}catch(e){if(e?.code!=='auth/user-not-found')m=fallo(e)}if($('fe-e'))$('fe-e').textContent=m},
async salir(){if(Object.values(pend).some(Boolean)){toast('Espera un momento: aún se están guardando cambios.');return}
  try{await NUBE.salir()}catch{toast('No he podido cerrar la sesión. Revisa la conexión.');return}marca(false);location.reload()},
async subir(){$('dlg').close();try{const o=JSON.parse(localStorage.getItem(LOCAL));await db.pon({...o,...db.todo()});localStorage.removeItem(LOCAL);toast('Tus datos ya están en tu cuenta.')}catch{toast('No se han podido pasar. Siguen guardados en este navegador.')}},
copia(){dlgCopia('Copia de datos',`<p style="margin-top:14px">${db.nube?'Tus datos ya se guardan en tu cuenta. Puedes descargar una copia por seguridad.':'Descarga una copia para no perder tus datos o para llevarlos a otro dispositivo. Allí, abre la app y carga el archivo.'}</p><label for="fc">Cargar una copia<small>Sustituye lo guardado ${donde()}. Antes te pediré que lo confirmes.</small><input type="file" id="fc" data-c="copia" accept=".json,application/json"></label>`,btn('bajaCopia','Descargar copia','p')+btn('close','Cerrar'))},
bajaCopia(){const u=URL.createObjectURL(new Blob([JSON.stringify({app:'hogar-y-escuela',version:1,fecha:hoy(),datos:Object.values(db.todo())})],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='hogar-y-escuela-'+hoy()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);$('dlg').close();toast('Copia preparada. Búscala en tus descargas.')},
async ponCopia(){const antes=db.todo(),c=copia;copia=null;$('dlg').close();try{await db.pon(c.o);toast('Copia cargada.',()=>Promise.resolve(db.pon(antes)).catch(()=>toast('No se ha podido deshacer.')))}catch{toast('No se ha podido cargar la copia. Tus datos siguen como estaban.')}render(true)},
curso(){abrir('curso',{ini:inicio()?.ini||mon(hoy())})},
semana(b){const l=b.dataset.i;abiertas.has(l)?abiertas.delete(l):abiertas.add(l);render(true)},
verP(){view='estudios';history.replaceState(null,'','#estudios');render(true);scrollTo(0,0)},
nav(b){view=b.dataset.i;history.replaceState(null,'','#'+view);render(true);scrollTo(0,0)},
prev(){date=add(date,view==='hoy'?-1:-7);render(true)},next(){date=add(date,view==='hoy'?1:7);render(true)},today(){date=hoy();render(true)},
go(b){date=b.dataset.s;render(true);scrollTo(0,0)},
lec(b){if(date>hoy()){b.checked=false;toast('Podrás marcarla cuando llegue ese día.');return}const m=get(b.dataset.i),o={...m,done:{...m.done}};
  if(o.done[date]){const q=o.done[date];delete o.done[date];o.pos=Math.min(m.pos,q.i);if(q.nota)toast('Lección desmarcada y nota borrada.',()=>save(m))}
  else{const i=idx(m,date);o.done[date]={i,t:lec(m,i).t,nota:''};o.pos=Math.max(m.pos,i+1)}
  save(o);render(true)},
task(b){const t=get(b.dataset.i),o={...t,done:{...t.done}};o.done[b.dataset.s]?delete o.done[b.dataset.s]:o.done[b.dataset.s]=1;save(o);render(true)},
buy(b){const x=get(b.dataset.i);save({...x,ok:!x.ok});render(true)},
clrB(){const x=all('buy').filter(b=>b.ok);if(x.every(b=>save({id:b.id,k:'buy',del:true})))toast('Lista limpia.',()=>x.forEach(save));render(true)},
copyM(){const w=mon(date),old=menu(w);if(save({id:'menu-'+w,k:'menu',p:[...menu(add(w,-7)).p]}))toast('Menú copiado.',()=>save(old));render(true)},
edM(b){abrir('mat',get(b.dataset.i))},edT(b){abrir('task',get(b.dataset.i))},edE(b){abrir('ev',get(b.dataset.i))},
newM(){abrir('mat',NEW.mat())},newT(){abrir('task',NEW.task())},newE(b){abrir('ev',NEW.ev(b.dataset.s))},week(){abrir('week',NEW.week())},
close(){$('dlg').close()},del(){borrar(dl.x);$('dlg').close()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b)});
document.addEventListener('change',e=>{const c=e.target.dataset?.c;
  if(c==='logo')eligeLogo(true);
  if(c==='copia')abreCopia(e.target.files[0]);
  if(c==='menu'){const m=menu(mon(date)),p=[...m.p];p[e.target.dataset.i]=e.target.value;save({id:m.id,k:'menu',p})}
  if(c==='nota'){const m=get(e.target.dataset.i);save({...m,done:{...m.done,[date]:{...m.done[date],nota:e.target.value}}})}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&hoy()!==last){if(date===last)date=hoy();last=hoy();render();bienvenida()}});
// Aviso de versión nueva: se mira cada minuto y al volver a la app. Nunca recarga sin que se pulse el botón.
const VERSION=document.querySelector('meta[name=version]')?.content;let vista='';
async function miraVersion(){
  if(document.hidden||!VERSION||window.claude?.use)return;
  try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const n=await r.json();
    if(typeof n?.v!=='string'||n.v===VERSION||n.v===vista)return;
    vista=n.v;$('upd-t').textContent='Hay una versión nueva de la app.'+(typeof n.texto==='string'&&n.texto?' '+n.texto:'');$('upd').hidden=false}catch{/* sin conexión: se vuelve a mirar después */}}
setInterval(miraVersion,60000);document.addEventListener('visibilitychange',miraVersion);addEventListener('online',miraVersion);miraVersion();
const ruta=()=>{const h=location.hash.slice(1);if(VISTAS[h])view=h};
addEventListener('hashchange',()=>{ruta();render(true)});
function start(s){ruta();if(s?.view){view=s.view;date=s.date}setMode('load');render(true);if(s?.dl)abrir(s.dl.k,s.dl.x,s.vals);else if(!s)bienvenida();boot()}
const hot=window.claude?.hot;hot?.snapshot(()=>({view,date,dl,vals:dl?vals():null}));
hot?.ready?hot.ready(start):start(hot?.data);
}
