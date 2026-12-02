import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export function createScene(canvas,context){
 const renderer=new THREE.WebGLRenderer({canvas,context,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-4,4,4,-4,.1,60);
 scene.add(new THREE.HemisphereLight(0xfff4ff,0xb39cbe,1.8));
 const sun=new THREE.DirectionalLight(0xffe3cc,3);sun.position.set(-4,9,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;scene.add(sun);
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.16}));plane.rotation.x=-Math.PI/2;plane.position.y=-.32;plane.receiveShadow=true;scene.add(plane);
 const meshes=[];
 for(let index=-1;index<5;index++){
 const geo=new THREE.SphereGeometry(1,72,48),pos=geo.attributes.position;
 const dents=Array.from({length:19},(_,k)=>{const a=k*2.39996+index*.87,b=Math.asin(-.65+1.6*(k%19)/19);return [Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a),.04+.019*(k%4)];});
 for(let j=0;j<pos.count;j++){
 const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);let v=1+.014*Math.sin(x*4+index)*Math.cos(z*4);
 for(const [a,b,c,r] of dents){const d=((x-a)**2+(y-b)**2+(z-c)**2)/(r*r);if(d<5)v-=.031*Math.exp(-d*1.55);}
 pos.setXYZ(j,x*v,y*v,z*v);}
 geo.computeVertexNormals();
 const rgb=index<0?[138,125,177]:MoonScene.colors[index];
 const material=new THREE.MeshStandardMaterial({color:new THREE.Color('rgb('+rgb.join(',')+')'),roughness:.38,metalness:.04});
 const mesh=new THREE.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);meshes.push(mesh);
 }
 const ring=new THREE.Mesh(new THREE.RingGeometry(.09,.135,36),new THREE.MeshBasicMaterial({color:0x796187,transparent:true,opacity:.67,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;scene.add(ring);
 let lastW=0,lastH=0;
 return s=>{
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h;}
 const result=s.phase==='result' && w>=850 && h>=525,t=Moonpile.top(s);
 const scale=Math.min(w/(result?9.8:7.6),(h-(h<510?96:186))/(5.85+t.y*.36),105);
 const target=new THREE.Vector3(t.x*.48,0,t.z*.48),dir=new THREE.Vector3(Math.sin(.53)*Math.cos(.36),Math.sin(.36),Math.cos(.53)*Math.cos(.36));
 camera.position.copy(target).addScaledVector(dir,17);camera.lookAt(target);
 const cx=w*(result?.33:.5),floor=h*(h<510?.72:.70);
 camera.left=-cx/scale;camera.right=(w-cx)/scale;camera.top=floor/scale;camera.bottom=-(h-floor)/scale;camera.updateProjectionMatrix();
 for(const mesh of meshes)mesh.visible=false;
 const moving=s.phase==='swing'?Moonpile.moving(s):null;
 for(const p of [Moonpile.base,...s.stack,s.piece||moving].filter(Boolean)){
 const mesh=meshes[(p.i??-1)+1];mesh.visible=true;mesh.position.set(p.x,p.y,p.z);mesh.scale.set(p.r,p.h,p.r*.88);
 }
 ring.visible=!!moving;if(moving)ring.position.set(moving.x,t.y+t.h+.02,moving.z);
 renderer.render(scene,camera);
 };
}
