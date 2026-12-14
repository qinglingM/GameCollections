'use strict';

const MoonshotScene = (() => {
  const width = 680, height = 390, floor = 321;
  const far = 4.5, depthScale = .41;
  let camera = -136, cameraZ = 0;
  let lastPhase;

  function circle(ctx,x,y,r,color) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  }

  function draw(ctx,state,w,h,dt=0) {
    const s = Math.min(w/width,h/height);
    const yOffset=(h-height*s)/2;
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#151f39');
    sky.addColorStop(.66,'#475d76');
    sky.addColorStop(1,'#747c84');
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.translate((w-width*s)/2,yOffset);
    ctx.scale(s,s);
    const rolling = state.phase === 'roll';
    const hit = rolling || ['between','result'].includes(state.phase) && state.shots.at(-1)?.hit;
    const blend = rolling ? Math.min(1, state.time / .48) : 1;
    const head = state.nodes.at(-1);
    const opening = -136 + Math.max(-22, Math.min(30, (head.x + 31) * .27));
    const follow = state.ball.x - 118 + Math.min(96, (state.ball.vx || 0) * .11);
    const target = hit ? opening + (follow - opening) * (blend * blend * (3 - 2 * blend)) : opening;
    const targetZ = hit ? state.ball.z * (blend * blend) : 0;
    if (!lastPhase || state.phase === 'ready' && lastPhase !== 'ready') {
      camera = target;
      cameraZ = targetZ;
    } else {
      const damping = 1 - Math.exp(-(rolling ? 13 : 6) * dt);
      camera += (target - camera) * damping;
      cameraZ += (targetZ - cameraZ) * damping;
    }
    lastPhase = state.phase;
    const x = n=>170+(n-camera)*1.03;
    const y = (n,z=0)=>floor-n*1.03+(z-cameraZ)*depthScale;
    for(let i=0;i<64;i++) circle(ctx,((i*83.17)%680),((i*i*31.36+i*7)%176)+22,i%9===0?1.25:.64,'#dedfff86');
    ctx.fillStyle='#596374';
    ctx.beginPath();
    ctx.moveTo(-200,277);
    for(let i=0;i<8;i++)ctx.lineTo(96*i,246+(17*i%39));
    ctx.lineTo(width+200, floor+4);
    ctx.lineTo(-200,floor+4);
    ctx.fill();
    ctx.fillStyle='#647984';
    ctx.fillRect(-400,276,width+800,1000);
    for(let i=Math.floor(camera/120)-2;i<Math.floor(camera/120)+9;i++){
      const left=i*120,right=left+120;
      const a=Moonshot.fairwayHalfWidth(left),b=Moonshot.fairwayHalfWidth(right);
      ctx.fillStyle=i%2?'#779f91':'#71988b';
      ctx.beginPath();
      ctx.moveTo(x(left),y(0,-a));
      ctx.lineTo(x(right),y(0,-b));
      ctx.lineTo(x(right),y(0,b));
      ctx.lineTo(x(left),y(0,a));
      ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([15,21]);
    ctx.moveTo(Math.max(0,x(88)),y(0));
    ctx.lineTo(width,y(0));
    ctx.strokeStyle='#d2ebd489';
    ctx.lineWidth=1.5;
    ctx.stroke();
    ctx.restore();
    for(const [i,zone] of Moonshot.zones.entries()){
      const color=['#b1dabb','#9bd5e3','#ffd19e'][i], at=x(zone.x);
      if(at < -220 || at > width+220)continue;
      ctx.strokeStyle=color;
      ctx.lineWidth=2;
      ctx.beginPath();
      const groundY=y(0,zone.z);
      ctx.ellipse(at,groundY,zone.length*1.03,zone.width*depthScale,0,0,Math.PI*2);
      ctx.stroke();
      ctx.fillStyle=color;
      const flagY=y(0,zone.z-zone.width);
      ctx.fillRect(at,flagY-47,2,45);
      ctx.fillRect(at,flagY-47,22,13);
    }
    if(camera<220){
      const pivot=state.pivot;
      ctx.fillStyle='#4a6476';
      ctx.fillRect(x(-75),y(Moonshot.neutralPivot.y),13,Moonshot.neutralPivot.y*1.03);
      ctx.fillRect(x(-75),y(pivot.y)+3,x(pivot.x)-x(-75),11);
      ctx.fillStyle='#687d91';
      ctx.fillRect(x(-108),floor-4,80,7);
      const points = [pivot,...state.nodes];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        ctx.lineCap='round';
        ctx.beginPath();
        ctx.moveTo(x(a.x),y(a.y,a.z));
        ctx.lineTo(x(b.x),y(b.y,b.z));
        ctx.lineWidth=9;
        ctx.strokeStyle='#a2bbc5';
        ctx.stroke();
        circle(ctx,x(a.x),y(a.y,a.z),far+1.5,'#b8f3d9');
      }
      const head=points.at(-1);
      circle(ctx,x(head.x),y(head.y,head.z),10,'#bd775e');
      circle(ctx,x(head.x)-3,y(head.y,head.z)-3,4,'#f4c7a7');
      if(state.phase==='ready'){
        ctx.beginPath();
        ctx.arc(x(head.x),y(head.y,head.z),16+3*(state.hint||0),0,Math.PI*2);
        ctx.lineWidth=1.5;
        ctx.strokeStyle='#dff0cc96';
        ctx.stroke();
      }
    }
    const ball=state.ball;
    if(state.trail.length) {
      ctx.beginPath();
      const start=state.trail[0];
      ctx.moveTo(x(start.x),y(start.y*.60,start.z));
      for(const point of state.trail.slice(1))ctx.lineTo(x(point.x),y(point.y*.60,point.z));
      ctx.lineTo(x(ball.x),y(ball.y*.60,ball.z));
      ctx.strokeStyle='#ffdc97d9';
      ctx.lineWidth=2;
      ctx.stroke();
    }
    const bx=x(ball.x),by=y(ball.y,ball.z);
    const material=ctx.createRadialGradient(bx-3,by-3,1,bx,by,10);
    material.addColorStop(0,'#fff6da');
    material.addColorStop(.58,'#f5d598');
    material.addColorStop(1,'#b98264');
    circle(ctx,bx,by,9,material);
    ctx.restore();
  }
  return { draw };
})();
