import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export function createScene(canvas,context){
 const renderer=new THREE.WebGLRenderer({canvas,context,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-4,4,4,-4,.1,60);
 scene.add(new THREE.HemisphereLight(0xfff4ff,0xb39cbe,1.8));
 const sun=new THREE.DirectionalLight(0xffe3cc,3);sun.position.set(-4,9,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;scene.add(sun,sun.target);
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.16}));plane.rotation.x=-Math.PI/2;plane.position.y=-.32;plane.receiveShadow=true;scene.add(plane);
 const variants=[];
 for(let index=-1;index<Moonpile.styles;index++){
 const geo=new THREE.SphereGeometry(1,72,48),pos=geo.attributes.position;
 const dents=Array.from({length:19},(_,k)=>{const a=k*2.39996+index*.87,b=Math.asin(-.65+1.6*(k%19)/19);return [Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a),.04+.019*(k%4)];});
 for(let j=0;j<pos.count;j++){
 const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);let v=1+.014*Math.sin(x*4+index)*Math.cos(z*4);
 for(const [a,b,c,r] of dents){const d=((x-a)**2+(y-b)**2+(z-c)**2)/(r*r);if(d<5)v-=.031*Math.exp(-d*1.55);}
 pos.setXYZ(j,x*v,y*v,z*v);}
 geo.computeVertexNormals();
 const rgb=index<0?[138,125,177]:MoonScene.colors[index];
 const material=new THREE.MeshStandardMaterial({color:new THREE.Color('rgb('+rgb.join(',')+')'),roughness:.38,metalness:.04});
 variants.push({geo,material});
 }
 const meshes=Array.from({length:Moonpile.visibleLayers+2},()=>{
   const mesh=new THREE.Mesh(variants[0].geo,variants[0].material);
   mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);return mesh;
 });
 const ring=new THREE.Mesh(new THREE.RingGeometry(.09,.135,36),new THREE.MeshBasicMaterial({color:0x796187,transparent:true,opacity:.67,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;scene.add(ring);
 const target=new THREE.Vector3(),dir=new THREE.Vector3(Math.sin(.53)*Math.cos(.36),Math.sin(.36),Math.cos(.53)*Math.cos(.36));
 const lightOffset=new THREE.Vector3(-4,9,5),tiltAxis=new THREE.Vector3();
 let lastW=0,lastH=0;
 return s=>{
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h;}
 const result=s.phase==='result' && w>=850 && h>=525,t=Moonpile.top(s),view=Moonpile.view(s);
 const scale=Math.min(w/(result?9.8:7.6),(h-(h<510?96:186))/(5.85+(view.y-view.lift)*.36),105);
 target.set(view.x,view.lift,view.z);
 camera.position.copy(target).addScaledVector(dir,17);camera.lookAt(target);
 sun.target.position.copy(target);sun.position.copy(target).add(lightOffset);
 const cx=w*(result?.33:.5),floor=h*(h<510?.72:.70);
 camera.left=-cx/scale;camera.right=(w-cx)/scale;camera.top=floor/scale;camera.bottom=-(h-floor)/scale;camera.updateProjectionMatrix();
 for(const mesh of meshes)mesh.visible=false;
 const active=Moonpile.active(s);
 const visible=Moonpile.visible(s);
 if(s.stack.length<=Moonpile.visibleLayers)visible.unshift(Moonpile.base);
 if(active)visible.push(active);
 for(const [i,p] of visible.entries()){
 const mesh=meshes[i],variant=variants[(p.style??-1)+1];
 mesh.geometry=variant.geo;mesh.material=variant.material;
 mesh.visible=true;mesh.position.set(p.x,p.y,p.z);mesh.scale.set(p.r,p.h,p.r*.88);
 if(p.tilt)mesh.quaternion.setFromAxisAngle(tiltAxis.set(p.tilt.forwardZ,0,-p.tilt.forwardX),p.tilt.angle);
 else mesh.quaternion.identity();
 }
 ring.visible=s.phase==='swing';
 if(ring.visible)ring.position.set(active.x,Moonpile.surfaceHeight(t,active.x,active.z)+.02,active.z);
 renderer.render(scene,camera);
 };
}
