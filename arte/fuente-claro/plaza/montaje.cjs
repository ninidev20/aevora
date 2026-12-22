// Datos de presentación. Coordenadas fraccionarias en casillas, medidas en píxeles del juego a zoom 1.
function crearPlano(zona) {
 const escala={
  casa:[416,.535,.837],forja:[289,.39,.855],fuente:[180,.5,.85],puesto:[168,.55,.87],
  arbol:[214,.5,.86],cerezo:[254,.5,.86],banco:[82,.5,.87],farol:[49,.5,.9],
  cajas:[75,.5,.87],flores:[52,.5,.87],escalera:[154,.5,.5],puente:[142,.5,.5]
 };
 const fondo=[],bordes=[],suelo=[],detalles=[];
 // Bosque exterior puramente visual. No amplía los límites del mapa.
 for(let i=0;i<15;i++){
  fondo.push([i%4===1?"cerezo":"arbol",-634+94*i,-170+(i*79%81),246+i*19%91]);
  fondo.push([i%6===0?'cerezo':'arbol',-634+94*i,-64+(i*79%113),238+i*19%97]);
  fondo.push([i%5===2?'cerezo':'arbol',-663+92*i,42+(i*97%99),208+i*37%83]);
 }
 for(let i=0;i<9;i++)fondo.push([i===5?'cerezo':'arbol',-602+i*84,230-Math.floor(i*42),205+i*47%90]);
 for(let i=0;i<8;i++)fondo.push(['arbol',311+64*i,74+(i*97%115),170+i*37%108]);
 // x,y se refieren al centro de una casilla. Los bordes altos quedan fuera o en la banda bloqueada.
 for(let i=0;i<7;i++)bordes.push([['talud-raiz','recodo','talud-raiz','saliente'][i%4],-.87,1.1+2.34*i,108+i*37%23]);
 for(let i=0;i<5;i++)bordes.push([i===2?'saliente':'talud',.55+2.26*i,-.88,118+i*7%24]);
 for(let i=0;i<6;i++)bordes.push([['talud','saliente','talud'][i%3],.25+1.99*i,16.53,117+i*11%23]);
 for(let y of [0,2.1,4.2,6.05,10.2,12.4,14.6,16.3])bordes.push([y===6.05||y===10.2?'saliente':y===4.2?'recodo':'talud-raiz',11.02+Math.sin(y*6)*.16,y,y===6.05||y===10.2?93:120]);
 for(let y=-1;y<18;y+=2){
  for(let x=-1;x<13;x+=2){
   const c=(x*37+y*67+x*y*53+2000)>>>0;
   let id=x>=3&&x<10&&y>3&&y<12?((x+y)%6===0?'losa':'sol'):['sombra-oeste','sombra-copa','sombra-este','sol'][(c^(c>>4))&3];
   suelo.push([id,x,y,id==='losa'?160:155,(c&8)!==0]);
  }
 }
 const grupos=[
  ['hortensia',1.11,3.35,45],['maceta',3.19,3.12,33],['azalea',1.01,2.51,58],
  ['maceta',6.46,2.78,30],['boj',8.14,3.14,46],['hortensia',8.76,3.12,40],
  ['azalea',3.18,11.53,58],['helecho',4.81,11.87,42],['boj',3.2,10.49,41],['azalea',4.37,10.05,45],['helecho',5.1,10.14,35],['talud',8.34,14.88,88],['hortensia',6.12,11.24,35],
  ['helecho',1,14,53],['recodo',7.14,14.23,103],['cerezo',7.7,18.2,268],['arbol',12.1,18.65,259],['arbol',13.6,17.49,200],['arbol',13.2,.55,169],['arbol',14.9,-1.7,236],['azalea',7.72,14.3,58],
  ['boj',6.28,14.63,64],['helecho',6.34,13.7,46],['hortensia',2.08,6.01,35],
  ['boj',11.69,4.63,53],['helecho',11.51,6.14,49],['azalea',11.64,11.28,67],
  ['boj',11.93,13.74,63],['raices',12.27,14.28,79],['helecho',12,10.47,58]
 ];
 for(let i=0;i<8;i++)grupos.push([['azalea','boj','helecho'][i%3],-.73,i*2+.35,50+i*31%30]);
 for(let i=0;i<6;i++)grupos.push([['helecho','boj','azalea'][i%3],i*1.86,16.65,46+i*34%28]);
 for(let [x,y] of [[1,9],[2,11],[9.5,4.7],[3.5,5.3],[4,13.2],[4.8,14],[6.38,12.8],[5.5,11.98],[8.53,12.53],[8.25,14.6],[10.1,12.32],[1.7,8.94]])detalles.push([y>11?'petalos':'hojas',x,y,24+(Math.round(13*x)%18)]);
 return {escala,fondo,bordes,suelo,detalles,grupos,conservar:zona.props.filter(([id,x])=>x<11 && escala[id] && id!=='cerezo')};
}
module.exports=crearPlano;
