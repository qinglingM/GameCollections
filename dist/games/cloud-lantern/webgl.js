import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const palette = { navy: 0x315168, mint: 0x79c5ae, brass: 0xdeb36f, cream: 0xffe7a8 };
const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: .56, ...options });

function skyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const fill = ctx.createLinearGradient(0, 0, 0, 256);
  fill.addColorStop(0, '#719dbb');
  fill.addColorStop(.54, '#b0d6d7');
  fill.addColorStop(1, '#f7e3b7');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCloudView(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.26;
  const scene = new THREE.Scene();
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xb9d2cd, 9, 42);
  const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, .1, 44);
  scene.add(new THREE.HemisphereLight(0xfff5e1, 0x7d9ca5, 1.9));
  const sun = new THREE.DirectionalLight(0xffdfb5, 2.7);
  sun.position.set(-4, 8, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .025;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 27 });
  scene.add(sun, sun.target);

  const paint = material(palette.navy, { metalness: .23 });
  const enamel = material(palette.mint, { roughness: .47 });
  const copper = material(palette.brass, { metalness: .33, roughness: .37 });
  const glow = material(palette.cream, { emissive: 0xffbb58, emissiveIntensity: .20, roughness: .35 });
  const sphere = new THREE.SphereGeometry(1, 22, 15);
  const rod = new THREE.CylinderGeometry(.04, .066, 1, 16);
  const add = (geometry, mat, parent = scene) => {
    const object = new THREE.Mesh(geometry, mat);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  };
  const box = (parent, mat, x, y, z, w, h, d) => {
    const object = add(new THREE.BoxGeometry(w, h, d), mat, parent);
    object.position.set(x, y, z);
    return object;
  };
  const lawn = add(new THREE.PlaneGeometry(90, 56), material(0x71af90, { roughness: .97 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -.26, -12);
  lawn.castShadow = false;
  const plinth = add(new THREE.CylinderGeometry(1.39, 1.48, .21, 44), paint);
  plinth.position.set(-.68, -.145, 0);
  const tile = add(new THREE.CylinderGeometry(1.33, 1.33, .06, 44), enamel);
  tile.position.set(-.68, -.013, 0);
  box(scene, paint, -1.45, 1.55, -.43, .16, 3.13, .20);
  box(scene, enamel, -.72, 3.18, -.42, 1.61, .16, .23);
  box(scene, copper, 0, 3.15, -.22, .23, .18, .46);
  const stations = [0, 1, 2, 3].map(i => {
    const part = add(sphere, i === 0 ? paint : copper);
    part.scale.setScalar(i === 0 ? .13 : .077);
    return part;
  });
  const links = [0, 1, 2].map(i => add(rod, i === 1 ? enamel : paint));

  const lamp = new THREE.Group();
  scene.add(lamp);
  const shade = add(new THREE.SphereGeometry(.29, 32, 20), glow, lamp);
  shade.scale.set(1, 1.12, .89);
  const rim = new THREE.TorusGeometry(.219, .024, 10, 40);
  for (const y of [-.22, .22]) {
    const ring = add(rim, copper, lamp);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const arc = new THREE.CatmullRomCurve3([-.26, 0, .26].map(y => {
      const r = y === 0 ? .295 : .208;
      return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r * .9);
    }));
    add(new THREE.TubeGeometry(arc, 10, .013, 6, false), copper, lamp);
  }
  const hook = add(new THREE.TorusGeometry(.084, .018, 8, 24), copper, lamp);
  hook.position.y = .36;
  const foot = add(new THREE.CylinderGeometry(.115, .16, .07, 20), paint, lamp);
  foot.position.y = -.34;
  const halo = add(new THREE.TorusGeometry(.39, .012, 8, 36), new THREE.MeshBasicMaterial({
    color: 0xfff2bb, transparent: true, opacity: .58, depthWrite: false
  }));
  halo.castShadow = false;

  const cloudMat = material(0xf1f1da, { roughness: .93 });
  const lofts = [1.85,7,15,25,39,64,92,120,154,192,236,287,345,418];
  for (const [index, level] of lofts.entries()) {
    for (let cluster = 0; cluster < 3; cluster++) {
      const cx = (cluster - 1) * 5.7 + Math.sin(index * 1.47 + cluster) * 2.4;
      for (let i = 0; i < 5; i++) {
        const puff = add(sphere, cloudMat);
        puff.castShadow = puff.receiveShadow = false;
        puff.position.set(cx + (i - 2) * .64, level + (i % 3) * .24, -2.1 - cluster * .82 - index % 2);
        puff.scale.set(.77 + i % 3 * .18, .30 + i % 3 * .13, .52);
      }
    }
  }

  const breezes = Array.from({ length: 3 }, () => {
    const group = new THREE.Group();
    scene.add(group);
    const ripple = new THREE.TorusGeometry(1, .018, 6, 48);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xe8ffbd, transparent: true, opacity: .49 - i * .072, depthWrite: false });
      const mesh = add(ripple, mat, group);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = (i - 1.5) * .24;
      mesh.scale.setScalar(1 - i * .11);
      mesh.castShadow = false;
    }
    return group;
  });

  const trail = new THREE.BufferGeometry();
  const dots = new THREE.BufferAttribute(new Float32Array(26 * 3), 3);
  trail.setAttribute('position', dots);
  const trailMesh = new THREE.Points(trail, new THREE.PointsMaterial({
    color: 0xfff3ac, size: .072, transparent: true, opacity: .69, depthWrite: false
  }));
  trailMesh.frustumCulled = false;
  trail.setDrawRange(0, 0);
  scene.add(trailMesh);
  const up = new THREE.Vector3(0, 1, 0);
  const points = Array.from({ length: 4 }, () => new THREE.Vector3());
  const delta = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const wanted = new THREE.Vector3();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w0 = 0, h0 = 0, priorPhase, lastTrailY = -Infinity;
  const sparks = [];

  function draw(state, dt = 0) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== w0 || h !== h0) {
      w0 = w; h0 = h;
      renderer.setSize(w, h, false);
      const aspect = w / h, halfHeight = Math.max(2.05, 2.75 / aspect);
      camera.left = -halfHeight * aspect;
      camera.right = halfHeight * aspect;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
    }
    const rising = state.phase === 'rise' || state.phase === 'result';
    const p = state.lantern;
    points[0].set(0, CloudLantern.anchor.y, 0);
    state.joints.forEach((joint, i) => points[i + 1].set(joint.x, joint.y, 0));
    stations.forEach((station, i) => station.position.copy(points[i]));
    links.forEach((link, i) => {
      delta.subVectors(points[i + 1], points[i]);
      link.position.copy(points[i]).addScaledVector(delta, .5);
      link.scale.y = delta.length();
      link.quaternion.setFromUnitVectors(up, delta.normalize());
    });
    lamp.position.set(p.x, p.y - (rising ? 0 : .35), 0);
    lamp.rotation.z = rising
      ? p.angle || 0
      : Math.atan2(points[2].x - points[3].x, points[2].y - points[3].y) * -.72;
    glow.emissiveIntensity = rising ? 1.08 : .26 + state.charge * 1.75;
    halo.visible = state.phase === 'ready';
    halo.position.copy(lamp.position);
    halo.material.opacity = .50 + (state.hint || 0) * .18;

    const height = state.height;
    if (!rising) {
      sparks.length = 0;
      lastTrailY = -Infinity;
    } else if (state.phase === 'rise' && p.y - lastTrailY > .21) {
      lastTrailY = p.y;
      sparks.push({ x: p.x, y: p.y, wobble: Math.sin(p.y * 8.7) });
      if (sparks.length > 26) sparks.shift();
    }
    for (const [i, spark] of sparks.entries()) dots.setXYZ(i, spark.x + spark.wobble * .10, spark.y - .34, Math.sin(i * 3) * .14);
    dots.needsUpdate = true;
    trail.setDrawRange(0, sparks.length);
    state.lift.forEach((band, i) => {
      const group = breezes[i];
      group.position.set(band.x, (state.startY || 0) + band.y, 0);
      group.visible = rising && Math.abs(height - band.y) < 10;
      group.children.forEach(mesh => { mesh.material.color.set(band.caught ? 0xffd983 : 0xe8ffbd); });
    });

    wanted.set(rising ? p.x * .93 : -.36 + p.x * .16, rising ? p.y + .52 : 1.69 + (p.y - 1) * .15, 0);
    if (!priorPhase || state.phase === 'ready' && priorPhase !== 'ready') focus.copy(wanted);
    else {
      const damping = 1 - Math.exp(-(reduced ? 22 : rising ? 22 : 6) * dt);
      focus.lerp(wanted, damping);
    }
    if (rising && Math.abs(wanted.y - focus.y) > 1.30) focus.y = wanted.y - 1.30;
    camera.position.set(focus.x + 1.38, focus.y + (rising ? .56 : 1.02), 7.5);
    camera.lookAt(focus);
    halo.quaternion.copy(camera.quaternion);
    priorPhase = state.phase;
    renderer.render(scene, camera);
  }

  return { draw, warm: () => renderer.compileAsync(scene, camera), dispose: () => {
    const geometries = new Set(), materials = new Set();
    scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) materials.add(object.material);
    });
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(mat => mat.dispose());
    scene.background.dispose();
    renderer.dispose();
  } };
}
