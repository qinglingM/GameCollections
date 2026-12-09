'use strict';

(() => {
  const keys = 'title back rank charge apex again share close local today overall empty drag wind rise currents best sound mute fallback downloaded'.split(' ');
  const words = {
    zh: ['云灯升空','← 游戏库','排行榜','蓄能','最高高度','再玩一次','分享','关闭','仅记录此浏览器的成绩','今日','总榜','打完一局后，成绩会出现在这里。','拖动云灯再松手。键盘用方向键摆好位置，空格发射。','云灯正在摆动蓄能','云灯正在升空','搭上 {n} 股气流','最高纪录','声音开','声音关','当前使用备用画面','成绩图已保存，可添加到分享帖。'],
    en: ['Cloud Lantern','← Game library','Leaderboard','Charge','Peak height','Play again','Share','Close','Scores on this browser only','Today','All time','Finish a round to see your score here.','Drag the lantern and let go. On keyboard, aim with the arrows and press Space.','The lantern is charging','The lantern is climbing','{n} updrafts caught','Best height','Sound on','Sound off','3D unavailable · alternate view','Score image saved. Attach it to your post.'],
    ja: ['雲のランタン','← ゲーム一覧','ランキング','充電','最高高度','もう一度','共有','閉じる','このブラウザ内の記録','今日','全期間','ラウンドを終えると記録が表示されます。','ランタンを引いて離そう。キーボードでは矢印キーとスペースを使います。','ランタンを充電中','ランタンが上昇しています','上昇気流 {n} 回','最高記録','音あり','音なし','3Dを表示できないため代替表示中','画像を保存しました。投稿に添付できます。'],
    ko: ['구름 등불','← 게임 모음','순위표','충전','최고 높이','다시 하기','공유','닫기','이 브라우저에 저장된 기록','오늘','전체','라운드를 마치면 기록이 표시됩니다.','등불을 드래그한 후 놓으세요. 키보드는 방향키와 스페이스 키를 사용하세요.','등불을 충전하고 있어요','등불이 떠오르고 있어요','상승 기류 {n}회','최고 기록','소리 켜짐','소리 꺼짐','3D를 사용할 수 없어 대체 화면이 표시됩니다','이미지를 저장했습니다. 게시물에 첨부하세요.'],
    th: ['โคมเมฆ','← คลังเกม','อันดับ','พลัง','ความสูงสูงสุด','เล่นอีกครั้ง','แชร์','ปิด','เฉพาะคะแนนในเบราว์เซอร์นี้','วันนี้','ทั้งหมด','เล่นจบรอบเพื่อดูคะแนนที่นี่','ลากโคมแล้วปล่อย หรือใช้ลูกศรและกด Space','โคมกำลังสะสมพลัง','โคมกำลังลอยขึ้น','รับลมยก {n} ครั้ง','สถิติสูงสุด','เปิดเสียง','ปิดเสียง','ใช้มุมมองสำรอง เนื่องจาก 3D ไม่พร้อมใช้งาน','บันทึกภาพแล้ว แนบกับโพสต์ได้เลย']
  };
  const t = key => words[Orbit.lang][keys.indexOf(key)];
  const el = id => document.getElementById(id);
  const root = document.querySelector('main');
  const field = el('field'), surface = el('surface'), canvas = el('scene'), rank = el('ranking'), share = el('share');
  const ctx = canvas.getContext('2d');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const liveLocale = () => new Intl.NumberFormat(Orbit.lang);
  const metres = n => liveLocale().format(Math.round(n)) + ' m';
  const list = items => Array.isArray(items) ? items.filter(n => Number.isFinite(n) && n >= 0).sort((a,b) => b - a).slice(0,10) : [];
  const day = () => {
    const now = new Date();
    return [now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
  };
  let state = CloudLantern.create();
  let board = Orbit.read('cloud-lantern-rank', {});
  let tab = 'today', audible = Orbit.read('sound',true) !== false;
  let pointer, audio, renderer, layer, timer, scoreFile;
  let shareVersion = 0, fallback = false, last = 0, changed = true;
  let displayWidth = 0, displayHeight = 0, pixelRatio = 1, lastHUD = 0, hintStart = performance.now();

  function countLift() {
    return state.lift.filter(band => band.caught).length;
  }

  function liftText() {
    return t('currents').replace('{n}', countLift());
  }

  function renderRank() {
    const scores = list(tab === 'today' ? board?.date === day() ? board.today : [] : board?.all);
    el('rank-list').replaceChildren(...scores.map(height => {
      const li = document.createElement('li');
      li.textContent = metres(height);
      return li;
    }));
    el('rank-empty').hidden = scores.length > 0;
    for (const key of ['today','overall']) el(key).setAttribute('aria-pressed', String(tab === key));
  }

  function saveScore() {
    const date = day();
    const scores = board?.date === date ? list(board.today) : [];
    board = { date, today: list([state.score,...scores]), all: list([state.score,...list(board?.all)]) };
    Orbit.write('cloud-lantern-rank',board);
    renderRank();
  }

  function renderHUD() {
    el('seconds').textContent = Math.max(0, CloudLantern.windTime-state.time).toFixed(1) + ' s';
    el('charge').value = state.charge;
    el('height').textContent = metres(state.height);
    el('lifts').textContent = liftText();
  }

  function update() {
    const ready = state.phase === 'ready', finish = state.phase === 'result';
    root.dataset.phase = state.phase;
    surface.hidden = finish;
    el('wind-hud').hidden = state.phase !== 'wind';
    el('flight-hud').hidden = state.phase !== 'rise';
    el('guide').hidden = finish;
    if(!finish) el('guide').textContent = t(ready ? 'drag' : state.phase);
    el('celebration').hidden = !finish;
    el('result').hidden = !finish;
    if (finish) {
      el('score').textContent = metres(state.score);
      el('bonus').textContent = liftText();
      el('best').textContent = t('best') + ' ' + metres(list(board?.all)[0] ?? state.score);
    }
    renderHUD();
    changed = true;
  }

  function localize() {
    document.title = t('title') + ' · Little Orbit';
    document.querySelectorAll('[data-word]').forEach(node => node.textContent = t(node.dataset.word));
    el('sound').setAttribute('aria-pressed',String(audible));
    el('sound').ariaLabel = t(audible ? 'sound' : 'mute');
    el('charge').ariaLabel = t('charge');
    surface.ariaLabel = t('title');
    el('fallback').hidden = !fallback;
    el('fallback').textContent = t('fallback');
    renderRank();
    update();
    if(state.phase === 'result') prepareShare();
  }

  function readyAudio() {
    if(!audible) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if(!Audio) return;
      if(!audio && navigator.audioSession) navigator.audioSession.type = 'playback';
      audio ??= new Audio();
      audio.resume().catch(() => {});
    } catch {}
  }

  function chime(pitches, length, volume = .08) {
    if(!audible || audio?.state !== 'running') return;
    for(const [i,pitch] of pitches.entries()) {
      const start = audio.currentTime + i*.11;
      const tone = audio.createOscillator(), amp = audio.createGain();
      tone.type = i ? 'sine' : 'triangle';
      tone.frequency.value = pitch;
      amp.gain.setValueAtTime(.0001,start);
      amp.gain.exponentialRampToValueAtTime(volume/(i+1),start+.024);
      amp.gain.exponentialRampToValueAtTime(.0001,start+length);
      tone.connect(amp).connect(audio.destination);
      tone.start(start);
      tone.stop(start+length+.02);
    }
  }

  function release() {
    if(!CloudLantern.release(state)) return;
    pointer = undefined;
    readyAudio();
    Orbit.write('recent',['cloud-lantern',...Orbit.list('recent').filter(slug=>slug!=='cloud-lantern')].slice(0,24));
    chime([207,290],.21,.055);
    update();
  }

  function redraw(dt) {
    if(renderer) {
      renderer.draw(state,dt);
      return layer;
    }
    if(ctx) {
      ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
      CloudScene.draw(ctx,state,displayWidth,displayHeight);
    }
    return canvas;
  }

  function frame(now) {
    const dt = last ? Math.min(.065, Math.max(0,(now-last)/1000)) : 0;
    last = now;
    if(!document.hidden && !rank.open) {
      const active = state.phase === 'wind' || state.phase === 'rise';
      if(active) {
        const events = CloudLantern.advance(state,dt);
        if(events.includes('rise')) chime([320,424,567],.35);
        if(events.includes('lift')) chime([530,706,890],.29);
        if(events.includes('result')) {
          saveScore();
          chime([392,524,660],.41);
        }
        if(events.length) update();
        if(now-lastHUD>66){renderHUD();lastHUD=now;}
        if(events.includes('result')) {
          el('again').focus({ preventScroll:true });
          requestAnimationFrame(prepareShare);
        }
      }
      if(hintStart && now-hintStart>1150) hintStart=0;
      state.hint=hintStart ? Math.sin(Math.PI * Math.min(1,(now-hintStart)/1150)) ** 2 : 0;
      if(changed || active || state.hint) { redraw(dt); changed=false; }
    }
    requestAnimationFrame(frame);
  }

  function resize() {
    displayWidth = field.clientWidth;
    displayHeight = field.clientHeight;
    pixelRatio = Math.min(2,devicePixelRatio||1);
    canvas.width = Math.round(displayWidth*pixelRatio);
    canvas.height = Math.round(displayHeight*pixelRatio);
    changed = true;
  }

  function showFallback() {
    clearTimeout(timer);
    renderer?.dispose();
    renderer=undefined;
    layer?.remove();
    canvas.hidden=false;
    field.dataset.view='alternate';
    fallback=true;
    el('fallback').hidden=false;
    changed=true;
  }

  function start3D() {
    const view=document.createElement('canvas');
    view.className='scene';
    view.setAttribute('aria-hidden','true');
    const options={antialias:true,powerPreference:'low-power'};
    const gl=view.getContext('webgl2',options)||view.getContext('webgl',options);
    if(!gl) { showFallback(); return; }
    timer=setTimeout(showFallback,4300);
    import('./webgl.js').then(({createCloudView})=>{
      field.insertBefore(view,surface);
      layer=view;
      renderer=createCloudView(view,gl);
      renderer.draw(state);
      renderer.warm().catch(()=>{});
      clearTimeout(timer);
      fallback=false;
      field.dataset.view='3d';
      el('fallback').hidden=true;
      canvas.hidden=true;
      changed=true;
      view.addEventListener('webglcontextlost',event=>{event.preventDefault();showFallback();},{once:true});
    }).catch(showFallback);
  }

  surface.addEventListener('pointerdown',event=>{
    if(state.phase!=='ready'||!event.isPrimary||event.button!==0)return;
    event.preventDefault();
    readyAudio();
    hintStart=0;
    surface.focus({preventScroll:true});
    surface.setPointerCapture(event.pointerId);
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,base:{...state.lantern}};
  });
  surface.addEventListener('pointermove',event=>{
    if(pointer?.id!==event.pointerId)return;
    const pixelsPerUnit=Math.min(displayWidth/5.5,displayHeight/4.1);
    const x=pointer.base.x+(event.clientX-pointer.x)/pixelsPerUnit;
    const y=pointer.base.y-(event.clientY-pointer.y)/pixelsPerUnit;
    changed=CloudLantern.position(state,x,y);
  });
  surface.addEventListener('pointerup',event=>{if(pointer?.id===event.pointerId)release();});
  surface.addEventListener('lostpointercapture',()=>{pointer=undefined;});
  surface.addEventListener('touchstart',event=>event.preventDefault(),{passive:false});
  surface.addEventListener('contextmenu',event=>event.preventDefault());
  window.addEventListener('keydown',event=>{
    if(rank.open||pointer||state.phase!=='ready'||![surface,document.body].includes(document.activeElement))return;
    const moves={ArrowLeft:[-.23,0],ArrowRight:[.23,0],ArrowUp:[0,.24],ArrowDown:[0,-.24]};
    if(event.code==='Space') {
      event.preventDefault();
      if(!event.repeat) { surface.focus({preventScroll:true}); release(); }
    } else if(moves[event.code]) {
      event.preventDefault();
      const [x,y]=moves[event.code];
      changed=CloudLantern.position(state,state.lantern.x+x,state.lantern.y+y);
    }
  });
  el('again').addEventListener('click',()=>{
    state=CloudLantern.create();
    scoreFile=null;
    shareVersion++;
    hintStart=performance.now();
    el('share-feedback').textContent='';
    update();
    surface.focus({preventScroll:true});
  });
  el('rank-open').addEventListener('click',()=>{
    renderRank();
    rank.showModal();
  });
  rank.addEventListener('close',()=>{last=0;changed=true;});
  for(const key of ['today','overall']) el(key).addEventListener('click',()=>{tab=key;renderRank();});
  el('sound').addEventListener('click',()=>{
    audible=!audible;
    Orbit.write('sound',audible);
    if(audible){readyAudio();chime([392],.15);}
    else audio?.suspend().catch(()=>{});
    localize();
  });

  function shareData() {
    const url=document.querySelector('link[rel=canonical]').href;
    const text=t('title')+' · '+metres(state.score)+' #雲のランタンゲーム';
    share.href='https://x.com/intent/post?'+new URLSearchParams({text,url});
    if(!coarse){share.target='_blank';share.rel='noopener';}
    return {text,url};
  }

  function prepareShare() {
    if(state.phase!=='result')return;
    const version=++shareVersion;
    scoreFile=null;
    shareData();
    const source=redraw(.045);
    if(!source.width||!source.height)return;
    const image=document.createElement('canvas');
    image.width=image.height=1080;
    const g=image.getContext('2d');
    g.fillStyle='#d7ede4';
    g.fillRect(0,0,1080,1080);
    const factor=Math.min(980/source.width,650/source.height);
    const w=source.width*factor,h=source.height*factor;
    g.drawImage(source,(1080-w)/2,170+(650-h)/2,w,h);
    g.fillStyle='#214e57';
    g.textAlign='center';
    g.font='650 52px system-ui';
    g.fillText(t('title')+' · Little Orbit',540,112,960);
    g.font='820 120px system-ui';
    g.fillText(metres(state.score),540,981,940);
    image.toBlob(blob=>{
      if(blob&&version===shareVersion) scoreFile=new File([blob],'cloud-lantern.png',{type:'image/png'});
    },'image/png');
  }

  function downloadImage() {
    if(!scoreFile)return;
    const url=URL.createObjectURL(scoreFile), link=document.createElement('a');
    link.href=url;
    link.download=scoreFile.name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
    el('share-feedback').textContent=t('downloaded');
  }

  share.addEventListener('click',event=>{
    const {text,url}=shareData();
    if(coarse&&navigator.share&&scoreFile&&navigator.canShare?.({files:[scoreFile]})){
      event.preventDefault();
      navigator.share({files:[scoreFile],text:text+' '+url}).catch(error=>{if(error.name!=='AbortError')downloadImage();});
    }else downloadImage();
  });
  window.addEventListener('orbit-language',localize);
  window.addEventListener('orbit-ad-pause',()=>audio?.suspend().catch(()=>{}));
  window.addEventListener('orbit-ad-resume',()=>{if(audible)audio?.resume().catch(()=>{});});
  document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)audio?.suspend().catch(()=>{});else if(audible)audio?.resume().catch(()=>{});});
  new ResizeObserver(resize).observe(field);
  localize();
  resize();
  start3D();
  requestAnimationFrame(frame);
})();
