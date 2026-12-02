'use strict';
const labels={
 en:['Moonpile','Game library','Drop a moonstone','Tap or press Space to drop','Tower complete!','The moon slipped','Stacked','Best','Play again','Share result','Sound','Link copied','Link ready to copy'],
 zh:['月石叠叠','返回游戏库','落下一颗月石','轻触或按空格落石','五层叠好啦！','月石滑落了','本局层数','最佳','再玩一次','分享成绩','声音','链接已复制','可复制下方链接'],
 ja:['月石タワー','ゲーム一覧','月石を落とす','タップかスペースで落とす','タワー完成！','月石が落ちた','今回','最高','もう一度','結果を共有','音','リンクをコピーしました','リンクをコピー'],
 ko:['달돌 쌓기','게임 모음','달돌 놓기','탭하거나 스페이스를 누르세요','탑 완성!','달돌이 떨어졌어요','이번 기록','최고','다시 하기','결과 공유','소리','링크 복사됨','링크 복사'],
 th:['กองหินจันทร์','คลังเกม','ปล่อยหิน','แตะหรือกด Space เพื่อปล่อย','หอคอยสำเร็จ!','หินหล่นแล้ว','ชั้นที่ซ้อน','ดีที่สุด','เล่นอีกครั้ง','แชร์ผล','เสียง','คัดลอกลิงก์แล้ว','คัดลอกลิงก์']
};
const el=id=>document.getElementById(id), canvas=el('world'),surface=el('surface');
let state=Moonpile.create(),best=Math.min(5,Math.max(0,Number(Orbit.read('moonpile-best',0))||0)),started=false;
let audible=Orbit.read('sound',true)!==false,context,last=0;
let draw=()=>MoonScene.draw(canvas,state);
function wording(){return labels[Orbit.lang]||labels.en;}
function renderText(){
 const l=wording();document.title=l[0]+' · Little Orbit';document.querySelector('h1').textContent=l[0];
 el('back').textContent=l[1];surface.ariaLabel=l[2];el('hint').textContent=l[3];
 el('outcome').textContent=l[state.won?4:5];el('score').textContent=l[6]+' '+state.stack.length+' / 5 · '+l[7]+' '+best;
 el('again').textContent=l[8];el('share').textContent=l[9];el('sound').ariaLabel=l[10];el('sound').setAttribute('aria-pressed',String(audible));
 el('meter').ariaLabel=l[6]+' '+state.stack.length+' / 5';
 [...el('meter').children].forEach((dot,i)=>dot.classList.toggle('filled',i<state.stack.length));
}
function unlock(){try{const T=window.AudioContext||window.webkitAudioContext;if(T){if(!context && navigator.audioSession)navigator.audioSession.type="playback";context??=new T();if(context.state==='suspended')context.resume().catch(()=>{});}}catch{}}
function chime(event){
 if(!context||!audible)return;
 const now=context.currentTime,base=event==='slip'?182:350+state.stack.length*41;
 for(const [ratio,amp,decay] of [[1,.10,.38],[2.76,.035,.16],[4.18,.014,.09]]){
 const o=context.createOscillator(),g=context.createGain();o.frequency.value=base*ratio;o.type='sine';g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(amp,now+.009);g.gain.exponentialRampToValueAtTime(.0001,now+decay);
 o.connect(g);g.connect(context.destination);o.start(now);o.stop(now+decay+.02);}
}
function drop(){
 if(document.hidden||!Moonpile.drop(state))return;
 if(!started){Orbit.write('recent',['moonpile',...Orbit.list('recent').filter(x=>x!=='moonpile')].slice(0,24));started=true;}
 unlock();el('hint').hidden=true;
}
function reset(){state=Moonpile.create();el('result').hidden=true;surface.hidden=false;el('hint').hidden=false;el('sharemsg').textContent='';document.querySelector('main').classList.remove('finished');renderText();surface.focus({preventScroll:true});}
function frame(time){
 const dt=last?Math.min(.08,(time-last)/1000):0;last=time;
 if(!document.hidden){
 const event=Moonpile.advance(state,dt);
 if(event){
 if(event!=='lose')chime(event);
 if(state.stack.length>best){best=state.stack.length;Orbit.write('moonpile-best',best);}
 renderText();el('feedback').textContent=el('meter').ariaLabel;
 if(state.phase==='result'){
 surface.hidden=true;el('result').hidden=false;document.querySelector('main').classList.add('finished');el('again').focus({preventScroll:true});}
 }
 draw();
 }
 requestAnimationFrame(frame);
}
surface.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0){e.preventDefault();drop();}});
surface.addEventListener('click',e=>{if(e.detail===0)drop();});
window.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&(document.activeElement===document.body||document.activeElement===surface)){e.preventDefault();drop();}});
surface.oncontextmenu=e=>e.preventDefault();surface.onselectstart=e=>e.preventDefault();
el('again').onclick=reset;el('sound').onclick=()=>{audible=!audible;Orbit.write('sound',audible);if(audible){unlock();chime('land');}renderText();};
let cardFile=null,cardRevision=0;
function prepareShare(){
 if(state.phase!=='result')return;
 const revision=++cardRevision;cardFile=null;
 const art=document.createElement('canvas');art.width=art.height=1080;
 const g=art.getContext('2d');g.fillStyle='#e7dbef';g.fillRect(0,0,1080,1080);
 const view=document.createElement('canvas');
 MoonScene.draw(view,{...state,phase:'portrait'},760,650);g.drawImage(view,0,80,1080,824);
 g.textAlign='center';g.fillStyle='#50405d';g.font='600 44px system-ui';g.fillText(wording()[0]+' · Little Orbit',540,108);
 g.font='bold 80px system-ui';g.fillText(wording()[6]+'  '+state.stack.length+' / 5',540,965);
 art.toBlob(blob=>{if(blob&&revision===cardRevision)cardFile=new File([blob],'moonpile-result.png',{type:'image/png'});},'image/png');
}
const shareLink=el('share');
function shareDetails(){
 const url=new URL('.',location.href).href,text=wording()[0]+' · '+state.stack.length+' / 5  #月石叠叠游戏';
 shareLink.href='https://x.com/intent/post?'+new URLSearchParams({text,url});
 shareLink.target=matchMedia('(pointer:coarse)').matches?'_self':'_blank';
 return {url,text};
}
shareLink.onclick=async e=>{
 const {url,text}=shareDetails();
 if(navigator.share && matchMedia('(pointer:coarse)').matches){
 e.preventDefault();
 try{const withFile=cardFile&&navigator.canShare?.({files:[cardFile]});await navigator.share(withFile?{files:[cardFile],text:text+' '+url}:{text,url});}
 catch(error){if(error.name!=='AbortError')el('sharemsg').textContent=wording()[12]+' '+url;}
 }else if(cardFile){
 const a=document.createElement('a');const objectURL=URL.createObjectURL(cardFile);a.href=objectURL;a.download=cardFile.name;a.click();setTimeout(()=>URL.revokeObjectURL(objectURL),5000);
 }
};
new MutationObserver(()=>{if(!el('result').hidden){shareDetails();requestAnimationFrame(prepareShare);}}).observe(el('result'),{attributes:true,attributeFilter:['hidden']});
window.addEventListener('orbit-language',()=>{shareDetails();prepareShare();});
window.addEventListener('orbit-language',renderText);
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)context?.suspend().catch(()=>{});else if(audible)context?.resume().catch(()=>{});});
window.addEventListener('orbit-ad-pause',()=>context?.suspend().catch(()=>{}));
window.addEventListener('orbit-ad-resume',()=>{if(audible)context?.resume().catch(()=>{});});
renderText();requestAnimationFrame(frame);
// Keep the first frame playable while the optional pinned renderer loads.
const layer=document.createElement('canvas');
const gl=layer.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'}) || layer.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});
if(gl){
 import('./webgl.js').then(({createScene})=>{
   layer.setAttribute('aria-hidden','true');canvas.after(layer);
   try{
     const render=createScene(layer,gl);render(state);canvas.hidden=true;draw=()=>render(state);
     layer.addEventListener('webglcontextlost',e=>{e.preventDefault();layer.remove();canvas.hidden=false;draw=()=>MoonScene.draw(canvas,state);});
   }catch{layer.remove();}
 }).catch(()=>{canvas.dataset.renderer='offline-3d';});
}else{canvas.dataset.renderer='offline-3d';}
