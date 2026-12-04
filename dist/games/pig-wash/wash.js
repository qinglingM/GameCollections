'use strict';
// Orthographic ellipsoid ray casting. The washable mask lives on the model, independent
// of the camera and the bathroom art. Y is up; the snout points toward negative X.
(function(root){
 const PI=Math.PI,TAU=PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const skin=[249,163,159],ear=[245,139,144],foot=[184,115,116];
 function makePig(){
  const parts=[];
  function add(c,r,color,coat=true,tilt=0){
   const n=coat?Math.max(12,Math.round(36*Math.max(...r))):0,m=coat?Math.max(8,Math.round(n*.54)):0;
   parts.push({c,r,color,coat,n,m,cs:Math.cos(tilt),sn:Math.sin(tilt),offset:0});
  }
  add([.2,.08,0],[1.13,.72,.65],skin);
  add([-.66,.29,0],[.73,.68,.63],skin);
  add([-1.33,.16,0],[.225,.225,.337],[249,143,148]);
  for(const side of [-1,1]){
   add([-1.536,.185,side*.122],[.033,.060,.042],[96,55,60],false);
   add([-.92,.46,side*.535],[.085,.099,.052],[46,38,48],false);
   add([-.952,.493,side*.574],[.024,.024,.014],[255,248,232],false);
   add([-.59,.88,side*.37],[.181,.34,.145],ear,true,-.37);
   add([-.63,.93,side*.457],[.110,.212,.076],[232,125,135],true,-.37);
   for(const x of [-.55,.82]){
    add([x,-.48,side*.36],[.195,.37,.17],skin);
    add([x-.018,-.765,side*.36],[.188,.116,.164],foot);
   }
  }
  for(let j=0;j<15;j++){const a=j/14*PI*1.78;add([1.26+.12*Math.sin(a)+j*.009,.25+j*.012+.105*(1-Math.cos(a)),.05+j*.001],[.067-j*.0015,.067-j*.0015,.067-j*.0015],skin,false);}
  return parts;
 }
 function local(part,x,y,z){return [part.cs*x+part.sn*y,-part.sn*x+part.cs*y,z];}
 function world(part,x,y,z){return [part.cs*x-part.sn*y+part.c[0],part.sn*x+part.cs*y+part.c[1],z+part.c[2]];}
 function rayBlocked(p,dir,part){
  const v=local(part,...p.map((x,i)=>x-part.c[i])),d=local(part,...dir);
  let A=0,B=0,C=-1;
  for(let k=0;k<3;k++){const u=v[k]/part.r[k],t=d[k]/part.r[k];A+=t*t;B+=u*t;C+=u*u;}
  const delta=B*B-A*C;return delta>0&&(-B+Math.sqrt(delta))/A>.017;
 }
 function noise(x,y,z,seed){return (Math.sin(x*5+y*3.8+seed)+Math.cos(z*7-x*2+seed*2)+Math.sin(y*9+z*6-x*4)+.5*Math.cos(13*x+7*z+seed))*.2857;}
 function game(seed=Math.random()*20){
  const parts=makePig(),cells=[],dirs=Array.from({length:40},(_,i)=>{const y=(i+.5)/20-1,h=Math.sqrt(1-y*y);return [h*Math.cos(i*2.4),y,h*Math.sin(i*2.4)];});
  let total=0;
  for(const part of parts){
   part.offset=cells.length;
   for(let row=0;row<part.m;row++)for(let col=0;col<part.n;col++){
    const a=TAU*(col+.5)/part.n,b=PI*((row+.5)/part.m-.5),nx=Math.cos(a)*Math.cos(b),ny=Math.sin(b),nz=Math.sin(a)*Math.cos(b);
    const point=world(part,nx*part.r[0],ny*part.r[1],nz*part.r[2]);
    const vx=nx/part.r[0],vy=ny/part.r[1],normal=[part.cs*vx-part.sn*vy,part.sn*vx+part.cs*vy,nz/part.r[2]];
    const len=Math.hypot(...normal);for(let i=0;i<3;i++)normal[i]/=len;
    const exposed=[normal,...dirs].some(d=>dot(normal,d)>.14&&!parts.some(other=>other!==part&&rayBlocked(point,d,other)));
    const w=exposed?Math.cos(b)*len*part.r[0]*part.r[1]*part.r[2]/(part.n*part.m):0;
    const dirt=exposed?clamp(.90+noise(...point,seed)*.52-point[1]*.14,.03,1):0;
    cells.push({point,normal,dirt,w,part});total+=w;
   }
  }
  function status(){
   let dirty=0,large=false;
   for(const p of parts){if(!p.coat)continue;
    for(let j=0;j<p.m;j++)for(let i=0;i<p.n;i++){
     const k=p.offset+j*p.n+i,c=cells[k];if(c.dirt>.15){
      dirty+=c.w;
      if(j+1<p.m&&c.w&&cells[p.offset+j*p.n+(i+1)%p.n].dirt>.27&&cells[k+p.n].dirt>.27)large=true;
     }
    }
   }
   return {percent:1-dirty/total,done:dirty<=.03*total&&!large};
  }
  function spray(point,view,dt){
   let changed=false;
   for(const c of cells){
    if(c.dirt<=0||dot(c.normal,view)<-.12)continue;
    const d2=(point[0]-c.point[0])**2+(point[1]-c.point[1])**2+(point[2]-c.point[2])**2;
    if(d2>=.085)continue;
    c.dirt=Math.max(0,c.dirt-dt*(1-d2/.085)*4.6/(c.point[1]<-.25?1.38:1));changed=true;
   }
   return changed;
  }
  return {parts,cells,status,spray,seed};
 }
 function camera(yaw,pitch){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  return {right:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp],eye:[sy*cp,sp,cy*cp]};
 }
 function raster(g,w,h,yaw,pitch,scale,cx=w/2,cy=h/2){
  const cam=camera(yaw,pitch),len=w*h,idx=new Int16Array(len).fill(-1),depth=new Float32Array(len).fill(-999);
  const light=new Float32Array(len),mud=new Float32Array(len),uMap=new Float32Array(len),vMap=new Float32Array(len);
  for(let n=0;n<g.parts.length;n++){
   const p=g.parts[n],centerX=cx+scale*dot(p.c,cam.right),centerY=cy-scale*dot(p.c,cam.up),centerZ=dot(p.c,cam.eye);
   const U=local(p,...cam.right),V=local(p,...cam.up),D=local(p,...cam.eye),inv=p.r.map(r=>1/(r*r));
   const wid=Math.sqrt(U.reduce((s,x,i)=>s+(x*p.r[i])**2,0))*scale+1,hei=Math.sqrt(V.reduce((s,x,i)=>s+(x*p.r[i])**2,0))*scale+1;
   const a=D.reduce((s,x,i)=>s+x*x*inv[i],0);
   for(let y=Math.max(0,Math.floor(centerY-hei));y<Math.min(h,centerY+hei);y++){
    const v=(centerY-y)/scale;
    for(let x=Math.max(0,Math.floor(centerX-wid));x<Math.min(w,centerX+wid);x++){
     const u=(x-centerX)/scale,qx=U[0]*u+V[0]*v,qy=U[1]*u+V[1]*v,qz=U[2]*u+V[2]*v;
     const b=qx*D[0]*inv[0]+qy*D[1]*inv[1]+qz*D[2]*inv[2],c=qx*qx*inv[0]+qy*qy*inv[1]+qz*qz*inv[2]-1,disc=b*b-a*c;
     if(disc<=0)continue;
     const z=(-b+Math.sqrt(disc))/a,k=y*w+x;if(z+centerZ<=depth[k])continue;
     idx[k]=n;depth[k]=z+centerZ;
     const xx=qx+D[0]*z,yy=qy+D[1]*z,zz=qz+D[2]*z,nx=xx*inv[0],ny=yy*inv[1],nz=zz*inv[2],norm=Math.hypot(nx,ny,nz);
     const wx=(p.cs*nx-p.sn*ny)/norm,wy=(p.sn*nx+p.cs*ny)/norm,wz=nz/norm;
     light[k]=.67+.30*Math.max(0,wy*.84+wz*.42-wx*.36)+.10*Math.max(0,wy*.71+wz*.67-wx*.2)**15;
     if(!p.coat)continue;
     uMap[k]=((Math.atan2(zz/p.r[2],xx/p.r[0])/TAU+1)%1)*p.n-.5;
     vMap[k]=clamp((Math.asin(clamp(yy/p.r[1],-1,1))/PI+.5)*p.m-.5,0,p.m-1.001);
     mud[k]=noise(xx+p.c[0],yy+p.c[1],zz+p.c[2],g.seed)*.6+.22*Math.sin(49*xx+yy*8)*Math.cos(35*zz-yy*13)+.12*Math.sin(91*xx+93*yy);
    }
   }
  }
  function hit(x,y){x=Math.round(x);y=Math.round(y);if(x<0||x>=w||y<0||y>=h)return null;
   const k=y*w+x;if(idx[k]<0)return null;const d=depth[k],u=(x-cx)/scale,v=(cy-y)/scale;
   return {point:cam.eye.map((n,i)=>n*d+cam.right[i]*u+cam.up[i]*v),part:idx[k]};}
  function paint(out){
   for(let k=0;k<len;k++){const i=k*4,p=g.parts[idx[k]];if(!p){out[i+3]=0;continue;}
    let coat=0,t=mud[k];if(p.coat){
     const uu=uMap[k],vv=vMap[k],ur=Math.floor(uu),vr=Math.floor(vv),fx=uu-ur,fy=vv-vr,first=p.offset+vr*p.n;
     const l=(ur+p.n)%p.n,r=(l+1)%p.n,c=g.cells;
     const aa=c[first+l].dirt*(1-fx)+c[first+r].dirt*fx,bb=c[first+p.n+l].dirt*(1-fx)+c[first+p.n+r].dirt*fx;
     coat=clamp(((aa*(1-fy)+bb*fy)*(1.03+.25*t)-.10)*2,0,1);
    }
    for(let j=0;j<3;j++)out[i+j]=Math.round(((1-coat)*p.color[j]+coat*([142,100,75][j]+t*27))*light[k]);out[i+3]=255;
   }
   return out;
  }
  return {hit,paint,eye:cam.eye};
 }
 const api={game,raster,camera};if(typeof module!=='undefined')module.exports=api;else root.PigWash=api;
})(globalThis);
