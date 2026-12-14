'use strict';
const assert=require('node:assert/strict');
const {game,raster}=require('../dist/games/pig-wash/wash.js');
for(const seed of [3,11]){
 const g=game(seed),size=116,scale=29;
 assert(!g.status().done);
 const timing=game(seed);
 for(const belly of [false,true]){
  const cell=timing.cells.find(c=>c.dirt>1&&(c.point[1]<-.25)===belly);
  timing.spray(cell.point,cell.normal,.249);
  assert(cell.dirt>0);
  timing.spray(cell.point,cell.normal,.051);
  assert.equal(cell.dirt,0);
 }
 const initial=g.cells.map(c=>c.dirt);
 const washView=(yaw,pitch)=>{
  const view=raster(g,size,size,yaw,pitch,scale);
  assert.equal(view.hit(0,0),null);
  for(let y=1;y<size;y+=3)for(let x=1;x<size;x+=3){
   const hit=view.hit(x,y);if(hit)g.spray(hit.point,view.eye,.33);
  }
 };
 washView(-.51,.16);assert(!g.status().done);
 assert(g.cells.some((c,i)=>c.dirt<initial[i]));
 assert(g.cells.some((c,i)=>c.w>0&&c.dirt>.6&&c.dirt===initial[i]));
 for(let j=0;j<7&&!g.status().done;j++){
  for(const pitch of [-1.49,-.88,-.3,.38,.94,1.48])for(let i=0;i<8;i++)washView(i*Math.PI/4+j*.12,pitch);
 }
 assert(g.status().done,JSON.stringify(g.status()));assert(g.status().percent>=.97);
 console.log('PASS · 0.25–0.30 s direct wash, front-only incomplete, full orbit + belly wash, finish threshold · seed '+seed);
}
