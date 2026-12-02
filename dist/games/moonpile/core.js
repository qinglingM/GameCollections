'use strict';
// Units are relative to the base stone. Time is measured in active seconds.
(function(scope){
 const goal=5, heights=[.42,.39,.36,.33,.30], widths=[1.29,1.17,1.06,.95,.83];
 const base={x:0,y:0,z:0,r:1.62,h:.32};
 function create(){return {phase:'swing',stack:[],time:0,fall:0,piece:null,won:false};}
 function top(s){return s.stack.at(-1)||base;}
 function moving(s){
   const i=s.stack.length,t=top(s),axis=i%2;
   const swing=1.85*Math.sin(s.time*(1.38+i*.17)+.34);
   return {x:t.x+(axis?0:swing),z:t.z+(axis?swing:0),y:t.y+t.h+heights[i]+1.28,r:widths[i],h:heights[i],i};
 }
 function drop(s){
   if(s.phase!=='swing') return false;
   const t=top(s), p=moving(s),dx=p.x-t.x,dz=p.z-t.z;
   s.piece={...p,startY:p.y,landing:t.y+t.h+p.h*.79,dx,dz,stable:Math.hypot(dx/(t.r*.78),dz/(t.r*.70))<=1};
   s.phase='fall';s.fall=0;return true;
 }
 function advance(s,dt){
   if(s.phase==='swing'){s.time+=dt;return;}
   if(s.phase!=='fall' && s.phase!=='slip')return;
   s.fall+=dt;const p=s.piece;
   if(s.phase==='fall'){
     p.y=Math.max(p.landing,p.startY-11*s.fall*s.fall);
     if(p.y>p.landing) return;
     if(!p.stable){s.phase='slip';s.fall=0;return 'slip';}
     s.stack.push({...p});s.piece=null;s.fall=0;s.time=0;s.won=s.stack.length===goal;s.phase=s.won?'result':'swing';
     return s.won?'win':'land';
   }
   p.x+=Math.sign(p.dx)*dt*2.3;p.z+=Math.sign(p.dz)*dt*2.3;p.y=p.landing-8*s.fall*s.fall;
   if(s.fall>.66){s.phase='result';s.piece=null;return 'lose';}
 }
 scope.Moonpile={goal,base,create,top,moving,drop,advance};
})(typeof module==='object' && module.exports ? module.exports : window);
