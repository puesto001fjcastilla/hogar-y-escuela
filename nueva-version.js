// Antes de publicar: node nueva-version.js "Qué hay de nuevo, en una frase"
// Pone un número de versión nuevo; quien tenga la app abierta verá el aviso para actualizar.
const fs=require('fs'),path=require('path'),aqui=f=>path.join(__dirname,f);
const v=new Date().toISOString().replace(/\D/g,'').slice(0,14),texto=(process.argv[2]||'').trim();
let h=fs.readFileSync(aqui('index.html'),'utf8');
const cambia=(re,por,n)=>{if((h.match(re)||[]).length!==n)throw Error('index.html no tiene el formato esperado: '+re);h=h.replace(re,por)};
cambia(/<meta name="version" content="[^"]*">/g,`<meta name="version" content="${v}">`,1);
cambia(/<script src="(curriculo|versiculos|ia|nube|app)\.js(?:\?v=\d+)?">/g,(_,n)=>`<script src="${n}.js?v=${v}">`,5);
fs.writeFileSync(aqui('index.html'),h);
fs.writeFileSync(aqui('version.json'),JSON.stringify({v,texto})+'\n');
console.log('Versión',v,texto);
