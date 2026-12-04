'use strict';
const $=id=>document.getElementById(id),stage=$('stage'),ctx=stage.getContext('2d');
const buffer=document.createElement('canvas'),surface=buffer.getContext('2d');
const copy={
 en:['Piglet Spa','Game library','Sound','Hold and sweep to rinse','Right-drag or drag with two fingers to turn · Scroll or pinch to zoom','Thank you!','Wash again','Original game · Kei Furukawa ↗'],
 zh:['猪猪洗澡','返回游戏库','声音','按住并移动，冲掉小猪身上的泥','右键拖动或双指滑动转身 · 滚轮或双指捏合缩放','谢谢你！','再洗一只','原作对照 · Kei Furukawa ↗'],
 ja:['こぶたスパ','ゲーム一覧','音','押しながら動かして洗う','右ドラッグ・二本指で回転、ホイール・ピンチでズーム','ありがとう！','もう一度','原作 · ふるかわけい ↗'],
 ko:['아기 돼지 목욕','게임 모음','소리','누른 채 움직여 씻기세요','오른쪽 드래그 또는 두 손가락으로 회전 · 휠이나 핀치로 확대','고마워요!','다시 씻기','원작 · Kei Furukawa ↗'],
 th:['สปาลูกหมู','คลังเกม','เสียง','กดค้างแล้วเลื่อนเพื่อล้างโคลน','ลากด้วยปุ่มขวาหรือสองนิ้วเพื่อหมุน · เลื่อนหรือจีบนิ้วเพื่อซูม','ขอบคุณนะ!','ล้างอีกครั้ง','ต้นฉบับ · Kei Furukawa ↗']
};
let g,model,image,pixelRatio=1,W=0,H=0,scale=0,yaw=-.51,pitch=.16,zoom=1,dirty=true,repaint=true,done=false,playing=false,aim=null,last=0,startTime=0,checkTime=0;
let hitKind=0,reaction=0,lastSqueak=-5,ripple=null,finishTime=0,muted=Orbit.read('sound',true)===false;
let actx,noiseGain,sourceNoise;const fingers=new Map();let prev=null,gesture=false;
function words(){return copy[Orbit.lang]||copy.en;}
function labels(){const c=words();document.title=c[0]+' · Little Orbit';document.querySelector('h1').textContent=c[0];$('back').textContent=c[1];$('sound').textContent=c[2]+(muted?' −':' +');$('sound').setAttribute('aria-pressed',String(!muted));$('guide').textContent=c[playing?4:3];document.querySelector('h2').textContent=c[5];$('again').textContent=c[6];$('source').textContent=c[7].replace(' ↗','');const ext={en:'Open in new tab',zh:'在新标签页打开',ja:'別タブで開く',ko:'새 탭에서 열기',th:'เปิดในแท็บใหม่'};$('external').textContent=ext[Orbit.lang]||ext.en;stage.ariaLabel=c[0]+' · '+c[3];}
function soundInit(){
 if(muted)return;
 try{if(!actx){actx=new (window.AudioContext||window.webkitAudioContext)();const b=actx.createBuffer(1,actx.sampleRate,actx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 sourceNoise=actx.createBufferSource();sourceNoise.buffer=b;sourceNoise.loop=true;const filter=actx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=2350;filter.Q.value=.47;noiseGain=actx.createGain();noiseGain.gain.value=0;sourceNoise.connect(filter).connect(noiseGain).connect(actx.destination);sourceNoise.start();}
 if(actx.state==='suspended')actx.resume().catch(()=>{});}catch{}
}
function hiss(on){if(noiseGain)noiseGain.gain.setTargetAtTime(on&&!muted?.12:0,actx.currentTime,.045);}
function squeak(face){if(!actx||muted)return;const t=actx.currentTime,o=actx.createOscillator(),f=actx.createBiquadFilter(),v=actx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(face?292:158,t);o.frequency.exponentialRampToValueAtTime(face?157:84,t+.16);f.type='bandpass';f.frequency.value=face?1180:680;f.Q.value=2.8;v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.055,t+.028);v.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(f).connect(v).connect(actx.destination);o.start(t);o.stop(t+.2);}
function reset(){g=PigWash.game();yaw=-.51;pitch=.16;zoom=1;done=playing=false;dirty=repaint=true;aim=prev=null;gesture=false;reaction=startTime=checkTime=0;fingers.clear();hiss(false);$('result').hidden=true;$('guide').hidden=$('controls').hidden=false;labels();}
function dimensions(){
 W=stage.clientWidth;H=stage.clientHeight;pixelRatio=Math.min(devicePixelRatio||1,1.7);
 stage.width=Math.round(W*pixelRatio);stage.height=Math.round(H*pixelRatio);
 // Rasterize the animal only. The water and tiled room use full display resolution.
 const factor=Math.min(1.35,700/Math.max(1,Math.min(W*.92,H*.98)));
 scale=Math.min(W*.226,H*.258,164)*zoom;
 buffer.width=Math.max(2,Math.ceil(scale*3.88*factor));buffer.height=Math.max(2,Math.ceil(scale*3.86*factor));dirty=true;
}
function renderModel(){model=PigWash.raster(g,buffer.width,buffer.height,yaw,pitch,buffer.width/3.88);image=surface.createImageData(buffer.width,buffer.height);dirty=false;repaint=true;}
function center(){return [W*.5,H*(H<490?.515:.525)];}
function toMap(x,y){const [cx,cy]=center();return [(x-cx)/scale*(buffer.width/3.88)+buffer.width/2,(y-cy)/scale*(buffer.width/3.88)+buffer.height/2];}
function clipView(){pitch%=Math.PI*2;dirty=true;}
function track(){if(playing)return;playing=true;startTime=performance.now();Orbit.write('recent',['pig-wash',...Orbit.list('recent').filter(k=>k!=='pig-wash')].slice(0,24));}
function sprayAt(p){aim={x:p.x,y:p.y-(p.touch?Math.min(H*.038,26):0)};hiss(true);track();}
function coords(e){const box=stage.getBoundingClientRect();return {x:e.clientX-box.left,y:e.clientY-box.top,touch:e.pointerType==='touch',button:e.button};}
function geometry(){const pts=[...fingers.values()];if(pts.length>=2){const [a,b]=pts;return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};}return {...pts[0],d:0};}
stage.onpointerdown=e=>{if(done||(e.button!==0&&e.button!==2))return;e.preventDefault();stage.focus({preventScroll:true});stage.setPointerCapture(e.pointerId);const p=coords(e);fingers.set(e.pointerId,p);soundInit();gesture=gesture||fingers.size>1||e.button===2;prev=geometry();if(gesture){aim=null;hiss(false);}else sprayAt(p);};
stage.onpointermove=e=>{if(!fingers.has(e.pointerId)||done)return;const p=coords(e);fingers.set(e.pointerId,p);if(!gesture){sprayAt(p);return;}const cur=geometry();yaw-=(cur.x-prev.x)*.012;pitch+=(cur.y-prev.y)*.012;if(cur.d>0&&prev.d>1){zoom=Math.max(.68,Math.min(1.75,zoom*cur.d/prev.d));dimensions();}clipView();prev=cur;};
function lift(e){if(!fingers.delete(e.pointerId))return;aim=null;hiss(false);if(!fingers.size){gesture=false;prev=null;}else prev=geometry();}
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=lift;
stage.oncontextmenu=e=>e.preventDefault();stage.addEventListener('wheel',e=>{if(done)return;e.preventDefault();zoom=Math.max(.68,Math.min(1.75,zoom*Math.exp(-e.deltaY*.0016)));dimensions();},{passive:false});
function turn(dx,dy){if(!done){yaw+=dx;pitch+=dy;clipView();}}
$('turnL').onclick=()=>turn(-.4,0);$('turnR').onclick=()=>turn(.4,0);
stage.onkeydown=e=>{if(done)return;const rot={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]};if(rot[e.key]){e.preventDefault();turn(...rot[e.key]);}if(e.code==='Space'){e.preventDefault();soundInit();const [x,y]=center();sprayAt({x,y});}};
stage.onkeyup=e=>{if(e.code==='Space'){aim=null;hiss(false);}};
function cancel(){aim=null;fingers.clear();prev=null;gesture=false;hiss(false);}
window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
$('sound').onclick=()=>{muted=!muted;Orbit.write('sound',!muted);if(!muted)soundInit();hiss(!!aim);labels();};
$('again').onclick=()=>{reset();dimensions();stage.focus({preventScroll:true});};
function finish(){done=true;finishTime=performance.now();cancel();zoom=1;dimensions();$('controls').hidden=$('guide').hidden=true;$('result').hidden=false;$('again').focus({preventScroll:true});squeak(true);if(!muted&&window.speechSynthesis){try{const voice=new SpeechSynthesisUtterance(words()[5]);voice.lang=Orbit.lang;voice.pitch=1.5;voice.rate=1.05;speechSynthesis.speak(voice);}catch{}}}
function hose(t){
 const x=W*.865,y=H*.835,target=aim||{x:W*.59,y:H*.56},angle=Math.atan2(target.y-y,target.x-x),s=Math.min(W/620,H/470,1.2);
 const tipX=x+Math.cos(angle)*63*s,tipY=y+Math.sin(angle)*63*s;
 if(aim){ctx.lineCap='round';for(let i=0;i<9;i++){const spread=(i-4)*1.4*s,wave=Math.sin(t*21+i*2.7)*1.6;ctx.strokeStyle=i%2?'#eaffffaf':'#a1dce7cb';ctx.lineWidth=(1.2+(i%3)*.65)*s;ctx.beginPath();ctx.moveTo(tipX,tipY);ctx.quadraticCurveTo((tipX+aim.x)/2,(tipY+aim.y)/2+8*s+wave,aim.x+spread*Math.sin(angle),aim.y-spread*Math.cos(angle));ctx.stroke();}
 for(let i=0;i<13;i++){const r=((t*1.6+i*.233)%1);ctx.fillStyle='rgba(245,255,255,'+(1-r)+')';ctx.beginPath();ctx.arc(aim.x+Math.sin(i*2.4)*r*35*s,aim.y+Math.cos(i*2.4)*r*22*s+r*r*12,1.9*s,0,Math.PI*2);ctx.fill();}}
 ctx.lineCap='round';ctx.lineWidth=24*s;ctx.strokeStyle='#377a70';ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+W*.035,y+H*.19,W*.96,H*.87,W*1.08,H*1.08);ctx.stroke();
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);
 const grad=ctx.createLinearGradient(0,-16,0,16);grad.addColorStop(0,'#30726d');grad.addColorStop(.36,'#75b6a5');grad.addColorStop(.57,'#4c968b');grad.addColorStop(1,'#265d5f');ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(-19,-17,70,34,10);ctx.fill();
 ctx.fillStyle='#e4a878';ctx.fillRect(28,-16,10,32);ctx.fillStyle='#31585a';ctx.beginPath();ctx.roundRect(43,-20,20,40,6);ctx.fill();ctx.fillStyle='#a8c6bc';for(let k=46;k<61;k+=4)ctx.fillRect(k,-15,1.3,30);ctx.restore();
}
function frame(ms){const dt=Math.min(.09,(ms-last)/1000||0);last=ms;if(!W||document.hidden){requestAnimationFrame(frame);return;}
 if(done&&ms-finishTime<1600){const k=1-Math.exp(-dt*7);yaw+=Math.atan2(Math.sin(-Math.PI/2-yaw),Math.cos(-Math.PI/2-yaw))*k;pitch+=Math.atan2(Math.sin(.12-pitch),Math.cos(.12-pitch))*k;dirty=true;}
 if(dirty)renderModel();
 if(aim&&!done){const hit=model.hit(...toMap(aim.x,aim.y));if(hit){if(g.spray(hit.point,model.eye,dt))repaint=true;reaction=Math.min(1,reaction+dt*3);hitKind=hit.point[0]<-.65?1:0;ripple=toMap(aim.x,aim.y);if(ms/1000-lastSqueak>1.65){squeak(hitKind);lastSqueak=ms/1000;}}}
 if(!aim)reaction*=Math.exp(-dt*8);
 if(playing&&!done&&ms-checkTime>240){checkTime=ms;if(g.status().done)finish();if(ms-startTime>4000)$('guide').textContent=words()[4];if(ms-startTime>12000)$('guide').hidden=true;}
 if(dirty)renderModel();if(repaint){model.paint(image.data);surface.putImageData(image,0,0);repaint=false;}
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ctx.clearRect(0,0,W,H);const [cx,cy]=center(),size=scale*3.88;
 ctx.save();ctx.translate(cx,cy+scale*(.94*Math.cos(pitch)+.12));ctx.scale(scale*1.45,scale*.19);const shade=ctx.createRadialGradient(0,0,0,0,0,1);shade.addColorStop(0,'#37594c56');shade.addColorStop(1,'#37594c00');ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
 ctx.save();ctx.translate(cx,cy+reaction*Math.sin(ms*.017)*1.7);ctx.rotate(reaction*(hitKind?.025:.009)*Math.sin(ms*.013));if(ripple&&reaction>.03&&!done){
  const unit=size/buffer.width;const step=6,soft=hitKind?.015:.040;
  for(let y=0;y<buffer.height;y+=step){const dy=(y-ripple[1])/buffer.height,band=Math.exp(-dy*dy*180);const w=buffer.width*unit,shift=soft*reaction*scale*band*(.7+.3*Math.sin(ms*.016));const h=Math.min(step,buffer.height-y);
    ctx.drawImage(buffer,0,y,buffer.width,h,-size/2+shift,-scale*1.93+y*unit,w-shift*1.6,h*unit+.28);}
 }else{if(done&&ms-finishTime<1300)ctx.scale(1,1-.038*Math.sin((ms-finishTime)*.009));ctx.drawImage(buffer,-size/2,-scale*1.93,size,scale*3.86);}ctx.restore();
 if(!done)hose(ms/1000);else{for(let i=0;i<7;i++){const a=i*.898+ms*.00018,rx=cx+Math.cos(a)*scale*1.05,ry=cy+Math.sin(a)*scale*.83;ctx.fillStyle='#fff7cc';ctx.beginPath();ctx.moveTo(rx-4,ry);ctx.lineTo(rx,ry-7);ctx.lineTo(rx+4,ry);ctx.lineTo(rx,ry+7);ctx.fill();}}
 requestAnimationFrame(frame);}
const compare=$('comparison'),frameEl=$('originalFrame');
$('source').addEventListener('click',e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();openOriginal();
});
let hasWebGL;
function openOriginal(){
 cancel();compare.showModal();
 if(hasWebGL===undefined){const probe=document.createElement('canvas');const gl=probe.getContext('webgl2')||probe.getContext('webgl');hasWebGL=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();}
 frameEl.hidden=!hasWebGL;$('glNotice').hidden=hasWebGL;
 if(hasWebGL){frameEl.src=$('source').href;return;}
 const messages={en:'The original needs WebGL. Open it in a browser with hardware graphics enabled, or close this window to play Piglet Spa.',zh:'原版需要 WebGL。可在支持硬件图形加速的浏览器打开原作，或关闭窗口继续玩薄荷浴室版。',ja:'原作には WebGL が必要です。対応ブラウザで開くか、閉じてこぶたスパを遊んでください。',ko:'원작은 WebGL이 필요합니다. 지원되는 브라우저에서 열거나 닫고 스파를 즐기세요.',th:'ต้นฉบับต้องใช้ WebGL เปิดในเบราว์เซอร์ที่รองรับ หรือปิดเพื่อเล่นสปาลูกหมู'};
 $('glNotice').textContent=messages[Orbit.lang]||messages.en;
}
$('closeCompare').onclick=()=>compare.close();
compare.addEventListener('close',()=>{frameEl.removeAttribute('src');$('source').focus({preventScroll:true});});
window.addEventListener('resize',dimensions);window.addEventListener('orbit-language',labels);reset();dimensions();requestAnimationFrame(frame);

if(new URLSearchParams(location.search).get('version')==='original')openOriginal();
