'use strict';

const CloudScene = (() => {
  function oval(ctx,x,y,rx,ry,color) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  }

  function line(ctx,x,y,u,v,color,width) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.lineCap='round';
    ctx.stroke();
  }

  function lantern(ctx, x, y, r, angle, charge) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    const glass = ctx.createRadialGradient(-r*.23,-r*.22,1,0,0,r*1.2);
    glass.addColorStop(0,'#fff8ce');
    glass.addColorStop(.50,'#ffe5a1');
    glass.addColorStop(1,'#e79650');
    ctx.shadowColor='#ffdc7f';
    ctx.shadowBlur=r*(.3+charge*1.6);
    oval(ctx,0,0,r,r*1.12,glass);
    ctx.shadowBlur=0;
    for (const offset of [-.64,0,.64]) {
      ctx.beginPath();
      ctx.moveTo(offset*r*.67,-r*.84);
      ctx.quadraticCurveTo(offset*r*1.49,0,offset*r*.67,r*.83);
      ctx.lineWidth=Math.max(1,r*.061);
      ctx.strokeStyle='#b78258';
      ctx.stroke();
    }
    for(const y of [-.81,.81]) line(ctx,-r*.66,r*y,r*.66,r*y,'#b98260',Math.max(2,r*.11));
    oval(ctx,0,-r*1.24,r*.22,r*.18,'#bf8b59');
    oval(ctx,0,r*1.07,r*.37,r*.14,'#526f76');
    ctx.restore();
  }

  function draw(ctx,state,w,h) {
    const p=state.lantern;
    const rise=state.phase==='rise'||state.phase==='result';
    const s=Math.min(w/5.7,h/(rise?4.25:6.8));
    const focusX=rise?p.x*.9:-.27+p.x*.10;
    const focusY=rise?p.y+.47:2.65;
    const x=n=>w*.50+(n-focusX)*s;
    const y=n=>h*.52-(n-focusY)*s;
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#78a1c1');
    sky.addColorStop(.57,'#add5d7');
    sky.addColorStop(1,'#f7e6bb');
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,w,h);
    const cloudStep=rise?9:1.7;
    const first=Math.max(1,Math.round((focusY-h/s*.58)/cloudStep));
    for(let level=first;level<first+4;level++){
      for(let c=0;c<4;c++){
        const bx=(c-1.5)*3.6+Math.sin(level*1.50+c)*.8;
        for(let i=0;i<4;i++) oval(ctx,x(bx+i*.36),y(level*cloudStep+Math.sin(i)*.20),s*.44,s*(.16+i%2*.08),'#fffbe197');
      }
    }
    if (p.y < 6) {
      const {pivot,rodLength}=CloudLantern;
      const angle=CloudLantern.armAngle(state.trackPosition);
      const endX=pivot.x+rodLength*Math.sin(angle),endY=pivot.y-rodLength*Math.cos(angle);
      ctx.fillStyle='#81b794';
      ctx.fillRect(0,y(-.02),w,h);
      oval(ctx,x(-.62),y(.02),s*1.35,s*.14,'#496f77');
      line(ctx,x(-1.45),y(-.05),x(-1.45),y(pivot.y),'#416678',s*.13);
      line(ctx,x(-1.45),y(pivot.y),x(pivot.x),y(pivot.y),'#75ad9c',s*.14);
      line(ctx,x(pivot.x),y(pivot.y),x(endX),y(endY),'#426a7c',s*.092);
      for (const [jointX,jointY] of [[pivot.x,pivot.y],[endX,endY]]) {
        oval(ctx,x(jointX),y(jointY),s*.068,s*.068,'#d1a773');
      }
    }
    if(state.phase==='rise'){
      for(let i=1;i<12;i++){
        const t=i*.13;
        oval(ctx,x(p.x+Math.sin(i*p.y)*.07),y(p.y-.45-t),s*(.058-i*.002),s*.047,'rgba(255,230,154,'+(.68-i*.041)+')');
      }
    }
    lantern(ctx,x(p.x),y(p.y),s*.30,-p.angle,rise?1:CloudLantern.glow(state));
  }

  function icon(ctx) {
    const sky = ctx.createLinearGradient(30, 0, 480, 512);
    sky.addColorStop(0, '#789fb9');
    sky.addColorStop(.65, '#b4d9d3');
    sky.addColorStop(1, '#f4dfae');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 512);
    for (const [x,y,s] of [[51,312,.78],[356,119,.89],[433,372,1.09]]) {
      for (let i=0;i<4;i++) oval(ctx,x+i*29*s,y-Math.sin(i)*12*s,36*s,15*s,'#fffce1a4');
    }
    line(ctx,110,345,110,72,'#416678',16);
    line(ctx,110,72,234,72,'#75ad9c',16);
    line(ctx,234,72,286,189,'#426a7c',15);
    oval(ctx,234,72,9,9,'#d1a773');
    oval(ctx,286,189,8,8,'#d1a773');
    lantern(ctx,321,268,71,-.42,.66);
    line(ctx,123,416,393,416,'#577c81',13);
    oval(ctx,276,414,31,31,'#edf7df');
    oval(ctx,269,405,10,10,'#ffffffb0');
  }
  return { draw, icon };
})();
