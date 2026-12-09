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
    const s=Math.min(w/5.7,h/4.25);
    const p=state.lantern;
    const rise=state.phase==='rise'||state.phase==='result';
    const focusX=rise?p.x*.9:-.27+p.x*.10;
    const focusY=rise?p.y+.47:1.73;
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
    if (!rise) {
      ctx.fillStyle='#81b794';
      ctx.fillRect(0,y(-.02),w,h);
      oval(ctx,x(-.62),y(.02),s*1.35,s*.14,'#496f77');
      line(ctx,x(-1.45),y(-.05),x(-1.45),y(3.18),'#416678',s*.13);
      line(ctx,x(-1.45),y(3.18),x(0),y(3.18),'#75ad9c',s*.14);
      const joints=[CloudLantern.anchor,...state.joints];
      for(let i=1;i<joints.length;i++){
        const a=joints[i-1], b=joints[i];
        line(ctx,x(a.x),y(a.y),x(b.x),y(b.y),i===2?'#7bbba5':'#426a7c',s*.068);
        oval(ctx,x(a.x),y(a.y),s*.068,s*.068,'#d1a773');
      }
      const a=joints.at(-2),b=joints.at(-1);
      lantern(ctx,x(p.x),y(p.y-.32),s*.26,Math.atan2(a.x-b.x,a.y-b.y)*-.72,state.charge);
    } else {
      for(const band of state.lift){
        if(Math.abs(band.y-state.height)>9)continue;
        const dy=(state.startY||0)+band.y;
        ctx.strokeStyle=band.caught?'#ffe493b9':'#edffbbb9';
        ctx.lineWidth=Math.max(1.5,s*.026);
        for(let n=0;n<4;n++){
          ctx.beginPath();
          ctx.ellipse(x(band.x),y(dy+(n-1.5)*.24),s*(band.width-n*.08),s*.075,0,0,Math.PI*2);
          ctx.stroke();
        }
      }
      if(state.phase==='rise'){
        for(let i=1;i<12;i++){
          const t=i*.13;
          oval(ctx,x(p.x-(p.vx||0)*t*.27+Math.sin(i*p.y)*.07),y(p.y-.45-t),s*(.058-i*.002),s*.047,'rgba(255,230,154,'+(.68-i*.041)+')');
        }
      }
      lantern(ctx,x(p.x),y(p.y),s*.31,p.angle||0,1);
    }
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
    const links = [[117,42],[150,101],[223,114],[255,183]];
    for (let i=1;i<links.length;i++) {
      const [x,y]=links[i-1], [u,v]=links[i];
      line(ctx,x,y,u,v,i===2?'#5b9b8e':'#365f72',15);
      oval(ctx,x,y,9,9,'#d4aa6b');
    }
    lantern(ctx,278,279,85,-.22,.66);
    for(let i=0;i<9;i++) {
      const x=230-8*i+Math.sin(i)*10, y=374+i*11;
      oval(ctx,x,y,Math.max(2,6-i*.45),Math.max(2,5-i*.35),'#fff2b0b0');
    }
  }
  return { draw, icon };
})();
