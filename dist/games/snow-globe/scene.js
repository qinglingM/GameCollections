'use strict';

const GlobeView = (() => {
  const {TAU, RADIUS, CENTER, FLOOR, clamp} = SnowGlobe;
  const palettes = [
    ['#effaff','#bbd9de','#b1cfd3','#d6ebea','#f9f8f0'],
    ['#dce6aa','#78a68b','#73977a','#a3c19a','#f5e7af'],
    ['#f6e1a8','#c69c6e','#9bc4c6','#e0d1a9','#f6e9c3'],
    ['#daac7d','#976c5b','#976553','#c78461','#eabd86']
  ];
  const glassStock = ['#fdfef7','#f4a4b9','#f5cb76','#ef9eae','#d68051'];
  const colorMemo = new Map();
  function tone(color, amount) {
    const key = color + amount;
    if (colorMemo.has(key)) return colorMemo.get(key);
    const rgb = color.slice(1).match(/../g).map(value => parseInt(value,16));
    const tint = rgb.map((v,i) => {
      const toward = amount > 0 ? [255,247,222][i] : [15,43,55][i];
      return Math.round(v + (toward-v) * Math.abs(amount));
    });
    const result = 'rgb(' + tint.join(',') + ')';
    colorMemo.set(key, result);
    return result;
  }

  function projection(width, height, camera, density = 1) {
    const sy = Math.sin(camera.yaw), cy = Math.cos(camera.yaw);
    const sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
    const unit = Math.min(width / 5.63, height / 5.53) * camera.zoom;
    const x0 = width * .5, y0 = height * .505;
    const mid = 1.18;
    function vector(x,y,z) {
      const forward = x*sy+z*cy;
      return [(x*cy-z*sy)*unit,(forward*sp-y*cp)*unit, forward*cp+y*sp];
    }
    function point(x,y,z) {
      const p = vector(x,y-mid,z);
      p[0] += x0;
      p[1] += y0;
      return p;
    }
    function at(x,y,level=0) {
      const across = (x-x0)/unit;
      const forward = ((y-y0)/unit+(level-mid)*cp)/sp;
      return {x: across*cy+forward*sy, z: -across*sy+forward*cy};
    }
    return {point,vector,at,unit,x0,y0,width,height,sy,cy,sp,cp,density};
  }

  function ellipse(x,y,z,rx,ry,rz,p,axis) {
    const vectors = axis || [p.vector(rx,0,0),p.vector(0,ry,0),p.vector(0,0,rz)];
    let xx=0, yy=0, xy=0;
    for (const q of vectors) {
      xx += q[0]*q[0]; yy += q[1]*q[1]; xy += q[0]*q[1];
    }
    const split = Math.hypot(xx-yy,2*xy);
    return {x,y,z,rx:Math.sqrt(Math.max(.003,(xx+yy+split)/2)),
      ry:Math.sqrt(Math.max(.003,(xx+yy-split)/2)),angle:.5*Math.atan2(2*xy,xx-yy)};
  }

  function path(ink, points) {
    ink.beginPath();
    ink.moveTo(points[0][0],points[0][1]);
    for (let i=1;i<points.length;i++) ink.lineTo(points[i][0],points[i][1]);
    ink.closePath();
  }
  function oval(ink, item) {
    ink.beginPath();
    ink.ellipse(item.x,item.y,item.rx,item.ry,item.angle || 0,0,TAU);
  }
  function fillOval(ink,x,y,rx,ry,fill,angle=0) {
    if (rx<=0 || ry<=0) return;
    oval(ink,{x,y,rx,ry,angle});
    ink.fillStyle = fill;
    ink.fill();
  }

  const ring = Array.from({length:64},(_,i)=>[Math.cos(i*TAU/64),Math.sin(i*TAU/64)]);
  function disk(p,y,r,x=0,z=0) {
    const q=p.point(x,y,z);
    return {x:q[0],y:q[1],rx:r*p.unit,ry:r*p.unit*p.sp};
  }
  function hull(points) {
    const ordered=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    function edge(sequence) {
      const side=[];
      for (const pt of sequence) {
        while(side.length>=2 && cross(side.at(-2),side.at(-1),pt)<=0) side.pop();
        side.push(pt);
      }
      side.pop();
      return side;
    }
    return [...edge(ordered),...edge(ordered.reverse())];
  }
  function shell(p) {
    const center = p.point(0,CENTER,0);
    const r = RADIUS*p.unit;
    const rim = Math.sqrt(RADIUS**2-CENTER**2);
    return hull([
      ...ring.filter(([,y])=>CENTER+y*p.cp*RADIUS>=0).map(([x,y])=>[center[0]+x*r,center[1]-y*r]),
      ...ring.map(([x,z])=>p.point(x*rim,0,z*rim))
    ]);
  }

  const shapeCache = new WeakMap();
  function faces(shape) {
    let result=shapeCache.get(shape);
    if (result) return result;
    if (shape.motion?.panel) result=[shape.motion.panel];
    else {
      let front,back;
      if (shape.form==='taper') {
        const points=Array.from({length:shape.sides},(_,i)=>[Math.cos(i*TAU/shape.sides),Math.sin(i*TAU/shape.sides)]);
        front=points.map(([x,z])=>[x*shape.bottom,-shape.h/2,z*shape.bottom]);
        back=points.map(([x,z])=>[x*shape.top,shape.h/2,z*shape.top]);
      } else {
        front=shape.outline.map(([x,y])=>[x,y,shape.depth/2]);
        back=shape.outline.map(([x,y])=>[x,y,-shape.depth/2]);
      }
      result=[front,back,...front.map((pt,i)=>{
        const j=(i+1)%front.length;
        return [pt,front[j],back[j],back[i]];
      })];
    }
    shapeCache.set(shape,result);
    return result;
  }

  function build(queue,p,asset,pose,time,energy) {
    const {x,y,z,scale,id,yaw} = pose;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const bounce = Math.sin(time*13+(id||0)*2)*Math.min(.11,energy*.045);
    const turn = (a,b,d) => p.vector((a*c+d*s)*scale,(b+a*bounce)*scale,(-a*s+d*c)*scale);
    const root=p.point(x,y,z);
    const point=(a,b,d)=>{
      const q=turn(a,b,d);
      return [q[0]+root[0],q[1]+root[1],q[2]+root[2]];
    };
    for (const shape of asset.shapes) {
      const flap = shape.motion==='wingLeft' || shape.motion==='wingRight';
      const skew = flap ? Math.sin(time*8+(id||0))*.56*(shape.motion==='wingLeft'?-1:1) : 0;
      const fire = shape.motion==='flame' ? .9 + Math.sin(time*13+(id||0))*.11 : 1;
      const q = point(shape.x*(1-Math.abs(skew)*.37),shape.y*fire,shape.z);
      if (shape.form==='soft') {
        const tilt = (shape.tilt||0) + skew;
        const a=Math.cos(tilt),b=Math.sin(tilt);
        const axes=[turn(shape.rx*a,shape.rx*b,0),turn(-shape.ry*b,shape.ry*a,0),turn(0,0,shape.rz)];
        queue.push({...ellipse(...q,shape.rx,shape.ry,shape.rz,p,axes),form:'soft',color:shape.color,id});
      } else if (shape.form==='photo') {
        const u=turn(1,0,0), v=turn(0,-1,0);
        queue.push({form:'photo',q,u,v,w:shape.w,h:shape.h,z:q[2],asset,id});
      } else {
        const spin=shape.motion==='mill' ? time*.86 : 0;
        const cs=Math.cos(spin), sn=Math.sin(spin);
        for (const face of faces(shape)) {
          const pts=face.map(([a,b,d])=>point(shape.x+a*cs-b*sn,shape.y+a*sn+b*cs,shape.z+d));
          const depth=pts.reduce((n,pt)=>n+pt[2],0)/pts.length;
          const n1=pts[1].map((v,i)=>v-pts[0][i]), n2=pts[2].map((v,i)=>v-pts[0][i]);
          const normal=[n1[1]*n2[2]-n1[2]*n2[1],n1[2]*n2[0]-n1[0]*n2[2],n1[0]*n2[1]-n1[1]*n2[0]];
          const light=(normal[0]*-.22+normal[1]*-.48+normal[2]*.37*p.unit)/Math.max(.001,Math.hypot(normal[0],normal[1],normal[2]*p.unit));
          const shade=Math.round((Math.abs(light)*.67-.28)*8)/8;
          queue.push({form:'face',pts,z:depth,id,color:tone(shape.color,shade)});
        }
      }
    }
  }

  const imageCache=new Map();
  function photoBitmap(asset) {
    if (!imageCache.has(asset.id)) {
      const image=new Image();
      const prepared={image,cut:null};
      image.onload=()=>{
        if (!asset.transparent) return;
        const board=document.createElement('canvas');
        board.width=image.width+12;board.height=image.height+12;
        const ink=board.getContext('2d');
        const edge=document.createElement('canvas');
        edge.width=image.width;edge.height=image.height;
        const stencil=edge.getContext('2d');
        stencil.drawImage(image,0,0);stencil.globalCompositeOperation='source-in';
        stencil.fillStyle='#d7f3ee';stencil.fillRect(0,0,edge.width,edge.height);
        for (let i=0;i<12;i++) ink.drawImage(edge,6+Math.cos(i*TAU/12)*3,6+Math.sin(i*TAU/12)*3);
        ink.drawImage(image,6,6);
        prepared.cut=board;
      };
      image.src=asset.data;
      imageCache.set(asset.id,prepared);
    }
    return imageCache.get(asset.id);
  }

  function paintShape(ink,item,p) {
    if (item.form==='soft') {
      const {x,y,rx,ry,color}=item;
      oval(ink,item);
      const gradient=ink.createLinearGradient(x-rx*.32,y-rx*.63,x+rx*.34,y+rx*.85);
      gradient.addColorStop(0,tone(color,.28));gradient.addColorStop(.4,color);gradient.addColorStop(1,tone(color,-.35));
      ink.fillStyle=gradient;
      ink.fill();
    } else if (item.form==='face') {
      path(ink,item.pts);
      ink.fillStyle=item.color;
      ink.fill();
      ink.strokeStyle=item.color;ink.lineWidth=.48;ink.stroke();
    } else if (item.form==='photo') {
      const {q,u,v,w,h,asset}=item;
      if (Math.abs(u[0])<p.unit*.013) return;
      const bitmap=photoBitmap(asset);
      ink.save();
      ink.transform(u[0],u[1],v[0],v[1],q[0],q[1]);
      if (asset.transparent) {
        if (bitmap.cut) ink.drawImage(bitmap.cut,-w*.523,-h*.523,w*1.046,h*1.046);
        else if (bitmap.image.complete && bitmap.image.naturalWidth) ink.drawImage(bitmap.image,-w/2,-h/2,w,h);
      } else {
        ink.beginPath();ink.roundRect(-w/2-.019,-h/2-.019,w+.038,h+.038,.06);
        ink.fillStyle='#c9e6df';ink.fill();ink.clip();
        if (bitmap.image.complete && bitmap.image.naturalWidth) ink.drawImage(bitmap.image,-w/2,-h/2,w,h);
        ink.beginPath();ink.roundRect(-w/2,-h/2,w,h,.045);
        ink.strokeStyle='rgba(239,255,249,.82)';ink.lineWidth=.015;ink.stroke();
      }
      ink.restore();
    } else {
      paintParticle(ink,item);
    }
  }

  function paintParticle(ink,{x,y,r,seed,turn,effect}) {
    if (r<.22) return;
    ink.fillStyle=glassStock[effect];
    ink.globalAlpha=.38 + seed*.46;
    if (effect===0) {
      fillOval(ink,x,y,r,r,glassStock[0]);
      return;
    }
    ink.save();ink.translate(x,y);ink.rotate(turn);ink.scale(.33+.67*Math.abs(Math.cos(turn*.81)),1);
    ink.beginPath();
    if (effect===2) {
      const k=r*.55;
      ink.moveTo(0,-r);ink.lineTo(k,0);ink.lineTo(0,r);ink.lineTo(-k,0);
    } else if (effect===3) {
      ink.moveTo(0,r);ink.bezierCurveTo(-r*2,-.32*r,-.65*r,-1.75*r,0,-.48*r);
      ink.bezierCurveTo(.65*r,-1.75*r,2*r,-.32*r,0,r);
    } else if (effect===4) {
      for(let i=0;i<10;i++) {
        const a=i*TAU/10-Math.PI/2, reach=i%2?r*.47:r;
        ink.lineTo(Math.cos(a)*reach,Math.sin(a)*reach);
      }
    } else {
      ink.moveTo(0,-r);ink.quadraticCurveTo(1.19*r,-.38*r,.54*r,.73*r);ink.quadraticCurveTo(-r,1.22*r,-.58*r,0);
      ink.quadraticCurveTo(-.43*r,-.46*r,0,-r);
    }
    ink.closePath();ink.fill();ink.restore();
  }

  function inPoly(points,x,y) {
    let inside=false;
    for (let i=0,j=points.length-1;i<points.length;j=i++) {
      const a=points[i],b=points[j];
      if ((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
    }
    return inside;
  }

  function hit(item,x,y) {
    if (item.form==='face') return inPoly(item.pts,x,y);
    if (item.form==='photo') {
      const {q,u,v,w,h}=item;
      return inPoly([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([a,b])=>[q[0]+a*u[0]+b*v[0],q[1]+a*u[1]+b*v[1]]),x,y);
    }
    const dx=x-item.x,dy=y-item.y,c=Math.cos(item.angle),s=Math.sin(item.angle);
    if (Math.abs(dx)>item.rx+4 || Math.abs(dy)>item.rx+4) return false;
    return Math.hypot((dx*c+dy*s)/(item.rx+2),(dy*c-dx*s)/(item.ry+2))<=1;
  }

  const grains = Array.from({length:100},(_,i)=>{
    const a=i*2.399963, r=Math.sqrt((i+.5)/100)*1.80;
    return [Math.sin(a)*r,Math.cos(a)*r,((i*53)%27)/27, a];
  });
  function ground(ink,p,index,opacity) {
    const previous=ink.globalAlpha;
    ink.globalAlpha=opacity;
    const [highlight,base,edge,accent,pale]=palettes[index];
    const d=disk(p,0,FLOOR), u=p.unit;
    const gradient=ink.createLinearGradient(0,d.y-d.ry,0,d.y+d.ry);
    gradient.addColorStop(0,edge);gradient.addColorStop(.67,highlight);gradient.addColorStop(1,base);
    oval(ink,d);ink.fillStyle=gradient;ink.fill();
    ink.save();ink.clip();
    if (index===2) {
      const shore=ink.createLinearGradient(d.x,d.y,d.x+u*1.8,d.y+u*.2);
      shore.addColorStop(0,'#b6e5db');shore.addColorStop(1,'#72b9c1');
      ink.beginPath();
      const line=Array.from({length:20},(_,i)=>p.point(1.05+Math.sin(i*.54)*.14,0,-2+i*4/19));
      path(ink,[...line,p.point(2.4,0,2),p.point(2.4,0,-2)]);
      ink.fillStyle=shore;ink.fill();
      ink.beginPath();ink.moveTo(line[0][0],line[0][1]);
      for(const q of line.slice(1)) ink.lineTo(q[0],q[1]);
      ink.strokeStyle='rgba(255,248,220,.85)';ink.lineWidth=u*.042;ink.stroke();
    }
    for (const [x,z,n,a] of grains) {
      const q=p.point(x,.006,z);
      if (index===2 && x>1) continue;
      const r=(index===0?.015:.021)+n*(index===0?.028:.032);
      if (index===3) {
        ink.save();ink.translate(q[0],q[1]);ink.rotate(a);
        fillOval(ink,0,0,r*u,(r*.46)*u,n>.5?'#bb6b52':pale);
        ink.restore();
      } else {
        fillOval(ink,q[0],q[1],r*u,(.36+p.sp*.45)*r*u,n>.43?pale:accent,a*.015);
      }
    }
    ink.restore();
    ink.globalAlpha=previous;
  }

  function pedestal(ink,p) {
    const u=p.unit;
    const foot=disk(p,-.5,1.99);
    fillOval(ink,foot.x+u*.15,foot.y+u*.11,foot.rx*1.26,Math.max(foot.ry*1.33,u*.35),
      shadow(ink,foot.x+u*.13,foot.y+u*.1,foot.rx*1.27,'rgba(35,77,72,.31)',foot.ry/foot.rx));
    function band(low,high,r1,r2,colors) {
      const a=disk(p,low,r1),b=disk(p,high,r2);
      const fill=ink.createLinearGradient(a.x-a.rx,a.y,a.x+a.rx,a.y);
      colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
      ink.beginPath();ink.moveTo(b.x-b.rx,b.y);
      ink.ellipse(b.x,b.y,b.rx,b.ry,0,Math.PI,0,false);
      ink.lineTo(a.x+a.rx,a.y);ink.ellipse(a.x,a.y,a.rx,a.ry,0,0,Math.PI,false);ink.closePath();
      ink.fillStyle=fill;ink.fill();
      return b;
    }
    band(-.56,-.474,1.98,2.03,['#253d3b','#3f695d','#304f4a','#223c3b']);
    band(-.477,-.402,2.03,2.035,['#827050','#e4bb76','#a68048','#695c49']);
    band(-.406,-.136,2.036,1.934,['#304d46','#5b8274','#3d655a','#253f3d']);
    const ridge=band(-.141,-.036,1.976,1.946,['#806744','#ebc988','#ae8852','#69513b']);
    const top=band(-.041,.003,1.95,1.912,['#4b6d61','#96a99a','#456e64']);
    oval(ink,top);ink.fillStyle='#a3bbb1';ink.fill();
    oval(ink,ridge);ink.strokeStyle='rgba(245,219,163,.51)';ink.lineWidth=Math.max(1,u*.012);
    ink.beginPath();ink.ellipse(ridge.x,ridge.y,ridge.rx,ridge.ry,0,.10,Math.PI-.10);ink.stroke();
    const plaque=disk(p,-.276,1.976);
    const mx=plaque.x,my=plaque.y+plaque.ry;
    const w=u*.63,h=u*.192;
    ink.beginPath();ink.roundRect(mx-w/2,my-h/2,w,h,h*.29);
    ink.fillStyle='#d7ac6a';ink.fill();ink.strokeStyle='#896e50';ink.lineWidth=u*.009;ink.stroke();
    ink.beginPath();ink.ellipse(mx,my,w*.29,h*.29,-.03,0,TAU);
    ink.strokeStyle='#815f45';ink.lineWidth=u*.011;ink.stroke();
    ink.beginPath();ink.ellipse(mx,my,w*.235,h*.24,-.25,0,TAU);ink.stroke();
    for (const x of [-.109,.109]) fillOval(ink,mx+x*w*4,my,w*.024,h*.077,'#886446');
    fillOval(ink,mx,my,h*.125,h*.125,'#675746');
  }

  function shadow(ink,x,y,r,inner,aspect) {
    // The caller draws an ellipse. The gradient is laterally broad to mimic reflected desk light.
    const fade=ink.createRadialGradient(x,y,Math.max(.02,r*.05),x,y,Math.max(.03,r*.34+aspect*r*.36));
    fade.addColorStop(0,inner);fade.addColorStop(1,'rgba(39,77,69,0)');
    return fade;
  }

  function studio(ink,p) {
    const {width:w,height:h,unit:u} = p;
    const color=ink.createLinearGradient(0,0,w,h);
    color.addColorStop(0,'#e3eddf');color.addColorStop(.47,'#c8dcce');color.addColorStop(1,'#aac8bb');
    ink.fillStyle=color;ink.fillRect(0,0,w,h);
    const light=ink.createRadialGradient(w*.39,h*.22,0,w*.42,h*.25,Math.max(w*.69,h*.77));
    light.addColorStop(0,'rgba(254,246,218,.67)');light.addColorStop(1,'rgba(239,241,218,0)');
    ink.fillStyle=light;ink.fillRect(0,0,w,h);
    const seam=h*.69;
    const desk=ink.createLinearGradient(0,seam,0,h);
    desk.addColorStop(0,'#bbd3c8');desk.addColorStop(1,'#8fb4a8');
    ink.fillStyle=desk;ink.fillRect(0,seam,w,h-seam);
    ink.fillStyle='rgba(248,252,228,.29)';ink.fillRect(0,seam,w,1);
    ink.save();
    ink.beginPath();ink.rect(0,0,w,h);ink.clip();
    const width=Math.min(w*.36,u*1.9);
    const wx=w*.23, wy=h*.17, bottom=seam-h*.055;
    ink.beginPath();ink.moveTo(wx-width/2,bottom);ink.lineTo(wx-width/2,wy+width*.24);
    ink.quadraticCurveTo(wx-width/2,wy-width*.29,wx,wy-width*.29);
    ink.quadraticCurveTo(wx+width/2,wy-width*.29,wx+width/2,wy+width*.24);
    ink.lineTo(wx+width/2,bottom);
    ink.strokeStyle='rgba(255,255,235,.27)';ink.lineWidth=1;ink.stroke();
    ink.beginPath();ink.moveTo(wx,bottom);ink.lineTo(wx,wy-width*.29);
    ink.moveTo(wx-width/2,h*.37);ink.lineTo(wx+width/2,h*.37);ink.stroke();
    for (const [ax,ay,r] of [[.18,.30,.019],[.76,.24,.035],[.80,.40,.016],[.12,.58,.028],[.89,.57,.019],[.26,.18,.013]]) {
      const x=ax*w,y=ay*h;
      ink.beginPath();ink.moveTo(x-u*r*1.5,y);ink.lineTo(x-u*r*.20,y-u*r*.2);ink.lineTo(x,y-u*r*1.65);
      ink.lineTo(x+u*r*.20,y-u*r*.2);ink.lineTo(x+u*r*1.5,y);ink.lineTo(x+u*r*.20,y+u*r*.2);
      ink.lineTo(x,y+u*r*1.65);ink.lineTo(x-u*r*.20,y+u*r*.2);ink.closePath();
      ink.fillStyle='rgba(254,254,238,.71)';ink.fill();
    }
    ink.restore();
  }

  function glass(ink,p,outline,front) {
    const c=p.point(0,CENTER,0),r=RADIUS*p.unit;
    if (!front) {
      path(ink,outline);
      const fill=ink.createRadialGradient(c[0]-r*.27,c[1]-r*.43,r*.08,c[0]+r*.08,c[1]+r*.13,r*1.1);
      fill.addColorStop(0,'rgba(242,254,250,.81)');fill.addColorStop(.55,'rgba(201,235,233,.55)');
      fill.addColorStop(.86,'rgba(157,206,208,.55)');fill.addColorStop(1,'rgba(93,149,154,.53)');
      ink.fillStyle=fill;ink.fill();
      ink.strokeStyle='rgba(53,124,126,.33)';ink.lineWidth=r*.013;ink.stroke();
      return;
    }
    ink.save();path(ink,outline);ink.clip();
    const glow=ink.createRadialGradient(c[0]-r*.06,c[1]-r*.08,r*.51,c[0],c[1],r*1.015);
    glow.addColorStop(0,'rgba(241,255,251,0)');glow.addColorStop(.65,'rgba(236,255,250,.035)');
    glow.addColorStop(.91,'rgba(247,255,251,.21)');glow.addColorStop(1,'rgba(248,255,251,.60)');
    ink.fillStyle=glow;ink.fillRect(c[0]-r,c[1]-r,2*r,2*r);
    ink.lineCap='round';
    const shine=ink.createLinearGradient(c[0]-r*.74,c[1]-r*.31,c[0]-r*.45,c[1]-r*.94);
    shine.addColorStop(0,'rgba(251,255,250,.28)');shine.addColorStop(.62,'rgba(250,255,250,.81)');shine.addColorStop(1,'rgba(253,255,245,.11)');
    ink.beginPath();ink.ellipse(c[0],c[1],r*.86,r*.90,0,3.39,4.18);
    ink.strokeStyle=shine;ink.lineWidth=r*.054;ink.stroke();
    ink.beginPath();ink.ellipse(c[0]-.014*r,c[1]-.023*r,r*.91,r*.93,0,3.77,4.60);
    ink.strokeStyle='rgba(255,255,245,.58)';ink.lineWidth=r*.014;ink.stroke();
    ink.beginPath();ink.ellipse(c[0],c[1],r*.935,r*.938,0,5.51,6.13);
    ink.strokeStyle='rgba(252,255,253,.37)';ink.lineWidth=r*.021;ink.stroke();
    ink.restore();
    path(ink,outline);
    ink.strokeStyle='rgba(246,255,249,.78)';ink.lineWidth=r*.012;ink.stroke();
  }

  function make(canvas,assets) {
    const ink=canvas.getContext('2d',{alpha:false});
    let p, bounds, shapes=[], offset={x:0,y:0,roll:0}, frames, width=0,height=0;
    function plane(x,y) {
      const dx=x-offset.x-p.x0,dy=y-offset.y-p.y0;
      const c=Math.cos(offset.roll),s=Math.sin(offset.roll);
      return [p.x0+dx*c+dy*s,p.y0-dx*s+dy*c];
    }
    function render(ctx,env,project,options) {
      const {scene,water,time,visual,ghost}=env;
      studio(ctx,project);
      ctx.save();ctx.translate(offset.x+project.x0,offset.y+project.y0);ctx.rotate(offset.roll);ctx.translate(-project.x0,-project.y0);
      const outline=shell(project);
      pedestal(ctx,project);
      glass(ctx,project,outline,false);
      ctx.save();path(ctx,outline);ctx.clip();
      if (env.terrainMix<1) ground(ctx,project,env.priorGround,1);
      ground(ctx,project,scene.ground,env.terrainMix);
      const queue=[];
      for (const item of scene.pieces) {
        const asset=assets[item.kind];
        const preview=visual.get(item.id);
        const original=preview?.placement ? {...item,...preview.placement} : item;
        const baseline=SnowGlobe.height(scene,original,assets);
        const bob=asset.flying && !original.support ? Math.sin(time*2+item.id*2)*.052 : 0;
        const y=baseline+bob+(options?.clean ? 0 : preview?.bounce || 0);
        if (!original.off) {
          const contact=disk(project,.009,asset.size[0]*item.scale*.48,original.x,original.z);
          ctx.globalAlpha=baseline>.14?.35:.75;
          fillOval(ctx,contact.x,contact.y,contact.rx,contact.ry,'rgba(45,82,83,.17)');
          ctx.globalAlpha=1;
        }
        if (original.off) continue;
        build(queue,project,asset,{...original,y},time,water.energy);
      }
      if (ghost && !ghost.off && !options?.clean) {
        const asset=assets[ghost.kind], y=SnowGlobe.height(scene,ghost,assets);
        build(queue,project,asset,{...ghost,y},time,0);
      }
      const fill=scene.effect;
      for(const pt of water.particles) {
        const [x,y,z]=project.point(pt.x,pt.y,pt.z);
        const r=(.008+pt.seed*.015)*project.unit*(fill===0?1:1.48);
        queue.push({form:'particle',x,y,z,r,turn:pt.turn,seed:pt.seed,effect:fill});
      }
      queue.sort((a,b)=>a.z-b.z);
      for(const shape of queue) {
        ctx.globalAlpha=shape.id===-1?.67:1;
        paintShape(ctx,shape,project);
      }
      ctx.globalAlpha=1;ctx.restore();
      glass(ctx,project,outline,true);
      if (!options?.clean) for (const [pieceId,spec] of visual) {
        if (!spec.placement?.off) continue;
        const item=scene.pieces.find(q=>q.id===pieceId);
        const asset=item && assets[item.kind];
        if (asset) {
          const ghostShapes=[];
          build(ghostShapes,project,asset,{...item,...spec.placement,y:Math.max(item.lift,.12),id:-1},time,0);
          ctx.globalAlpha=.39;
          ghostShapes.sort((a,b)=>a.z-b.z).forEach(part=>paintShape(ctx,part,project));
          ctx.globalAlpha=1;
        }
      }
      ctx.restore();
      return { outline, queue };
    }

    function draw(env,camera,shake) {
      width=canvas.clientWidth; height=canvas.clientHeight;
      if (!width || !height) return;
      const d=Math.min(devicePixelRatio || 1,1.75);
      const w=Math.round(width*d), h=Math.round(height*d);
      if (canvas.width!==w || canvas.height!==h) {
        canvas.width=w;canvas.height=h;
      }
      p=projection(width,height,camera,d);
      offset={x:shake.x*p.unit,y:shake.y*p.unit,roll:shake.roll};
      ink.setTransform(w/width,0,0,h/height,0,0);
      const frame=render(ink,env,p);
      bounds=frame.outline;
      shapes=frame.queue.filter(item=>item.id>0);
      frames=env;
    }

    function pick(x,y,excluded) {
      if (!p) return null;
      const q=plane(x,y);
      if(!inPoly(bounds,...q)) return null;
      for(let i=shapes.length-1;i>=0;i--) {
        const item=shapes[i];
        if(item.id!==excluded && hit(item,...q)) return item.id;
      }
      return null;
    }

    function within(x,y,pedestalToo=false) {
      if (!p) return false;
      const q=plane(x,y);
      if (inPoly(bounds,...q)) return true;
      if (!pedestalToo) return false;
      const base=disk(p,-.3,1.99);
      const dx=(q[0]-base.x)/base.rx, dy=(q[1]-base.y)/(base.ry+p.unit*.21);
      return dx*dx+dy*dy<=1;
    }

    function screen(x,y,z) {
      const q=p.point(x,y,z);
      const c=Math.cos(offset.roll),s=Math.sin(offset.roll), dx=q[0]-p.x0,dy=q[1]-p.y0;
      return [p.x0+offset.x+dx*c-dy*s,p.y0+offset.y+dx*s+dy*c,q[2]];
    }

    function selection(piece,asset,env) {
      if (!p || !piece) return null;
      const y=SnowGlobe.height(env.scene,piece,assets);
      const r=asset.size[0]*piece.scale*.58;
      const center=screen(piece.x,y+.026,piece.z);
      return {x:center[0],y:center[1],rx:Math.max(13,r*p.unit),ry:Math.max(7,r*p.unit*p.sp),
        roll:offset.roll,above:screen(piece.x,y+asset.size[1]*piece.scale,piece.z),unit:p.unit};
    }

    function capture(title) {
      if (!p || !frames) return Promise.resolve(null);
      const board=document.createElement('canvas');board.width=board.height=1080;
      const ctx=board.getContext('2d',{alpha:false});
      const size=Math.min(p.unit*5.56,Math.max(width,height));
      if (!size) return Promise.resolve(null);
      const ratio=1080/size;
      const center=p.point(0,1.38,0);
      ctx.setTransform(ratio,0,0,ratio,540-center[0]*ratio,540-center[1]*ratio);
      render(ctx,frames,p,{clean:true});
      // A zoomed-out or very wide stage can leave the crop taller than the current viewport.
      // Repaint the studio into a square before lettering if any crop edge exceeded the viewport.
      if (size>Math.min(width,height) || center[1]-size/2<0 || center[0]-size/2<0 || center[0]+size/2>width || center[1]+size/2>height) {
        const square=projection(size,size,{yaw:Math.atan2(p.sy,p.cy),pitch:Math.asin(p.sp),zoom:p.unit/(size/5.63)});
        ctx.setTransform(ratio,0,0,ratio,0,0);
        render(ctx,frames,square,{clean:true});
      }
      ctx.resetTransform();
      ctx.fillStyle='rgba(29,56,53,.88)';
      ctx.font='600 32px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign='right';ctx.textBaseline='bottom';
      ctx.fillText(title,1043,1037);
      return new Promise(resolve=>board.toBlob(resolve,'image/png'));
    }

    return {draw,pick,within,selection,capture,
      groundAt:(x,y,level=0)=>p.at(...plane(x,y),level),
      screen, get unit(){return p?.unit || 1;}, get ready(){return Boolean(p);},
      forgetPhoto:id=>imageCache.delete(id)
    };
  }

  function thumbnail(canvas,asset) {
    const ink=canvas.getContext('2d');
    const w=canvas.width,h=canvas.height,unit=Math.min(w/(asset.size[0]+.32),h/(asset.size[1]+.28));
    const camera={yaw:.27,pitch:.25,zoom:unit/(h/5.53)};
    const p=projection(w,h,camera);
    ink.clearRect(0,0,w,h);
    ink.save();ink.translate(0,-(p.point(0,asset.size[1]/2,0)[1]-h*.48));
    const foot=disk(p,0,asset.size[0]*.44);
    fillOval(ink,foot.x,foot.y,foot.rx,Math.max(2,foot.ry),'rgba(50,76,63,.14)');
    const items=[];
    build(items,p,asset,{x:0,y:0,z:0,yaw:.10,scale:1},.44,0);
    items.sort((a,b)=>a.z-b.z).forEach(item=>paintShape(ink,item,p));
    ink.restore();
  }

  return {make,thumbnail};
})();
