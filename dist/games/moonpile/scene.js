'use strict';
// Orthographic software rendering also runs offline and on devices without WebGL.
window.MoonScene=(()=>{
 const colors=[[244,157,113],[188,166,248],[250,216,135],[171,197,248],[216,171,196]];
 const baseColor=[138,125,177],craters=[];
 const az=.53,el=.36,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
 function normalize(v){const len=Math.hypot(...v)||1;return v.map(n=>n/len);}
 function point(a,b){return [Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)];}
 for(let k=0;k<22;k++){const a=k*2.39996,b=Math.asin(-.4+1.32*((k*17%23)/23));craters.push({a,b,r:.044+(k%4)*.013});}
 const sprites=new Map();
 // Lighting depends on the local normal and view direction, so every translation of a
 // stone can reuse the same softly shaded sprite at any screen resolution.
 function sprite(p){
   const key=p.style??-1;if(sprites.has(key))return sprites.get(key);
   const res=115,rx=key<0?Moonpile.base.r:1,ry=key<0?Moonpile.base.h:.345,rz=rx*.88;
   const width=Math.ceil(rx*res*2.2),height=Math.ceil((ry*ce+rx*se)*res*2.05);
   const image=document.createElement('canvas');image.width=width;image.height=height;
   const ctx=image.getContext('2d'),data=ctx.createImageData(width,height);
   const light=[-.43,.77,.47],eye=[sa*ce,se,ca*ce],up=[-sa*se,ce,-ca*se],right=[ca,0,-sa];
   const inv=[1/(rx*rx),1/(ry*ry),1/(rz*rz)],A=eye.reduce((v,n,i)=>v+n*n*inv[i],0);
   const col=key<0?baseColor:colors[key];
   const pits=craters.map(({a,b,r})=>({v:point(a+key*.77,b),r:r*r}));
   for(let iy=0;iy<height;iy++)for(let ix=0;ix<width;ix++){
     const x=(ix-width/2)/res,y=(height/2-iy)/res;
     const q=right.map((n,i)=>n*x+up[i]*y);
     const B=q.reduce((v,n,i)=>v+2*n*eye[i]*inv[i],0),C=q.reduce((v,n,i)=>v+n*n*inv[i],-1),disc=B*B-4*A*C;
     if(disc<0)continue;
     const z=(-B+Math.sqrt(disc))/(2*A),pos=q.map((n,i)=>n+z*eye[i]),n=normalize(pos.map((v,i)=>v*inv[i]));
     const u=[pos[0]/rx,pos[1]/ry,pos[2]/rz];let pit=0;
     for(const d of pits){const delta=(2-2*(u[0]*d.v[0]+u[1]*d.v[1]+u[2]*d.v[2]))/d.r;if(delta<3)pit-=.13*Math.exp(-delta*1.6);}
     const diffuse=Math.max(0,n[0]*light[0]+n[1]*light[1]+n[2]*light[2]);
     const shine=Math.max(0,n[0]*-.2+n[1]*.78+n[2]*.59)**19,idx=(iy*width+ix)*4;
     for(let i=0;i<3;i++)data.data[idx+i]=col[i]*(.55+.47*diffuse+pit)+shine*26;
     data.data[idx+3]=255;
   }
   ctx.putImageData(data,0,0);const out={image,w:width/res,h:height/res};sprites.set(key,out);return out;
 }
 function draw(canvas,s,w=canvas.clientWidth,h=canvas.clientHeight){
   const ctx=canvas.getContext('2d');if(!w||!h)return;
   const dpr=Math.min(devicePixelRatio||1,1.7);
   if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   const result=s.phase==='result' && w>=850 && h>=525;
   const cx=w*(result?.33:.5);
   const view=Moonpile.view(s);
   const scale=Math.min(w/(result?9.8:7.6),(h-(h<510?96:186))/(5.85+(view.y-view.lift)*.36),105);
   const floor=h<510?h*.72:h*.70;
   const recent=Moonpile.visible(s);
   const active=Moonpile.active(s);
   const support=Moonpile.top(s);
   function project(x,y,z){x-=view.x;z-=view.z;return [cx+(x*ca-z*sa)*scale,floor-((y-view.lift)*ce-(x*sa+z*ca)*se)*scale];}
   function oval(x,y,z,rx,ry,fill){const [px,py]=project(x,y,z);ctx.beginPath();ctx.ellipse(px,py,rx*scale,ry*scale,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
   if(s.stack.length<=Moonpile.visibleLayers){
     const [fx,fy]=project(0,-.42,0);const shadow=ctx.createRadialGradient(fx,fy,1,fx,fy,scale*2.6);shadow.addColorStop(0,'#3d31534a');shadow.addColorStop(.62,'#57456622');shadow.addColorStop(1,'#55446600');
     ctx.save();ctx.translate(0,fy);ctx.scale(1,.29);ctx.translate(0,-fy);ctx.fillStyle=shadow;ctx.fillRect(fx-scale*2.7,fy-scale*2.7,scale*5.4,scale*5.4);ctx.restore();
     stone(Moonpile.base);
   }
   function stone(p){
     const item=sprite(p),[px,py]=project(p.x,p.y,p.z),size=p.style===undefined?1:p.r;
     const sw=item.w*scale*size,sh=item.h*scale*size;
     if(p.tilt) {
       const {angle,forwardX,forwardZ}=p.tilt;
       const x=Math.sin(angle)*(forwardX*ca-forwardZ*sa);
       const y=Math.cos(angle)*ce-Math.sin(angle)*(forwardX*sa+forwardZ*ca)*se;
       ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(x,y));
       ctx.drawImage(item.image,-sw/2,-sh/2,sw,sh);ctx.restore();
     } else ctx.drawImage(item.image,px-sw/2,py-sh/2,sw,sh);
   }
   for(const p of recent)stone(p);
   if(s.phase==='swing')oval(active.x,Moonpile.surfaceHeight(support,active.x,active.z)+.015,active.z,.16,.063,'#533c715c');
   if(active)stone(active);
 }
 return {draw,colors};
})();
