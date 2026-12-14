'use strict';

(() => {
  const G=SnowGlobe, {assets,categories}=GlobeModels, words=GlobeWords;
  const $=id=>document.getElementById(id);
  const canvas=$('scene'), surface=$('surface'), stage=$('stage'), tray=$('items');
  const keys={scene:'snow-globe:scene',photos:'snow-globe:photos',intro:'snow-globe:intro',language:'snow-globe:language'};
  const hasLanguage=value=>Object.hasOwn(words.copy,value);
  const remembered=Orbit.read(keys.language,Orbit.lang);
  let language=hasLanguage(remembered) ? remembered : 'en';
  let sound=Orbit.read('sound',true);
  let photos=[];
  const storedPhotos=Orbit.read(keys.photos,[]);
  if (Array.isArray(storedPhotos)) {
    photos=storedPhotos.filter(record=>record && typeof record.id==='string' && /^photo-[a-z0-9-]+$/.test(record.id) &&
      typeof record.data==='string' && /^data:image\/(png|jpeg);base64,/.test(record.data) &&
      Number.isFinite(record.width) && record.width>0 && Number.isFinite(record.height) && record.height>0).slice(0,G.PHOTO_LIMIT);
    for(const photo of photos) assets[photo.id]=GlobeModels.photo(photo);
  }
  const scene=G.create(Orbit.read(keys.scene,null),assets);
  Orbit.write('recent',['snow-globe',...Orbit.list('recent').filter(slug=>slug!=='snow-globe')].slice(0,30));
  const stageContext=canvas.getContext('2d',{alpha:false});
  if (!stageContext) {
    $('canvas-error').hidden=false;
    return;
  }
  const view=GlobeView.make(canvas,assets);
  const water=G.createWater();
  const visual=new Map();
  const environment={scene,water,visual,priorGround:scene.ground,terrainMix:1,time:0,ghost:null};
  const camera={yaw:.29,pitch:24*Math.PI/180,zoom:1,inertia:0};
  const shake={x:0,y:0,roll:0,vx:0,vy:0,vr:0};
  const pitchMin=10*Math.PI/180, pitchMax=55*Math.PI/180;
  const coarse=matchMedia('(pointer: coarse)');
  const compact=matchMedia('(max-height:520px) and (orientation:landscape)');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pointers=new Map();
  let selected=null, category=0, grip=null, pinch=null, drag=null, handle=null;
  let frameTime=0, clearUntil=0, clearTimer, toastTimer, introTimer, snapshotTimer, snapshotVersion=0, snapshot=null;
  let used=Orbit.read(keys.intro,false), blockClick=0, importing=false;
  let audio, noiseBuffer, lastWaterSound=0;
  let motionStatus='', motionEnabled=false, deviceOrientation=null, lastMotion, lastRotation;

  const icons={
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.6 2.6 0 1 1 4.2 2c-1 .8-1.6 1.3-1.6 2.5M12 17h.01"/>',
    sound:'<path d="M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11"/>',
    mute:'<path d="M11 5 6 9H3v6h3l5 4zM15 10l5 5m0-5-5 5"/>',
    terrain:'<path d="M2.5 17.5h19M3.5 14l4.7-6 4.2 5 3.4-7 4.7 8M11 5h.01"/>',
    weather:'<path d="M12 2.5v19m-8.2-14.25 16.4 9.5m0-9.5-16.4 9.5M9.4 4.5 12 7l2.6-2.5m-5.2 15L12 17l2.6 2.5M4.2 10.5l3.5-1L7 6m10 12-.7-3.5 3.5-1M4.2 13.5l3.5 1L7 18m10-12-.7 3.5 3.5 1"/>',
    trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7"/>',
    share:'<path d="M8 9H5v11h14V9h-3m-4 5V3m-3 3 3-3 3 3"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    scale:'<path d="M4 15v5h5m6-16h5v5M20 4l-6 6M4 20l6-6"/>',
    lift:'<path d="M12 3v18M8 7l4-4 4 4m-8 10 4 4 4-4"/>',
    plus:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 12h8m-4-4v8"/>'
  };
  function putIcon(button,key) {
    button.querySelector('.game-icon')?.remove();
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.classList.add('game-icon');
    icon.innerHTML=icons[key];
    button.prepend(icon);
  }
  for(const button of document.querySelectorAll('[data-icon]')) putIcon(button,button.dataset.icon);
  const t=key=>words.copy[language][key];
  const piece=()=>scene.pieces.find(p=>p.id===selected);
  const name=kind=>words.names[language][kind] || photos.find(photo=>photo.id===kind)?.name || t('photoTitle');

  function localize() {
    document.documentElement.lang=language;
    document.title=t('title')+' · Little Orbit';
    $('language').value=language;
    $('language').setAttribute('aria-label',t('language'));
    for(const node of document.querySelectorAll('[data-word]')) node.textContent=t(node.dataset.word);
    for(const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label',t(node.dataset.label));
    for(const node of document.querySelectorAll('[data-tip]')) {
      node.title=t(node.dataset.tip);
      node.setAttribute('aria-label',node.matches('.home') ? `Little Orbit · ${node.title}` : node.title);
    }
    updateSound();
    updateTools();
    updateMotion();
    renderTabs();
    renderTray();
  }

  function updateTools() {
    $('terrain-value').value=words.ground[language][scene.ground];
    $('weather-value').value=words.effect[language][scene.effect];
    for(const id of ['terrain','weather']) {
      const button=$(id);
      button.title=`${t(id)} · ${$(id+'-value').value}`;
      button.setAttribute('aria-label',button.title);
    }
    const armed=clearUntil>performance.now();
    const label=t(armed?'confirm':'clear');
    $('clear').querySelector('span').textContent=label;
    $('clear').classList.toggle('confirm',armed);
    $('clear').title=label;$('clear').setAttribute('aria-label',label);
    const count=$('count');
    count.value=`${scene.pieces.length} / ${G.LIMIT}`;
    count.title=t('choose');count.classList.toggle('at-cap',scene.pieces.length===G.LIMIT);
  }

  function updateSound() {
    putIcon($('sound'),sound?'sound':'mute');
    $('sound').title=t(sound?'soundOn':'soundOff');
    $('sound').setAttribute('aria-label',$('sound').title);
    $('sound').setAttribute('aria-pressed',String(sound));
  }

  function notice(key) {
    window.clearTimeout(toastTimer);
    $('toast').textContent=key?t(key):'';
    if(key) toastTimer=window.setTimeout(()=>$('toast').textContent='',2350);
  }

  function interact() {
    if(!used) {
      used=true;
      Orbit.write(keys.intro,true);
    }
    window.clearTimeout(introTimer);
    $('guide').hidden=true;
    if (!sound) return;
    try {
      const AudioClass=window.AudioContext || window.webkitAudioContext;
      if (AudioClass && !audio) audio=new AudioClass();
      if (audio?.state==='suspended') void audio.resume().catch(()=>{});
    } catch {}
  }

  function audibly(kind,animal) {
    if (!sound || audio?.state!=='running') return;
    const time=audio.currentTime;
    if (kind==='water') {
      if (time-lastWaterSound<.16) return;
      lastWaterSound=time;
      if(!noiseBuffer) {
        noiseBuffer=audio.createBuffer(1,Math.floor(audio.sampleRate*.32),audio.sampleRate);
        const samples=noiseBuffer.getChannelData(0);
        let rolling=0;
        for(let i=0;i<samples.length;i++) {
          rolling=.73*rolling+(Math.random()*2-1)*.27;
          samples[i]=rolling*(1-i/samples.length);
        }
      }
      const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
      source.buffer=noiseBuffer;filter.type='bandpass';filter.frequency.value=550+Math.random()*1100;
      gain.gain.setValueAtTime(.001,time);gain.gain.linearRampToValueAtTime(.14,time+.035);
      gain.gain.exponentialRampToValueAtTime(.001,time+.25);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(time);
      return;
    }
    const voices={
      cat:[520,414,.27,'triangle'],'sleeping-cat':[387,292,.24,'sine'],dog:[175,84,.15,'triangle'],
      rabbit:[432,510,.084,'sine'],bear:[153,92,.24,'triangle'],penguin:[388,278,.16,'square'],
      reindeer:[299,198,.19,'triangle'], duck:[300,206,.17,'square'],bird:[1170,1510,.14,'sine'],crab:[610,280,.076,'triangle']
    };
    const sounds={tap:[304,177,.13,'sine'],remove:[488,204,.092,'triangle'],reject:[161,113,.19,'triangle'],switch:[493,697,.092,'sine']};
    const [start,end,length,wave]=voices[animal] || sounds[kind] || sounds.tap;
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.type=wave;osc.frequency.setValueAtTime(start,time);
    if (animal==='dog' || animal==='duck' || animal==='cat') osc.frequency.exponentialRampToValueAtTime(start*1.28,time+length*.32);
    osc.frequency.exponentialRampToValueAtTime(end,time+length);
    gain.gain.setValueAtTime(.001,time);gain.gain.exponentialRampToValueAtTime(wave==='square'?.035:.12,time+.014);
    gain.gain.exponentialRampToValueAtTime(.001,time+length);
    osc.connect(gain).connect(audio.destination);osc.start(time);osc.stop(time+length+.015);
  }

  function save() {
    Orbit.write(keys.scene,G.serialize(scene,assets));
    updateTools();
    refreshSnapshot();
  }

  function select(id) {
    selected=id;
    $('selection').hidden=!piece();
    if (piece()) {
      $('lift').hidden=!assets[piece().kind].flying;
      surface.setAttribute('aria-label',`${t('stage')} · ${t('selected')}: ${name(piece().kind)}`);
    } else surface.setAttribute('aria-label',t('stage'));
  }

  function chooseCategory(next,focus=false) {
    category=next;
    interact();
    renderTabs();
    renderTray();
    const active=$('tabs').children[category];
    if(focus) active.focus({preventScroll:true});
    active.scrollIntoView({block:'nearest',inline:'nearest'});
  }

  function renderTabs() {
    if (!$('tabs').children.length) for (let i=0;i<categories.length;i++) {
      const button=document.createElement('button');
      button.type='button';button.className='tab';button.id='tab-'+i;button.setAttribute('role','tab');
      button.setAttribute('aria-controls','items');
      button.onclick=()=>chooseCategory(i);
      button.onkeydown=event=>{
        let target=i;
        if(event.key==='ArrowLeft') target=(i+categories.length-1)%categories.length;
        else if(event.key==='ArrowRight') target=(i+1)%categories.length;
        else if(event.key==='Home') target=0;
        else if(event.key==='End') target=categories.length-1;
        else return;
        event.preventDefault();chooseCategory(target,true);
      };
      $('tabs').append(button);
    }
    for (const [i,button] of [...$('tabs').children].entries()) {
      button.textContent=words.categories[language][i];
      button.setAttribute('aria-selected',String(i===category));
      button.tabIndex=i===category?0:-1;
    }
    tray.setAttribute('aria-labelledby','tab-'+category);
  }

  const iconsCache=new Map();
  function renderTray() {
    const imageTab=category===7;
    const items=imageTab?photos.map(photo=>photo.id):categories[category];
    const scroll=[tray.scrollLeft,tray.scrollTop];
    const changed=tray.dataset.category!==String(category);
    tray.dataset.category=category;
    const tiles=items.map(id=>{
      const button=document.createElement('button'), label=document.createElement('span');
      button.className='tile';button.type='button';button.dataset.kind=id;
      label.textContent=name(id);button.title=label.textContent;button.setAttribute('aria-label',label.textContent);
      let art;
      if (imageTab) {
        art=new Image();art.src=assets[id].data;art.alt='';
      } else {
        art=document.createElement('canvas');art.width=art.height=100;art.setAttribute('aria-hidden','true');
        if (iconsCache.has(id)) art.getContext('2d').drawImage(iconsCache.get(id),0,0);
        else {
          GlobeView.thumbnail(art,assets[id]);
          const cache=document.createElement('canvas');
          cache.width=cache.height=100;cache.getContext('2d').drawImage(art,0,0);iconsCache.set(id,cache);
        }
      }
      button.append(art,label);
      button.onpointerdown=startDrag;
      button.onpointermove=moveDrag;
      button.onpointerup=releaseDrag;
      button.onpointercancel=cancelDrag;
      button.onlostpointercapture=cancelDrag;
      button.oncontextmenu=event=>event.preventDefault();
      button.onclick=event=>{
        if (!event.detail || performance.now()>=blockClick) {
          interact();
          add(id);
        }
      };
      return button;
    });
    if(imageTab) {
      const plus=document.createElement('button'), label=document.createElement('span');
      plus.className='tile add';plus.type='button';label.textContent=t('addPhoto');
      plus.title=label.textContent;plus.setAttribute('aria-label',label.textContent);
      putIcon(plus,'plus');plus.append(label);
      plus.onclick=()=>{
        interact();
        if(photos.length>=G.PHOTO_LIMIT) reject('photoFull');
        else if (!importing) $('upload').click();
      };
      tiles.unshift(plus);
    }
    tray.replaceChildren(...tiles);
    tray.scrollTo(changed?0:scroll[0],changed?0:scroll[1]);
    $('image-hint').hidden=!imageTab;
  }

  function reject(key='full') {
    const panel=tray.closest('.materials');
    panel.classList.remove('rejected');void panel.offsetWidth;panel.classList.add('rejected');
    notice(key);audibly('reject');
  }

  function dropAnimation(id,start=.22) {
    const state=visual.get(id) || {};
    state.animation={at:performance.now(),start:Math.max(0,start)};
    visual.set(id,state);
  }

  function add(id,placing) {
    const item=G.add(scene,assets[id],placing,assets);
    if (!item) {
      reject();
      return;
    }
    select(item.id);
    dropAnimation(item.id);
    audibly('tap');
    save();
  }

  function removeScene(id) {
    if (!id) return;
    const falling=dependents(id);
    G.remove(scene,id,assets);
    visual.delete(id);
    if(selected===id) select(null);
    animateFall(falling);
    audibly('remove');
    save();
  }

  function dependents(id) {
    return scene.pieces.filter(p=>p.support===id).map(p=>[p,G.height(scene,p,assets)]);
  }

  function animateFall(falling) {
    for(const [p,prior] of falling) dropAnimation(p.id,prior-G.height(scene,p,assets));
  }

  function persistPhotos(entries) {
    try {
      localStorage.setItem('little-orbit:'+keys.photos,JSON.stringify(entries.filter(entry=>!entry.temporary)));
      return true;
    } catch { return false; }
  }

  async function decodedPhoto(file,id,max,image) {
    const ratio=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
    const board=document.createElement('canvas');
    board.width=Math.max(1,Math.round(image.naturalWidth*ratio));
    board.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const ink=board.getContext('2d',{willReadFrequently:true});
    ink.drawImage(image,0,0,board.width,board.height);
    const pixels=ink.getImageData(0,0,board.width,board.height).data;
    let clear=0, blend=0;
    for(let i=3;i<pixels.length;i+=4) {
      clear+=Number(pixels[i]<48);
      blend+=Number(pixels[i]<242);
    }
    const transparent=clear>board.width*board.height*.035;
    const type=blend?'image/png':'image/jpeg';
    return {id,name:file.name.replace(/\.[^.]+$/,'').slice(0,44),width:board.width,height:board.height,transparent,data:board.toDataURL(type,.88)};
  }

  $('upload').onchange=async event=>{
    const file=event.target.files[0];
    event.target.value='';
    if (!file || importing) return;
    if(photos.length>=G.PHOTO_LIMIT) return reject('photoFull');
    importing=true;
    const url=URL.createObjectURL(file);
    try {
      const image=new Image();
      image.src=url;
      await image.decode();
      if(!image.naturalWidth || !image.naturalHeight) throw Error('Empty image');
      const id='photo-'+(window.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
      let photo=await decodedPhoto(file,id,512,image);
      if(!persistPhotos([...photos,photo])) {
        photo=await decodedPhoto(file,id,300,image);
        if(!persistPhotos([...photos,photo])) photo.temporary=true;
      }
      photos.push(photo);assets[id]=GlobeModels.photo(photo);
      if(category===7) renderTray();
      add(id);
      if(photo.temporary && scene.pieces.length<G.LIMIT) notice('photoTemporary');
    } catch { reject('photoError'); }
    finally {
      importing=false;
      URL.revokeObjectURL(url);
    }
  };

  function removePhoto(id) {
    photos=photos.filter(photo=>photo.id!==id);
    for(const p of scene.pieces.filter(item=>item.kind===id)) {
      G.remove(scene,p.id,assets);
      visual.delete(p.id);
      if(selected===p.id) select(null);
    }
    delete assets[id];view.forgetPhoto(id);persistPhotos(photos);
    renderTray();audibly('remove');save();
  }

  function local(x,y) {
    const rect=surface.getBoundingClientRect();
    return {x:x-rect.left,y:y-rect.top};
  }
  function point(event) { return local(event.clientX,event.clientY); }
  function placement(kind,x,y,existing=null,offset={x:0,y:0}) {
    const asset=assets[kind];
    const scale=existing?.scale || 1;
    const candidate={...existing,id:existing?.id ?? -1,kind,scale,yaw:existing?.yaw||0,lift:0,support:null};
    const targetId=view.pick(x,y,existing?.id);
    const target=scene.pieces.find(p=>p.id===targetId);
    if (target && G.canStack(scene,candidate,target,assets)) {
      const base=G.height(scene,target,assets)+assets[target.kind].size[1]*target.scale*assets[target.kind].top;
      const aim=view.groundAt(x-offset.x,y-offset.y,base);
      const distance=Math.hypot(aim.x-target.x,aim.z-target.z);
      const r=assets[target.kind].size[0]*target.scale*.31;
      const ratio=distance>r?r/distance:1;
      candidate.x=target.x+(aim.x-target.x)*ratio;
      candidate.z=target.z+(aim.z-target.z)*ratio;
      candidate.support=target.id;
      return candidate;
    }
    const px=x-offset.x, py=y-offset.y;
    if (asset.flying) {
      const aimed=view.groundAt(px,py,existing?.lift ?? asset.lift);
      const distance=Math.hypot(aimed.x,aimed.z);
      const radius=1.41;
      candidate.x=aimed.x*Math.min(1,radius/Math.max(.001,distance));
      candidate.z=aimed.z*Math.min(1,radius/Math.max(.001,distance));
      const screen=view.screen(candidate.x,0,candidate.z);
      const rise=view.screen(candidate.x,1,candidate.z);
      candidate.lift=G.clamp((screen[1]-py)/Math.max(1,screen[1]-rise[1]),0,2.85);
    } else {
      Object.assign(candidate,view.groundAt(px,py));
    }
    candidate.off=!view.within(x,y);
    if(!candidate.off) G.constrain(candidate,asset);
    return candidate;
  }

  function startDrag(event) {
    if(drag || event.button!==0) return;
    interact();blockClick=0;
    const button=event.currentTarget, id=button.dataset.kind;
    drag={id:pointerId(event),kind:id,button,startX:event.clientX,startY:event.clientY,active:false,touch:event.pointerType!=='mouse'};
    const record=drag;
    button.setPointerCapture(event.pointerId);
    if(assets[id].data) record.timer=window.setTimeout(()=>{
      if(drag!==record || record.active) return;
      blockClick=performance.now()+900;
      cancelDrag();
      removePhoto(id);
    },600);
  }

  function pointerId(event) { return event.pointerId; }

  function moveDrag(event) {
    if(!drag || pointerId(event)!==drag.id) return;
    const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
    const along=Math.abs(compact.matches?dy:dx),across=Math.abs(compact.matches?dx:dy);
    if(!drag.active) {
      if(Math.hypot(dx,dy)<7) return;
      window.clearTimeout(drag.timer);
      if(drag.touch && along>across*1.1) {
        blockClick=performance.now()+500;cancelDrag();
        return;
      }
      drag.active=true;
      const art=drag.button.querySelector('canvas,img');
      const ghost=art.cloneNode();
      if(art instanceof HTMLCanvasElement) ghost.getContext('2d').drawImage(art,0,0);
      ghost.classList.add('drag-preview');ghost.setAttribute('aria-hidden','true');
      document.body.append(ghost);drag.preview=ghost;
    }
    const q=point(event);
    environment.ghost=placement(drag.kind,q.x,q.y+view.unit*.14);
    drag.preview.style.left=event.clientX+'px';
    drag.preview.style.top=event.clientY+'px';
    drag.preview.hidden=!environment.ghost.off;
  }

  function cancelDrag(event) {
    if(!drag || event && event.pointerId!==drag.id) return;
    window.clearTimeout(drag.timer);
    drag.preview?.remove();
    if (drag.active) blockClick=performance.now()+500;
    drag=null;environment.ghost=null;
  }

  function releaseDrag(event) {
    if(!drag || event.pointerId!==drag.id) return;
    if(drag.active) {
      const {kind}=drag, q=point(event);
      const drop=placement(kind,q.x,q.y+view.unit*.14);
      cancelDrag();
      if (!drop.off) add(kind,drop);
    } else cancelDrag();
  }

  function beginSurface(event) {
    if (event.button!==0 || !view.ready || handle) return;
    interact();
    surface.focus({preventScroll:true});
    surface.setPointerCapture(event.pointerId);
    const q=point(event);
    pointers.set(event.pointerId,q);
    const target=scene.pieces.find(p=>p.id===view.pick(q.x,q.y));
    camera.inertia=0;
    if (pointers.size===2) {
      if(grip?.kind==='piece') visual.delete(grip.piece.id);
      const current=grip?.piece || target;
      const [a,b]=pointers.values();
      pinch={target:current,span:Math.max(14,Math.hypot(b.x-a.x,b.y-a.y)),angle:Math.atan2(b.y-a.y,b.x-a.x),
        scale:current?.scale ?? camera.zoom,moved:false};
      if(current) select(current.id);
      else select(null);
      grip=null;
      return;
    }
    if(pointers.size!==1) return;
    const base=target ? view.screen(target.x,G.height(scene,target,assets),target.z) : null;
    if (target) {
      select(target.id);
      grip={id:event.pointerId,kind:'piece',piece:target,offset:{x:q.x-base[0],y:q.y-base[1]},start:q,prev:q,moved:false};
      return;
    }
    const kind=view.within(q.x,q.y,true)?'shake':'camera';
    select(null);
    grip={id:event.pointerId,kind,start:q,prev:q,moved:false};
  }

  function waterInScreen(x,y,spin) {
    const s=Math.sin(camera.yaw),c=Math.cos(camera.yaw);
    G.stir(water,x*c,y,-x*s,spin);
  }

  function moveSurface(event) {
    if(!pointers.has(event.pointerId)) return;
    const q=point(event);
    pointers.set(event.pointerId,q);
    if(pinch && pointers.size>=2) {
      const [a,b]=pointers.values();
      const span=Math.max(10,Math.hypot(b.x-a.x,b.y-a.y)), angle=Math.atan2(b.y-a.y,b.x-a.x);
      if(pinch.target) {
        G.resize(scene,pinch.target,pinch.scale*span/pinch.span,assets);
        G.turn(pinch.target,angle-pinch.angle);
      } else camera.zoom=G.clamp(pinch.scale*span/pinch.span,.64,1.85);
      pinch.angle=angle;pinch.moved=true;
      return;
    }
    if(!grip || grip.id!==event.pointerId) return;
    if(!grip.moved && Math.hypot(q.x-grip.start.x,q.y-grip.start.y)<4) return;
    grip.moved=true;
    const dx=q.x-grip.prev.x,dy=q.y-grip.prev.y;
    if(grip.kind==='piece') {
      const drop=placement(grip.piece.kind,q.x,q.y,grip.piece,grip.offset);
      visual.set(grip.piece.id,{placement:drop});
    } else if(grip.kind==='shake') {
      shake.x=G.clamp((q.x-grip.start.x)/view.unit*.42,-.88,.88);
      shake.y=G.clamp((q.y-grip.start.y)/view.unit*.36,-.55,.55);
      shake.roll=shake.x*.13+shake.y*.037;
      const mx=G.clamp(dx/view.unit*4.4,-2.3,2.3),my=G.clamp(-dy/view.unit*3.5,-1.8,1.8);
      waterInScreen(mx,my,mx*.42);
      if (Math.hypot(dx,dy)>3) audibly('water');
    } else {
      const heading=dx*.011;
      camera.yaw+=heading;
      camera.pitch=G.clamp(camera.pitch+dy*.0065,pitchMin,pitchMax);
      camera.inertia=G.clamp(heading*28,-3,3);
    }
    grip.prev=q;
  }

  function endSurface(event,canceled=false) {
    if(!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if(pinch && pointers.size<2) {
      if(pinch.target && pinch.moved) save();
      else if(pinch.moved) refreshSnapshot();
      pinch=null;
      return;
    }
    if(!grip || grip.id!==event.pointerId) return;
    const current=grip;
    grip=null;
    if(current.kind==='piece') {
      visual.delete(current.piece.id);
      if(canceled) return;
      if(!current.moved) {
        audibly('tap',current.piece.kind);
        return;
      }
      const q=point(event);
      const drop=placement(current.piece.kind,q.x,q.y,current.piece,current.offset);
      if(drop.off) {
        removeScene(current.piece.id);
      } else {
        const falling=dependents(current.piece.id);
        G.move(scene,current.piece,drop,assets);
        animateFall(falling);dropAnimation(current.piece.id,.105);
        audibly('tap');save();
      }
    } else if(current.moved) {
      if (current.kind==='shake') {
        shake.vx=-shake.x*2;shake.vy=-shake.y*2;shake.vr=-shake.roll*2;
      }
      if (canceled) camera.inertia=0;
      refreshSnapshot();
    }
  }

  surface.onpointerdown=beginSurface;
  surface.onpointermove=moveSurface;
  surface.onpointerup=event=>endSurface(event);
  surface.onpointercancel=surface.onlostpointercapture=event=>endSurface(event,true);
  surface.oncontextmenu=event=>event.preventDefault();
  surface.addEventListener('wheel',event=>{
    if(!view.ready) return;
    event.preventDefault();interact();
    const units=event.deltaMode===1?15:event.deltaMode===2?80:1;
    const n=G.clamp(event.deltaY*units,-160,160);
    const target=piece();
    if(target) {
      if(event.shiftKey) G.turn(target,-n*.008);
      else G.resize(scene,target,target.scale*Math.exp(-n*.0038),assets);
      save();
    } else {
      camera.zoom=G.clamp(camera.zoom*Math.exp(-n*.0028),.64,1.85);
      refreshSnapshot();
    }
  },{passive:false});

  function updateSelection() {
    const target=piece();
    if(!target) return;
    const preview=visual.get(target.id)?.placement;
    const panel=$('selection');
    panel.hidden=Boolean(preview);
    if(preview) return;
    const result=view.selection(target,assets[target.kind],environment);
    if(!result) return;
    const {x,y,rx,ry,roll,above}=result;
    const place=(id,left,top)=>{
      $(id).style.left=G.clamp(left,19,stage.clientWidth-19)+'px';
      $(id).style.top=G.clamp(top,20,stage.clientHeight-20)+'px';
    };
    const ring=$('rotate');
    place('rotate',x,y);
    ring.style.width=2*(rx+5)+'px';ring.style.height=2*(ry+5)+'px';
    ring.style.transform='translate(-50%,-50%) rotate('+roll+'rad)';
    place('scale',x+rx+10,y+Math.min(ry,11));
    place('remove',x-rx-10,Math.min(above[1]+6,y-24));
    place('lift',x+rx+12,Math.min(above[1]+7,y-27));
  }

  for(const key of ['rotate','scale','lift']) {
    const button=$(key);
    button.onpointerdown=event=>{
      const target=piece();
      if(!target || event.button!==0 || handle) return;
      interact();
      button.setPointerCapture(event.pointerId);
      const q=point(event), p=view.selection(target,assets[target.kind],environment);
      handle={id:event.pointerId,target,base:p,start:q,angle:Math.atan2(q.y-p.y,q.x-p.x),
        scale:target.scale,lift:G.height(scene,target,assets),changed:false};
    };
    button.onpointermove=event=>{
      if(!handle || handle.id!==event.pointerId) return;
      const p=handle.base,q=point(event),dy=q.y-handle.start.y,dx=q.x-handle.start.x;
      if(!handle.changed && Math.hypot(dx,dy)<2) return;
      if(key==='rotate') {
        const angle=Math.atan2((q.y-p.y)*1.8,q.x-p.x);
        if(handle.changed) G.turn(handle.target,angle-handle.angle);
        else G.turn(handle.target,dx*.019+dy*.012);
        handle.angle=angle;
      } else if(key==='scale') {
        G.resize(scene,handle.target,handle.scale*Math.exp((dx-dy)/(view.unit*1.15)),assets);
      } else G.raise(scene,handle.target,handle.lift-dy/(view.unit*.84),assets);
      handle.changed=true;
    };
    const finish=event=>{
      if(!handle || handle.id!==event.pointerId) return;
      if(handle.changed) save();
      handle=null;
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=finish;
    button.onclick=event=>{
      if(event.detail || !piece()) return;
      interact();
      if(key==='rotate') G.turn(piece(),Math.PI/12);
      else if(key==='scale') G.resize(scene,piece(),piece().scale*1.12,assets);
      else G.raise(scene,piece(),G.height(scene,piece(),assets)+.14,assets);
      save();
    };
  }
  $('remove').onclick=()=>{interact();removeScene(selected);surface.focus({preventScroll:true});};

  document.addEventListener('keydown',event=>{
    if(event.isComposing || event.altKey || event.ctrlKey || event.metaKey || $('controls').open ||
       event.target.closest('input, select, textarea, [contenteditable], .top-controls')) return;
    const current=piece(), key=event.key.toLowerCase();
    if(!current) return;
    if(key==='escape') select(null);
    else if(key==='delete' || key==='backspace') {
      if(grip?.piece?.id===current.id) grip=null;
      interact();removeScene(current.id);
    } else if(key==='q' || key==='e') {
      interact();G.turn(current,(key==='q'?-1:1)*Math.PI/18);save();
    } else return;
    event.preventDefault();
  });

  $('terrain').onclick=()=>{
    interact();environment.priorGround=scene.ground;environment.terrainMix=0;
    scene.ground=(scene.ground+1)%4;audibly('switch');save();
  };
  $('weather').onclick=()=>{
    interact();scene.effect=(scene.effect+1)%5;G.stir(water,.31,.51,-.17,.17);audibly('switch');save();
  };
  $('clear').onclick=()=>{
    interact();
    window.clearTimeout(clearTimer);
    if (performance.now()<clearUntil) {
      clearUntil=0;scene.pieces.length=0;visual.clear();select(null);
      audibly('remove');notice('cleared');save();
    } else {
      clearUntil=performance.now()+2000;
      updateTools();
      clearTimer=window.setTimeout(()=>{clearUntil=0;updateTools();},2000);
    }
  };
  $('sound').onclick=()=>{
    sound=!sound;Orbit.write('sound',sound);updateSound();interact();
  };
  $('language').onchange=()=>{
    language=$('language').value;Orbit.write(keys.language,language);localize();select(selected);refreshSnapshot();
  };
  $('help').onclick=()=>{interact();$('controls').showModal();};

  function refreshSnapshot(delay=1000) {
    window.clearTimeout(snapshotTimer);
    const version=++snapshotVersion;
    snapshotTimer=window.setTimeout(async()=>{
      try {
        const blob=await view.capture(t('title'));
        if(blob && version===snapshotVersion) snapshot=blob;
      } catch {}
    },delay);
  }

  function download(blob) {
    const link=document.createElement('a');
    const objectUrl=URL.createObjectURL(blob);
    link.href=objectUrl;link.download='snow-globe.png';
    document.body.append(link);link.click();link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(objectUrl),20000);
  }

  $('share').onclick=async()=>{
    interact();
    const title=t('title'), text=`${t('deck')} · ${title} · Little Orbit`;
    const url=document.querySelector('link[rel="canonical"]').href;
    if (coarse.matches && typeof navigator.share==='function') {
      const data={title,text,url};
      try {
        const file=snapshot && new File([snapshot],'snow-globe.png',{type:'image/png'});
        if(file && navigator.canShare?.({files:[file]})) data.files=[file];
        await navigator.share(data);
      } catch(error) {
        if(error.name!=='AbortError') notice('shareError');
      }
      return;
    }
    const post=new URL('https://x.com/intent/post');
    post.searchParams.set('text',text);post.searchParams.set('url',url);
    if (snapshot) {
      download(snapshot);notice('saved');
      window.open(post.href,'_blank','noopener,noreferrer');
    } else {
      window.open(post.href,'_blank','noopener,noreferrer');
      try {
        const blob=await view.capture(title);
        if(!blob) throw Error('No image');
        download(blob);notice('saved');
      } catch { notice('shareError'); }
    }
  };

  function updateMotion() {
    $('motion').hidden=!coarse.matches || !('DeviceMotionEvent' in window || 'DeviceOrientationEvent' in window);
    $('motion').disabled=motionEnabled;
    $('motion-result').textContent=motionStatus?t(motionStatus):'';
  }

  function screenAxes(x,y) {
    const angle=(screen.orientation?.angle ?? window.orientation ?? 0)*Math.PI/180;
    return [x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)];
  }

  function orientation(event) {
    if(event.beta===null || event.gamma===null) return;
    const b=event.beta*Math.PI/180, g=event.gamma*Math.PI/180;
    const [x,y]=screenAxes(Math.sin(g)*Math.cos(b),-Math.sin(b));
    const strength=Math.hypot(x,y);
    deviceOrientation=strength<.19?[0,-.08,0]:[x,y,Math.cos(b)*Math.cos(g)*.20];
  }

  function movement(event) {
    const raw=event.acceleration;
    const withG=event.accelerationIncludingGravity;
    let x=0,y=0,z=0;
    if (raw && raw.x!==null) {
      x=raw.x;y=raw.y||0;z=raw.z||0;
    } else if (withG && withG.x!==null) {
      const current=[withG.x,withG.y||0,withG.z||0];
      if(lastMotion) [x,y,z]=current.map((v,i)=>v-lastMotion[i]);
      lastMotion=current;
    }
    const rotation=event.rotationRate;
    const speed=rotation?.alpha || 0;
    const spin=lastRotation===undefined?0:G.clamp((speed-lastRotation)*.003,-.7,.7);
    lastRotation=speed;
    if(Math.hypot(x,y,z)<1.65 && Math.abs(spin)<.2) return;
    const [a,b]=screenAxes(G.clamp(x*.044,-1.5,1.5),G.clamp(y*.039,-1.2,1.2));
    waterInScreen(a,b,spin+z*.018);
    audibly('water');
    refreshSnapshot();
  }

  let motionListening=false;
  function listenMotion() {
    if(motionListening) return;
    window.addEventListener('deviceorientation',orientation);
    window.addEventListener('devicemotion',movement);
    motionListening=true;
  }
  const sensorTypes=[window.DeviceMotionEvent,window.DeviceOrientationEvent].filter(Boolean);
  if(sensorTypes.length && sensorTypes.every(sensor=>typeof sensor.requestPermission!=='function')) listenMotion();
  $('motion').onclick=async()=>{
    interact();
    try {
      const results=await Promise.all(sensorTypes.map(sensor=>typeof sensor.requestPermission==='function'?sensor.requestPermission():'granted'));
      if(!results.includes('granted')) throw Error('Sensor access denied');
      listenMotion();
      motionEnabled=true;motionStatus='motionOn';
    } catch { motionStatus='motionUnavailable'; }
    updateMotion();
  };

  function animate(time) {
    const dt=frameTime?Math.min(.036,(time-frameTime)/1000):1/60;
    frameTime=time;
    environment.time+=dt;
    environment.terrainMix=Math.min(1,environment.terrainMix+dt/.4);
    if (!grip && !pinch) {
      camera.inertia*=Math.exp(-dt*5);
      camera.yaw+=camera.inertia*dt;
      shake.vx+=(-shake.x*41-shake.vx*8)*dt;
      shake.vy+=(-shake.y*41-shake.vy*8)*dt;
      shake.vr+=(-shake.roll*55-shake.vr*10)*dt;
      shake.x+=shake.vx*dt;shake.y+=shake.vy*dt;shake.roll+=shake.vr*dt;
    }
    if (deviceOrientation) {
      const [a,b,c]=deviceOrientation,s=Math.sin(camera.yaw),v=Math.cos(camera.yaw);
      const wanted=[a*v+c*s,b,c*v-a*s];
      for(let i=0;i<3;i++) water.gravity[i]+=(wanted[i]-water.gravity[i])*Math.min(1,dt*7.5);
    }
    for (const [id,preview] of visual) {
      if(!preview.animation) continue;
      const {at,start}=preview.animation, elapsed=(time-at)/340;
      if(elapsed>=1 || reduced.matches) visual.delete(id);
      else {
        const progress=Math.max(0,elapsed);
        preview.bounce=start*(1-progress)**2*Math.abs(Math.cos(progress*9));
      }
    }
    G.advanceWater(water,dt,scene.effect);
    view.draw(environment,camera,shake);
    updateSelection();
    requestAnimationFrame(animate);
  }

  window.addEventListener('resize',()=>refreshSnapshot());
  coarse.addEventListener('change',updateMotion);
  localize();
  requestAnimationFrame(animate);
  refreshSnapshot(120);
  if(!used) introTimer=window.setTimeout(()=>$('guide').hidden=false,3000);
})();
