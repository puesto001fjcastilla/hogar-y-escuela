// Plan de ejemplo, inventado para enseñar cómo funciona la app. Cámbialo por el tuyo.
// Lo que se edita en la app se guarda aparte y sustituye a estos valores.
// b: bloque. d: días (0 = lunes). rep: lecciones seguidas por línea.
// Cada línea de lec: título | actividad | material y páginas
const BLOQUES=['Comenzar el día','Lecturas vivas','Herramientas','Tarde: belleza y manos'];
const L=s=>s.split(';').map(x=>x.trim());
const BASE=[
{id:'ej-can',n:'Canción de la mañana',b:0,d:[0,1,2,3,4],min:10,libro:'Una canción que os guste',rep:5,peq:'Llevan el ritmo con palmas.',act:['Escucharla y tararearla.','Aprender la primera estrofa.','Cantarla con gestos.','Cantarla sin ayuda.','Cantarla para la familia.'],lec:[
'Canción de ejemplo 1',
'Canción de ejemplo 2',
'Canción de ejemplo 3']},
{id:'ej-cue',n:'Cuentos',b:1,d:[0,2,4],min:15,libro:'Un libro de cuentos de casa',rep:1,peq:'Escuchan y representan la historia con muñecos.',act:['Leer y narrar.'],lec:[
'El farolero y la luna|Leer y narrar. Dibujar el farol.|Cuento de ejemplo, págs. 1 a 4',
'La tortuga que coleccionaba nubes|Leer y narrar. Salir a buscar formas en las nubes.|Cuento de ejemplo, págs. 5 a 9',
'El molino que no quería parar|Parar a la mitad: ¿qué crees que pasará?|Cuento de ejemplo, págs. 10 a 14',
'La carta que llegó tarde|Leer y narrar. Escribir una carta a alguien querido.|Cuento de ejemplo, págs. 15 a 18',
'Su cuento preferido, otra vez|Releerlo y representarlo.|Cuento de ejemplo']},
{id:'ej-nat',n:'Naturaleza',b:1,d:[1,3],min:15,libro:'Lupa y cuaderno',rep:1,peq:'Buscan y señalan lo que encuentran.',act:['Observar y contar lo que se ha visto.'],lec:[
'Las hojas de nuestra calle|Recoger tres hojas distintas y compararlas.',
'¿Quién vive bajo una piedra?|Levantarla con cuidado, mirar y volver a dejarla igual.',
'Los pájaros de la ventana|Mirar cinco minutos en silencio y contar cuántos pasan.',
'Una semilla en un vaso|Plantarla y dibujar cómo está hoy.']},
{id:'ej-mat',n:'Matemáticas',b:2,d:[0,1,2,3,4],min:20,libro:'Botones, piedras o garbanzos',rep:1,peq:'Clasifican los botones por colores.',act:['Practicar con objetos.'],lec:[
'Contar hasta diez con botones',
'Formar parejas: pares e impares',
'Partir el diez de todas las maneras',
'Más, menos o igual',
'Medir la mesa con palmos',
'Jugar a las tiendas con monedas de papel']},
{id:'ej-cop',n:'Caligrafía',b:2,d:[1,3],min:10,libro:'Pizarra y cuaderno',rep:2,peq:'Trazan formas grandes en harina.',act:['Practicar en la pizarra.','Copiar una vez, con cuidado.'],lec:[
'Letras redondas: a, o, c',
'Letras altas: l, t, d',
'Copiar su frase preferida']},
{id:'ej-art',n:'Pintura',b:3,d:[0,3],min:20,libro:'Acuarelas y papel',rep:1,peq:'Pintan libremente con los dedos.',act:['Pintar y contar lo que se ha hecho.'],lec:[
'Mezclar amarillo y azul',
'Un cielo al atardecer',
'Una taza de la cocina, del natural']},
{id:'ej-man',n:'Manualidades',b:3,d:[1],min:20,libro:'Papel, tijeras y cola',rep:1,peq:'Rasgan papel y lo pegan.',act:['Practicar.'],lec:[
'Un marcapáginas doblado',
'Una guirnalda de papel',
'Un barco que flote']},
{id:'ej-pas',n:'Paseo',b:3,d:[2,4],min:30,libro:'Al aire libre',rep:1,peq:'Caminan a su ritmo.',fijo:'Salida al aire libre',act:['Traer a casa un hallazgo y contar dónde estaba.'],lec:[]}
].map(m=>({k:'mat',pos:0,done:{},...m}));
const TAREAS=[['Hacer las camas','Todos',[0,1,2,3,4,5,6]],['Recoger la cocina','Adultos',[0,1,2,3,4,5,6]],['Poner la mesa','Niños',[0,1,2,3,4,5,6]],['Lavadora','Adultos',[0,2,4]],['Quitar el polvo','Niños',[3]],['Cambiar sábanas','Todos',[5]]]
.map((t,i)=>({id:'t'+i,k:'task',n:t[0],who:t[1],d:t[2],done:{},ej:1}));
const MENU=[['Lentejas con verduras','Tortilla francesa y ensalada'],['Pollo al horno con patatas','Crema de calabacín'],['Macarrones con tomate','Pescado a la plancha'],['Garbanzos con espinacas','Revuelto de champiñones'],['Arroz con verduras','Pizza casera'],['Pescado al horno','Bocadillos'],['Cocido','Sopa y fruta']];
