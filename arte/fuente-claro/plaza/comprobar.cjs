const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const z=require('./zona-referencia.json'),p=require('./piezas.json'),plan=require('./plano.json');
const zone=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):z;
for(const k of ['paso','ruta','altura','terreno','puerta','dimensiones','casilla','subida','props'])assert.deepEqual(zone[k],z[k],'Revisar '+k);
assert.deepEqual(plan,require('./montaje.cjs')(z));
assert.equal(Object.keys(p).length,16);
for(const [id,d] of Object.entries(p)){
 let bytes=fs.readFileSync(path.join(__dirname,'arte',d.archivo));assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(Math.abs(d.kib-bytes.length/1024)<.01);
}
for(let lista of ['suelo','bordes','grupos','fondo','detalles','conservar'])for(let [id] of plan[lista])assert(p[id]||z.piezas[id],id);
for(const [id,x,y] of plan.grupos){
 let tx=Math.round(x),ty=Math.round(y);
 assert(z.paso[ty]?.[tx]!=='.',id+' en paso '+tx+','+ty);
}
let seen=new Set(['5,8']),q=[[5,8]];
for(let [x,y] of q)for(let [i,j] of [[x-1,y],[x+1,y],[x,y+1],[x,y-1]]){
 if(z.paso[j]?.[i]==='.'&&!seen.has(i+','+j)){seen.add(i+','+j);q.push([i,j])}
}
for(let tile of [...z.ruta,z.puerta,[2,11],[6,10],[4,13]])assert(seen.has(tile.join(',')),tile);
for(let [x,y] of z.ruta)assert.equal(z.paso[y][x],'.');
console.log('16 piezas · plano reproducible · centros de grupos fuera de paso · puerta, fuente y ruta accesibles');
