'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {Moonpile:g}=require('../dist/games/moonpile/core.js');
const cloud=require('../dist/games/cloud-lantern/core.js');
const root=path.resolve(__dirname,'../dist');
const moonshot=vm.runInNewContext(fs.readFileSync(path.join(root,'games/moonshot/core.js'),'utf8')+'\nMoonshot');
for(const fps of [20,30,60,120]){
 let sample=0;
 const s=g.create(()=>[.1,.2,.5,.8,.9,.5][sample++%6]);
 const widths=new Set(),speeds=new Set();
 for(let i=0;i<36;i++){
   widths.add(g.moving(s).r);speeds.add(s.next.speed);
   assert(g.drop(s));assert(!g.drop(s));
   for(let j=0;j<fps&&s.phase==='fall';j++)g.advance(s,1/fps);
   assert.equal(s.stack.length,i+1);
   assert.equal(s.phase,'swing');
 }
 assert.equal(widths.size,2);assert.equal(speeds.size,2);
 assert(g.view(s).lift>0);assert(g.visible(s).includes(g.top(s)));
 s.time=(Math.PI/2-s.next.offset)/s.next.speed;
 assert(g.drop(s));
 for(let j=0;j<fps*3;j++)g.advance(s,1/fps);
 assert.equal(s.phase,'result');assert(!g.drop(s));assert.equal(s.stack.length,36);

 const lean=g.create(()=>.5), place=(offset)=>{
   lean.time=(Math.asin(offset/1.85)-lean.next.offset)/lean.next.speed;
   assert(g.drop(lean));
   let outcome;
   for(let frame=0;frame<fps&&!outcome;frame++)outcome=g.advance(lean,1/fps);
   return outcome;
 };
 assert.equal(place(.43),'land');
 assert(g.top(lean).y<g.surfaceHeight(g.base,0,0)+g.top(lean).h*.79);
 for(let layer=1;layer<4;layer++)assert.equal(place(.43),'land');
 assert(lean.load>.85&&lean.load<1);
 assert.equal(place(.43),'collapse');
 assert(lean.collapse.first<lean.stack.length);
 const tip=g.active(lean);
 for(let frame=0;frame<Math.ceil(fps*.65);frame++)g.advance(lean,1/fps);
 const tilted=g.active(lean);
 assert(tilted.tilt.angle>0);
 assert((tilted.x-tip.x)*lean.collapse.forwardX+(tilted.z-tip.z)*lean.collapse.forwardZ>0);
 for(let frame=0;frame<fps;frame++)g.advance(lean,1/fps);
 assert.equal(lean.phase,'result');assert.equal(lean.stack.length,4);
 assert.equal(g.visible(lean)[0],lean.stack[0]);

 function fly(gestureDuration){
   const state=cloud.create();
   assert(!cloud.release(state));
   for(let i=1;i<=10;i++)assert(cloud.roll(state,.5+.042*i,gestureDuration/10));
   assert(state.lantern.x>cloud.pivot.x&&state.lantern.angle>0);
   assert.equal(state.apex,undefined);
   cloud.advance(state,.3);
   assert(state.speed<state.peakSpeed);
   assert(cloud.release(state));assert(!cloud.release(state));
   const launchY=state.lantern.y;
   let finished=0;
   for(let frame=0;frame<fps*4;frame++)finished+=cloud.advance(state,1/fps);
   assert.equal(finished,1);assert.equal(state.phase,'result');
   assert.equal(state.score,Math.round(state.lantern.y-launchY));
   return state.score;
 }
 assert(fly(.14)>fly(.32));assert(fly(.32)>fly(.85));
 const quick=fly(.055), veryQuick=fly(.025);
 assert(quick>170);assert(veryQuick>quick);
 const canceled=cloud.create();
 cloud.roll(canceled,.8,.08);cloud.cancel(canceled);
 assert.equal(canceled.peakSpeed,0);assert(!cloud.release(canceled));
 const rail=cloud.create();
 for(const position of [1.1,1.4,1.7,2.8]){
   const angle=rail.lantern.angle;
   assert(cloud.roll(rail,position,.05));
   assert.equal(rail.ball,1);assert(rail.lantern.angle>angle);
 }
 assert(rail.lantern.angle>2*Math.PI);
 assert(cloud.roll(rail,1.7,.05));
 assert.equal(rail.ball,0);assert.equal(rail.lantern.angle,1.2*Math.PI);
 assert(cloud.roll(rail,2.8,.05));
 assert.equal(rail.ball,1);assert(rail.speed>4.2);
 assert(cloud.roll(rail,2.55,.05));assert(Math.abs(rail.ball-.75)<1e-9);
 assert(rail.lantern.angle>2*Math.PI);
 const wrappedPose={...rail.lantern};
 assert(cloud.release(rail));
 assert.equal(rail.lantern.x,wrappedPose.x);assert.equal(rail.lantern.y,wrappedPose.y);
 assert(Math.abs(Math.sin(rail.launch.angle)-Math.sin(wrappedPose.angle))<1e-12);
 assert(Math.abs(rail.launch.angle)<=Math.PI);
 const leftRail=cloud.create();
 assert(cloud.roll(leftRail,-.1,.12));assert.equal(leftRail.ball,0);
 const leftAngle=leftRail.lantern.angle;
 assert(cloud.roll(leftRail,-.4,.05));assert.equal(leftRail.ball,0);assert(leftRail.lantern.angle<leftAngle);

 for(const sample of [.01,.99]){
   const values=[[.09,.3,.4],[.09,.8,.4],[.91,.6,.4]];
   const draws=values.flatMap(launch=>[sample,sample,...launch]);
   let index=0;
   const shot=moonshot.create(()=>draws[index++]);
   const landings=[];
   let previousBearing;
   for(let n=0;n<3;n++){
     assert(moonshot.wind(shot));assert(!moonshot.wind(shot));
     moonshot.advance(shot,1/fps);
     assert.equal(Math.sign(shot.pivot.z),sample<.5?1:-1);
     assert.equal(Math.sign(shot.pivot.x-moonshot.neutralPivot.x),sample<.5?-1:1);
     let angle;
     for(let frame=0;frame<fps*12&&shot.shots.length===n;frame++){
       if(moonshot.advance(shot,1/fps).includes('strike'))angle=Math.atan2(shot.ball.vz,shot.ball.vx);
     }
     const bearing=shot.shots[n]?.bearing;
     assert(Math.abs(angle-bearing*Math.PI/180)<1e-12);
     assert(Math.abs(bearing)<=42);
     if(n===0)assert.equal(bearing,(values[n][0]*2-1)*42);
     else assert(Math.abs(bearing-previousBearing)>=12-1e-10);
     previousBearing=bearing;
     assert(shot.shots[n]?.hit);
     assert.equal(Math.hypot(shot.ball.vx,shot.ball.vy,shot.ball.vz),0);
     const groundDistance=Math.hypot(shot.ball.x,shot.ball.z)/moonshot.unitsPerMetre;
     const displayDistance=shot.shots[n].distance;
     assert.equal(shot.distance,groundDistance);
     assert.equal(displayDistance,Math.round(groundDistance*10)/10);
     if(shot.ball.x)assert(Math.abs(Math.atan2(shot.ball.z,shot.ball.x)-angle)<1e-10);
     assert.equal(shot.shots[n].points,Math.round(displayDistance)+shot.shots[n].bonus);
     landings.push({groundDistance,displayDistance});
     moonshot.next(shot);
   }
   landings.sort((a,b)=>a.groundDistance-b.groundDistance);
   assert(landings.every((landing,i)=>i===0||landing.displayDistance>landings[i-1].displayDistance));
   assert(landings.at(-1).displayDistance-landings[0].displayDistance>30);
   assert.equal(shot.phase,'result');
   assert.equal(index,15);
   moonshot.restart(shot);
   assert.equal(shot.lastBearing,previousBearing);
   assert.equal(shot.bearing,null);
   assert.equal(shot.shots.length,0);
 }
}
const index=fs.readFileSync(path.join(root,'index.html'),'utf8'),sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const common=fs.readFileSync(path.join(root,'common.js'),'utf8');
for(const [saved,expected] of [[null,'en'],['unknown','en'],['ja','ja'],['zh','zh-CN']]){
 const document={documentElement:{},querySelectorAll:()=>[]};
 vm.runInNewContext(common,{
   document,window:{dispatchEvent(){}},Event:class {},navigator:{languages:['zh-CN','ja']},
   localStorage:{getItem:key=>key==='little-orbit:language'?JSON.stringify(saved):null}
 });
 assert.equal(document.documentElement.lang,expected);
}
assert.match(index,/<html lang="en"/);
for(const match of index.matchAll(/<li data-slug="([\w-]+)"/g)){
 const dir='games/'+match[1]+'/';for(const asset of ['index.html','icon.png','thumb.webp'])assert(fs.existsSync(path.join(root,dir,asset)));
 assert(sitemap.includes(dir+'</loc>'));const page=fs.readFileSync(path.join(root,dir,'index.html'),'utf8');
 assert.match(page,/<html lang="en"/,dir);
 for(const token of ['rel="canonical"','application/ld+json','<main','<h1'])assert(page.includes(token),token);
 if(match[1]!=='snow-globe') assert(page.includes('data-result='));
}
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(v=>v.isDirectory()?walk(path.join(dir,v.name)):[path.join(dir,v.name)]);}
for(const file of walk(root).filter(f=>f.endsWith('.html'))){
 const html=fs.readFileSync(file,'utf8');
 for(const [,raw] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
 if(/^(https?:|#|data:)/.test(raw))continue;
 assert(fs.existsSync(path.resolve(path.dirname(file),raw)),file+' -> '+raw);
 }}
console.log('PASS · endless stacking, centre-of-mass collapse, randomized shots, landing distance and uncapped speed-to-height at 4 frame rates, catalog, metadata and local links');
require('./check-pi.cjs');
require('./check-snow-globe.cjs');
