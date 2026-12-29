// Usuario y datos sincronizados con Firebase. Solo se descarga cuando alguien entra con su usuario.
// Esta configuración identifica el proyecto y es pública: lo que protege los datos es firestore.rules.
window.NUBE=(()=>{
const CONFIG={
  apiKey:'AIzaSyCCayzBIaaR4CFEtcA3aB4oxr2FIKHaA-c',
  authDomain:'hogar-y-escuela.firebaseapp.com',
  projectId:'hogar-y-escuela',
  storageBucket:'hogar-y-escuela.firebasestorage.app',
  messagingSenderId:'318162109547',
  appId:'1:318162109547:web:5d166f2e1ee14eaa571d2e'
};
// Cobro mensual y códigos: false = apagado, la app es libre. Antes de poner true hay que seguir servidor/PASOS.md.
const COBRO=false;
const SDK='https://www.gstatic.com/firebasejs/13.5.1/';
let carga=null;
function abre(){
  return carga??=(async()=>{
    const [a,u,f]=await Promise.all(['app','auth','firestore'].map(m=>import(SDK+'firebase-'+m+'.js')));
    const app=a.initializeApp(CONFIG),auth=u.getAuth(app);auth.languageCode='es';
    // La copia local permite consultar y apuntar cosas aunque se corte la conexión un momento.
    const fs=f.initializeFirestore(app,{localCache:f.persistentLocalCache({tabManager:f.persistentMultipleTabManager()})});
    return{u,f,auth,fs}})().catch(e=>{carga=null;throw e})}
return{COBRO,
  // Avisa de hasta cuándo tiene acceso. Solo el servidor puede cambiarlo.
  async acceso(uid,avisa){const{f,fs}=await abre();f.onSnapshot(f.doc(fs,'accesos',uid),{includeMetadataChanges:true},s=>{const d=s.data();avisa(d?{...d,pago:d.pago?.toMillis()||0,codigo:d.codigo?.toMillis()||0}:null,s.metadata.fromCache)},()=>avisa(null,false))},
  async registrar(correo,clave,nombre){const{u,auth}=await abre(),{user}=await u.createUserWithEmailAndPassword(auth,correo,clave);await u.updateProfile(user,{displayName:nombre}).catch(()=>{});await u.sendEmailVerification(user).catch(()=>{})},
  // Llama al servidor de cobros. e.claro es el mensaje que se puede enseñar.
  async api(metodo,ruta,datos){
    const h={'Content-Type':'application/json'};if(ruta!=='precio'){const{auth}=await abre();h.Authorization='Bearer '+await auth.currentUser.getIdToken()}
    const r=await fetch('/api/'+ruta,{method:metodo,headers:h,body:datos&&JSON.stringify(datos)}),j=await r.json().catch(()=>({}));
    if(!r.ok)throw Object.assign(Error('api '+r.status),{claro:typeof j.error==='string'?j.error:''});return j},
  // Devuelve el usuario que ya había entrado, o null. avisa() se llama si después sale en otra pestaña.
  async usuario(avisa){const{u,auth}=await abre();await auth.authStateReady();const x=auth.currentUser;
    if(x)u.onAuthStateChanged(auth,y=>{if(y?.uid!==x.uid)avisa()});
    // El nombre y el logo van en la propia cuenta: se piden al servidor por si se cambiaron en otro dispositivo.
    if(x)await Promise.race([u.reload(x).catch(()=>{}),new Promise(r=>setTimeout(r,3000))]);
    return x&&{clave:x.providerData.some(p=>p.providerId==='password'),uid:x.uid,correo:x.email,nombre:x.displayName||'',logo:/\/av-([a-z]+)\.webp$/.exec(x.photoURL||'')?.[1]||''}},
  async perfil(nombre,logo){const{u,auth}=await abre();await u.updateProfile(auth.currentUser,{displayName:nombre,photoURL:'https://puesto001fjcastilla.github.io/hogar-y-escuela/img/av-'+logo+'.webp'})},
  async entrar(correo,clave){const{u,auth}=await abre();await u.signInWithEmailAndPassword(auth,correo,clave)},
  // Se carga antes de pulsar el botón: si no, algunos navegadores bloquean la ventana de Google.
  prepara(){abre().catch(()=>{})},
  async google(){const{u,auth}=await abre(),g=new u.GoogleAuthProvider();g.setCustomParameters({prompt:'select_account'});await u.signInWithPopup(auth,g)},
  // Pide confirmar la identidad, borra primero los datos y al final el usuario.
  async borrar(uid,clave){
    const{u,f,auth,fs}=await abre(),x=auth.currentUser;
    if(x.providerData.some(p=>p.providerId==='password'))await u.reauthenticateWithCredential(x,u.EmailAuthProvider.credential(x.email,clave));else await u.reauthenticateWithPopup(x,new u.GoogleAuthProvider());
    if(COBRO)await NUBE.api('POST','baja');
    for(const[c,n]of[['fotos',10],['items',300]])for(;;){const s=await f.getDocsFromServer(f.query(f.collection(fs,'users',uid,c),f.limit(n)));if(s.empty)break;const b=f.writeBatch(fs);s.docs.forEach(d=>b.delete(d.ref));await b.commit()}
    await u.deleteUser(x);try{await f.terminate(fs);await f.clearIndexedDbPersistence(fs)}catch{/* otra pestaña abierta la está usando */}},
  async olvido(correo){const{u,auth}=await abre();await u.sendPasswordResetEmail(auth,correo)},
  async salir(){const{u,f,auth,fs}=await abre();await u.signOut(auth);try{await f.terminate(fs);await f.clearIndexedDbPersistence(fs)}catch{/* otra pestaña abierta la está usando */}},
  // Misma forma que la base de datos de Claude, dentro de la carpeta de cada usuario.
  async db(uid){const{f,fs}=await abre(),col=f.collection(fs,'users',uid,'items');let ult={};
    const foto=i=>f.doc(fs,'users',uid,'fotos',i);
    return{nube:true,todo:()=>ult,
      fotos:{pon:(i,d)=>f.setDoc(foto(i),{d}),lee:async i=>(await f.getDoc(foto(i))).data()?.d,quita:i=>f.deleteDoc(foto(i))},
      async pon(o){const ops=[...Object.keys(ult).filter(i=>!o[i]).map(i=>b=>b.delete(f.doc(col,i))),...Object.entries(o).map(([i,x])=>b=>b.set(f.doc(col,i),x))];
        for(let i=0;i<ops.length;i+=400){const b=f.writeBatch(fs);ops.slice(i,i+400).forEach(g=>g(b));await b.commit()}},
      doc:p=>({set:x=>f.setDoc(f.doc(col,p.replace('items/','')),x)}),
      collection:()=>({onSnapshot:(ok,mal)=>f.onSnapshot(col,{includeMetadataChanges:true},s=>{ult=Object.fromEntries(s.docs.map(d=>[d.id,d.data()]));ok(s)},mal)})}}
}})();
