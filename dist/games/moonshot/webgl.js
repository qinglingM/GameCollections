import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const scale = 70;
const world = value => value / scale;
const ease = (speed, dt) => 1 - Math.exp(-speed * dt);
const standard = (color, extras = {}) => new THREE.MeshStandardMaterial({ color, roughness: .58, ...extras });

function texture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function skyMap() {
  return texture(512, 512, ctx => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#151b39');
    gradient.addColorStop(.55, '#384e77');
    gradient.addColorStop(1, '#bda19a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 84; i++) {
      ctx.fillStyle = i % 9 ? '#dce4ff59' : '#fff1c9aa';
      ctx.beginPath();
      ctx.arc(i * 83.17 % 512, (i * i * 31.36 + i * 7) % 320, i % 9 ? .63 : 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function groundMap() {
  const map = texture(256, 256, ctx => {
    ctx.fillStyle = '#a9a9ae';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4300; i++) {
      const x = (i * 79.41 + i % 31) % 256;
      const y = (i * i * 2.59 + i * 31.34) % 256;
      ctx.fillStyle = i % 3 ? '#efe9df33' : '#4545523a';
      ctx.fillRect(x, y, 1 + i % 3, 1 + i % 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(56, 56);
  return map;
}

export function createMoonshotView(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(39, 1, .1, 146);
  const sky = skyMap();
  scene.background = sky;
  scene.fog = new THREE.Fog(0x758099, 15, 82);
  scene.add(new THREE.HemisphereLight(0xc1d2ff, 0x797294, 2.18));
  const sun = new THREE.DirectionalLight(0xffdfb4, 2.8);
  sun.position.set(-3, 13, 7);
  sun.target.position.set(3, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 16, bottom: -12, far: 42 });
  sun.shadow.normalBias = .025;
  scene.add(sun, sun.target);

  function add(geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const turf = groundMap();
  const ground = add(new THREE.PlaneGeometry(270, 32), standard(0x898595, { map: turf, roughness: .96 }), 24, -.025, 4);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  const fairway = [standard(0x619889, { roughness: .91 }), standard(0x659d8c, { roughness: .92 })];
  for (let i = 0; i < 18; i++) {
    const left = i * 2.6, right = left + 2.6;
    const a = world(Moonshot.fairwayHalfWidth(left * scale)), b = world(Moonshot.fairwayHalfWidth(right * scale));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([left,0,-a, left,0,a, right,0,-b, right,0,b], 3));
    geometry.setIndex([0,1,2, 2,1,3]);
    geometry.computeVertexNormals();
    add(geometry, fairway[i % 2]).castShadow = false;
  }
  const centerMarks = [];
  for (let x = 1.25; x < 46; x += .85) {
    centerMarks.push(x,.024,0, x + .28,.024,0);
  }
  const centerGeometry = new THREE.BufferGeometry();
  centerGeometry.setAttribute('position', new THREE.Float32BufferAttribute(centerMarks,3));
  const centerLine = new THREE.LineSegments(centerGeometry, new THREE.LineBasicMaterial({
    color:0xd2ebd4, transparent:true, opacity:.52
  }));
  scene.add(centerLine);

  const trailGeometry = new THREE.BufferGeometry();
  const trailPositions = new THREE.BufferAttribute(new Float32Array((Moonshot.trailLimit + 1) * 3),3);
  trailGeometry.setAttribute('position',trailPositions);
  const trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({
    color:0xffdb92, transparent:true, opacity:.84, depthWrite:false
  }));
  trail.frustumCulled = false;
  scene.add(trail);

  const metal = standard(0x7d99ac, { roughness: .36, metalness: .40 });
  const dark = standard(0x4d6579, { roughness: .52, metalness: .28 });
  const glint = standard(0xc2efda, { emissive: 0x74cdb0, emissiveIntensity: .29 });
  const copper = standard(0xe1a780, { roughness: .43, metalness: .30 });
  const ceramic = standard(0xffdbac, { roughness: .41 });
  const box = (x,y,z,w,h,d,m) => add(new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const ballMesh = add(new THREE.SphereGeometry(world(Moonshot.ballRadius), 25, 16), ceramic);
  box(-.77, .033, -.37, 1.62, .12, .96, dark);
  const pivotHeight = world(Moonshot.neutralPivot.y);
  box(-1.22, pivotHeight / 2, -.49, .16, pivotHeight, .18, dark);
  const top = box(-.82, pivotHeight + .075, -.36, 1.1, .15, .23, metal);
  const cradle = add(new THREE.TorusGeometry(.18, .021, 8, 28), glint, 0, .035, 0);
  cradle.rotation.x = -Math.PI / 2;
  const crescent = new THREE.Shape();
  crescent.moveTo(.15,-.11);
  crescent.quadraticCurveTo(-.28,-.20,-.20,.13);
  crescent.quadraticCurveTo(-.13,.28,.11,.23);
  crescent.quadraticCurveTo(-.09,.18,-.051,.038);
  crescent.quadraticCurveTo(-.023,-.06,.15,-.11);
  const seal = add(new THREE.ShapeGeometry(crescent), copper, -.57, .095, -.30);
  seal.rotation.x = -Math.PI / 2;
  seal.castShadow = false;

  const joints = [.095,.073,.077,.143].map((radius,i) => add(new THREE.SphereGeometry(radius,20,14), i===3 ? copper : glint));
  const armShape = new THREE.CylinderGeometry(.061,.088,1,13);
  const arms = Array.from({length:3}, () => add(armShape,metal));
  const grip = add(new THREE.TorusGeometry(.196,.014,8,28), new THREE.MeshBasicMaterial({color:0xc3f7da,transparent:true,opacity:.58,depthWrite:false}));
  grip.castShadow = false;

  const circle = new THREE.CircleGeometry(1,48);
  const rim = new THREE.RingGeometry(.90,1,48);
  const zoneMeshes = Moonshot.zones.map((zone,i) => {
    const color = [0x84cbb3, 0x80c9db, 0xf1c27d][i];
    const area = add(circle,standard(color,{roughness:.85}),world(zone.x),.013,world(zone.z));
    const edge = add(rim,standard(0xd9e6ca,{emissive:color,emissiveIntensity:.14}),world(zone.x),.018,world(zone.z));
    for(const mesh of [area,edge]){
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.set(world(zone.length),world(zone.width),1);
      mesh.castShadow = false;
    }
    const mast = add(new THREE.CylinderGeometry(.019,.025,1.18,8),metal,world(zone.x),.59,world(zone.z-zone.width)+.13);
    const flag = box(mast.position.x+.19,1.07,mast.position.z,.39,.24,.035,standard(color));
    flag.rotation.z = -.07;
    return { area, edge };
  });

  const aim = new THREE.Vector3();
  const addressFocus = new THREE.Vector3();
  const ballFocus = new THREE.Vector3();
  const desiredFocus = new THREE.Vector3();
  const addressOffset = new THREE.Vector3(-3.35, 1.55, 5.35);
  const chaseOffset = new THREE.Vector3(-4.65, 3.04, 3.18);
  const landingOffset = new THREE.Vector3(-3.43, 3.52, 3.8);
  const cameraOffset = new THREE.Vector3();
  const desiredOffset = new THREE.Vector3();
  const trackingOffset = new THREE.Vector3();
  const armLine = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);
  const rollAxis = new THREE.Vector3(), lightOffset = new THREE.Vector3(-6,13,7);
  const links = Array.from({length:4}, () => new THREE.Vector3());
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastW=0,lastH=0,lastPhase;

  function frameSubject(state, dt, reset) {
    const rolling = state.phase === 'roll';
    const settled = state.phase === 'between' || state.phase === 'result';
    const movingBall = rolling || settled && state.shots.at(-1)?.hit;
    const handoff = movingBall
      ? rolling ? THREE.MathUtils.smoothstep(state.time, .06, .54) : 1
      : 0;
    const head = links.at(-1);
    const sway = reduced ? 0 : 1;
    addressFocus.set(
      -.32 + THREE.MathUtils.clamp((head.x + .42) * .31, -.40, .40) * sway,
      .93 + THREE.MathUtils.clamp((head.y - .5) * .23, -.15, .28) * sway,
      head.z * .16 * sway
    );
    const lookAhead = THREE.MathUtils.clamp((state.ball.vx || 0) / 620, 0, 1);
    ballFocus.set(
      ballMesh.position.x + (settled ? .33 : .66 + lookAhead * 1.01),
      .52 + ballMesh.position.y * .56,
      ballMesh.position.z
    );
    desiredFocus.copy(addressFocus).lerp(ballFocus, handoff);
    trackingOffset.copy(chaseOffset).lerp(landingOffset, settled ? 1 : (1 - lookAhead) * .58);
    desiredOffset.copy(addressOffset).lerp(trackingOffset, reduced ? 0 : handoff);
    const narrow = THREE.MathUtils.clamp((1.27 - camera.aspect) / .6, 0, 1);
    desiredOffset.multiplyScalar(1 + narrow * .43);
    if (reset) {
      aim.copy(desiredFocus);
      cameraOffset.copy(desiredOffset);
    } else {
      aim.lerp(desiredFocus, ease(rolling ? 13 : settled ? 5 : 6, dt));
      cameraOffset.lerp(desiredOffset, ease(rolling ? 6 : 4, dt));
    }
    camera.position.copy(aim).add(cameraOffset);
    camera.lookAt(aim);
  }

  function draw(state,dt=0) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const resized=w!==lastW||h!==lastH;
    if(resized){
      lastW=w;lastH=h;
      renderer.setSize(w,h,false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const reset = !lastPhase || state.phase === 'ready' && lastPhase !== 'ready';
    const alpha = ['wind','strike','roll'].includes(state.phase) ? state.renderAlpha : 1;
    links[0].set(world(state.pivot.x),world(state.pivot.y),world(state.pivot.z));
    state.nodes.forEach((node,i) => links[i+1].set(
      world(THREE.MathUtils.lerp(node.px,node.x,alpha)),
      world(THREE.MathUtils.lerp(node.py,node.y,alpha)),
      world(THREE.MathUtils.lerp(node.pz,node.z,alpha))
    ));
    joints.forEach((joint,i)=>joint.position.copy(links[i]));
    arms.forEach((arm,i)=>{
      armLine.subVectors(links[i+1],links[i]);
      arm.position.copy(links[i]).addScaledVector(armLine,.5);
      arm.scale.y=armLine.length();
      arm.quaternion.setFromUnitVectors(up,armLine.normalize());
    });
    top.position.x=world(state.pivot.x)-.49;
    top.position.y=world(state.pivot.y)+.075;
    top.position.z=world(state.pivot.z)-.23;
    grassBall(state,alpha);
    drawTrail(state);
    frameSubject(state, dt, reset);
    sun.target.position.set(aim.x,0,aim.z);
    sun.position.copy(sun.target.position).add(lightOffset);
    grip.visible=state.phase==='ready';
    grip.position.copy(links.at(-1));
    grip.quaternion.copy(camera.quaternion);
    grip.material.opacity=.47+(state.hint||0)*.30;
    const bonus=state.shots.at(-1)?.bonus;
    zoneMeshes.forEach(({edge},i)=>{
      edge.material.emissiveIntensity=(state.phase==='between'||state.phase==='result')&&bonus===Moonshot.zones[i].bonus?.88:.14;
    });
    lastPhase=state.phase;
    renderer.render(scene,camera);
  }

  function grassBall(state,alpha) {
    const ball=state.ball;
    ballMesh.position.set(
      world(THREE.MathUtils.lerp(ball.px??ball.x,ball.x,alpha)),
      world(THREE.MathUtils.lerp(ball.py??ball.y,ball.y,alpha)),
      world(THREE.MathUtils.lerp(ball.pz??ball.z,ball.z,alpha))
    );
    const distance=Math.hypot(ball.x,ball.z);
    if (distance > 0) ballMesh.quaternion.setFromAxisAngle(rollAxis.set(ball.z / distance,0,-ball.x / distance), distance / Moonshot.ballRadius);
    else ballMesh.quaternion.identity();
  }

  function drawTrail(state) {
    const points = state.trail;
    trail.visible = points.length > 0;
    if (!trail.visible) return;
    for (const [index,point] of points.entries()) {
      trailPositions.setXYZ(index,world(point.x),world(point.y * .60),world(point.z));
    }
    if (state.phase === 'roll') {
      trailPositions.setXYZ(points.length,ballMesh.position.x,ballMesh.position.y * .60,ballMesh.position.z);
    }
    trailGeometry.setDrawRange(0,points.length + (state.phase === 'roll' ? 1 : 0));
    trailPositions.needsUpdate = true;
  }

  return {
    draw,
    warm:()=>renderer.compileAsync(scene,camera),
    dispose:()=>{
      const geometry=new Set(), material=new Set();
      scene.traverse(item=>{
        if(item.geometry)geometry.add(item.geometry);
        if(item.material)material.add(item.material);
      });
      geometry.forEach(g=>g.dispose());
      material.forEach(m=>m.dispose());
      sky.dispose();
      turf.dispose();
      renderer.dispose();
    }
  };
}
