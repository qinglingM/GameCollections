'use strict';

(() => {
  const keys = 'title back left advance result again share best points sound muted ready wind strike roll between fallback photo rank close local place score longest emptyRank distance miss landed bonus'.split(' ');
  const translations = {
    en: ['Moonshot', '← Game library', '{n} shots left', 'Next shot', 'Round complete', 'Play again', 'Share', 'Best', 'pts', 'Sound on', 'Sound off', 'Click or press Space to start the swing. Drag to steer while it swings.', 'Winding up…', 'Swinging through the ball', 'Ball rolling', 'Ball stopped', '3D unavailable · alternate view', 'Score image saved. Attach it to your post.', 'Leaderboard', 'Close', 'Scores on this browser only', 'Rank', 'Total', 'Longest shot', 'Finish a round to see your score here.', 'Distance from tee', 'Swing and miss', 'Shot complete', 'Green bonus'],
    zh: ['月面击球', '← 返回游戏库', '剩余 {n} 球', '下一球', '本局结束', '再玩一次', '分享', '最高分', '分', '声音开', '声音关', '点击或按空格开始甩动。想改变摆势，可以按住拖动。', '摆臂正在来回甩动…', '摆臂经过击球线', '月石正在滚动', '球已停下', '当前使用备用画面', '成绩图已保存，可添加到分享帖。', '排行榜', '关闭', '仅记录此浏览器的成绩', '名次', '总分', '最远一球', '打完一局后，成绩会出现在这里。', '距发球点', '这一球挥空了', '本球结算', '果岭加分'],
    ja: ['ムーンショット', '← ゲーム一覧', '残り{n}球', '次の球', 'ラウンド終了', 'もう一度', '共有', '最高', '点', '音あり', '音なし', 'クリックかスペースで振り始めます。ドラッグすると揺れ方が変わります。', '振り子が揺れています…', '打球点を通過中', '球が転がっています', '球が止まりました', '3Dを表示できないため代替表示中', '画像を保存しました。投稿に添付できます。', 'ランキング', '閉じる', 'このブラウザ内の記録', '順位', '合計', '最長距離', 'ラウンドを終えると記録が表示されます。', 'ティーからの距離', '空振り', 'ショット終了', 'グリーンボーナス'],
    ko: ['문샷', '← 게임 모음', '{n}회 남음', '다음 공', '라운드 종료', '다시 하기', '공유', '최고', '점', '소리 켜짐', '소리 꺼짐', '클릭하거나 스페이스 키를 눌러 스윙을 시작하세요. 드래그하면 움직임이 바뀝니다.', '추가 앞뒤로 흔들리고 있어요…', '공을 향해 스윙 중', '공이 구르고 있어요', '공이 멈췄어요', '3D를 사용할 수 없어 대체 화면이 표시됩니다', '이미지를 저장했습니다. 게시물에 첨부하세요.', '순위표', '닫기', '이 브라우저에 저장된 기록', '순위', '합계', '최장 거리', '라운드를 마치면 기록이 표시됩니다.', '티에서의 거리', '헛스윙', '샷 종료', '그린 보너스'],
    th: ['มูนช็อต', '← คลังเกม', 'เหลือ {n} ลูก', 'ลูกถัดไป', 'จบรอบ', 'เล่นอีกครั้ง', 'แชร์', 'สูงสุด', 'คะแนน', 'เปิดเสียง', 'ปิดเสียง', 'แตะหรือกด Space เพื่อเริ่มแกว่ง ลากเพื่อเปลี่ยนจังหวะ', 'ลูกตุ้มกำลังแกว่ง…', 'กำลังเหวี่ยงผ่านลูก', 'ลูกกำลังกลิ้ง', 'ลูกหยุดแล้ว', 'ใช้มุมมองสำรอง เนื่องจาก 3D ไม่พร้อมใช้งาน', 'บันทึกภาพแล้ว แนบกับโพสต์ได้เลย', 'อันดับ', 'ปิด', 'เฉพาะคะแนนในเบราว์เซอร์นี้', 'ลำดับ', 'รวม', 'ไกลที่สุด', 'เล่นจบรอบเพื่อดูคะแนนที่นี่', 'ระยะจากจุดตี', 'ตีพลาด', 'จบการตี', 'โบนัสกรีน']
  };
  const label = key => translations[Orbit.lang][keys.indexOf(key)];
  const el = id => document.getElementById(id);
  const main = document.querySelector('main');
  const canvas = el('scene'), surface = el('surface'), field = el('field');
  const ctx = canvas.getContext('2d');
  const share = el('share');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const state = Moonshot.create();
  const stored = Orbit.read('moonshot-fairway-rank', []);
  let board = Array.isArray(stored) ? stored.filter(entry => Number.isFinite(entry?.score) && Number.isFinite(entry?.longest)).slice(0, 10) : [];
  let best = board[0]?.score || 0;
  const ranking = el('ranking');
  let sound = Orbit.read('sound', true) !== false;
  let audio, noise, drag, keyHeld;
  let renderer, layer, shareFile, timer, hintTime;
  let last = 0, dirty = true, revision = 0, lastTelemetry = -Infinity;
  let viewSettleUntil = 0;
  let displayWidth = 0, displayHeight = 0, pixelRatio = 1;

  function metres(value) {
    return new Intl.NumberFormat(Orbit.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value) + ' m';
  }

  function bearingText(bearing) {
    const value = new Intl.NumberFormat(Orbit.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(bearing));
    const arrow = bearing < -.05 ? '←' : bearing > .05 ? '→' : '↑';
    return arrow + ' ' + value + '°';
  }

  function write(elm, value) {
    if (elm.textContent !== value) elm.textContent = value;
  }

  function updateTelemetry() {
    write(el('distance'), metres(state.distance));
    write(el('running-score'), String(state.score));
    el('bearing').hidden = state.bearing === null;
    if (state.bearing !== null) write(el('bearing'), bearingText(state.bearing));
  }

  function drawRank() {
    el('rank-entries').replaceChildren(...board.map((entry, index) => {
      const row = document.createElement('tr');
      for (const text of [String(index + 1), entry.score + ' ' + label('points'), metres(entry.longest)]) {
        const cell = document.createElement('td');
        cell.textContent = text;
        row.append(cell);
      }
      return row;
    }));
    el('rank-empty').hidden = board.length > 0;
  }

  function recordRound() {
    board = [{ score: state.score, longest: state.longest }, ...board]
      .sort((a, b) => b.score - a.score || b.longest - a.longest).slice(0, 10);
    best = board[0].score;
    Orbit.write('moonshot-fairway-rank', board);
    drawRank();
  }

  function shotText(shot) {
    const direction = shot.hit ? ' · ' + bearingText(shot.bearing) : '';
    const numbers = metres(shot.distance) + direction + ' · ' + shot.points + ' ' + label('points');
    return shot.bonus ? numbers + ' · ' + label('bonus') + ' +' + shot.bonus : numbers;
  }

  function update() {
    const finished = state.phase === 'result';
    const settled = state.phase === 'between' || finished;
    main.dataset.phase = state.phase;
    const remaining = state.totalShots - state.shots.length;
    el('shot').ariaLabel = label('left').replace('{n}', remaining);
    [...el('shot').children].forEach((stone, i) => stone.classList.toggle('spent', i >= remaining));
    const shot = state.shots.at(-1);
    el('guide').hidden = settled;
    if (!settled) write(el('guide'), label(state.phase));
    surface.hidden = finished;
    el('advance').hidden = state.phase !== 'between';
    el('result').hidden = !finished;
    el('score-focus').hidden = !settled;
    if (settled) {
      write(el('score-label'), label(finished ? 'score' : 'distance'));
      write(el('score'), finished ? state.score + ' ' + label('points') : metres(shot.distance));
      const shotNote = !shot.hit ? label('miss') : shot.bonus ? label('bonus') + ' +' + shot.bonus : '';
      const stats = finished
        ? [label('distance') + ' ' + metres(shot.distance), label('longest') + ' ' + metres(state.longest)]
        : [shot.points + ' ' + label('points'), shotNote];
      if (shot.hit) stats.unshift(bearingText(shot.bearing));
      write(el('score-note'), stats.filter(Boolean).join(' · '));
    }
    if (finished) {
      el('summary').textContent = label('best') + ' ' + best + ' ' + label('points');
      el('shot-log').replaceChildren(...state.shots.map(item => {
        const li = document.createElement('li');
        li.textContent = shotText(item);
        return li;
      }));
    }
    updateTelemetry();
    dirty = true;
  }

  function localize() {
    document.title = label('title') + ' · Little Orbit';
    document.querySelectorAll('[data-label]').forEach(node => {
      node.textContent = label(node.dataset.label);
    });
    surface.ariaLabel = label('title');
    el('sound').ariaLabel = label(sound ? 'sound' : 'muted');
    el('sound').setAttribute('aria-pressed', String(sound));
    el('view-note').textContent = label('fallback');
    drawRank();
    update();
    if (state.phase === 'result') prepareShare();
  }

  function enableSound() {
    if (!sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!audio) {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
        audio = new Audio();
        noise = audio.createBuffer(1, Math.floor(audio.sampleRate * .13), audio.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
        const warmup = audio.createBufferSource();
        const silent = audio.createGain();
        silent.gain.value = 0;
        warmup.buffer = noise;
        warmup.connect(silent).connect(audio.destination);
        warmup.start();
      }
      audio.resume().catch(() => {});
    } catch {}
  }

  function tone(frequency, duration, volume, type = 'sine') {
    if (!sound || audio?.state !== 'running') return;
    const now = audio.currentTime;
    const wave = audio.createOscillator();
    const gain = audio.createGain();
    wave.type = type;
    wave.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + .009);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    wave.connect(gain).connect(audio.destination);
    wave.start(now);
    wave.stop(now + duration + .02);
  }

  function strikeSound() {
    tone(146, .14, .076);
    if (!sound || audio?.state !== 'running' || !noise) return;
    const impact = audio.createBufferSource();
    const resonance = audio.createBiquadFilter();
    const gain = audio.createGain();
    impact.buffer = noise;
    resonance.type = 'bandpass';
    resonance.frequency.value = 520;
    resonance.Q.value = 1.3;
    gain.gain.value = .24;
    impact.connect(resonance).connect(gain).connect(audio.destination);
    impact.start();
  }

  function begin() {
    if (!Moonshot.wind(state)) return false;
    hintTime = undefined;
    enableSound();
    Orbit.write('recent', ['moonshot', ...Orbit.list('recent').filter(slug => slug !== 'moonshot')].slice(0, 24));
    surface.focus({ preventScroll: true });
    update();
    return true;
  }

  function stopSteering() {
    drag = undefined;
    keyHeld = false;
    Moonshot.steer(state, 0, 0);
  }

  function next() {
    Moonshot.next(state);
    viewSettleUntil = 0;
    update();
    surface.focus({ preventScroll: true });
  }

  function reset() {
    Moonshot.restart(state);
    viewSettleUntil = 0;
    shareFile = null;
    revision++;
    hintTime = performance.now();
    el('share-message').textContent = '';
    update();
    surface.focus({ preventScroll: true });
  }

  function paint(dt, capture = false) {
    if (renderer) {
      renderer.draw(state, dt, capture);
      return layer;
    }
    if (ctx && displayWidth && displayHeight) {
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      MoonshotScene.draw(ctx, state, displayWidth, displayHeight, dt);
    }
    return canvas;
  }

  function frames(now) {
    const dt = last ? Math.max(0, Math.min(.05, (now - last) / 1000)) : 0;
    last = now;
    if (!document.hidden && !ranking.open) {
      let active = ['wind', 'strike', 'roll'].includes(state.phase);
      if (active) {
        const events = Moonshot.advance(state, dt);
        if (events.includes('strike')) strikeSound();
        if (events.includes('between') || events.includes('result')) {
          viewSettleUntil = now + 530;
          const bonus = state.shots.at(-1).bonus;
          if (bonus) {
            tone(370 + bonus * 2, .28, .09);
            tone(557 + bonus * 3, .21, .038);
          }
        }
        if (events.includes('result')) recordRound();
        if (events.length) update();
        if (now - lastTelemetry > 77 && state.phase === 'roll') {
          lastTelemetry = now;
          updateTelemetry();
        }
        if (events.includes('between')) el('advance').focus({ preventScroll: true });
        if (events.includes('result')) {
          el('again').focus({ preventScroll: true });
          requestAnimationFrame(prepareShare);
        }
      }
      const hinting = hintTime !== undefined && state.phase === 'ready';
      if (hinting && now - hintTime > 1120) hintTime = undefined;
      state.hint = hintTime !== undefined ? Math.sin(Math.PI * Math.min(1, (now - hintTime) / 1120)) ** 2 : 0;
      active ||= hinting;
      if (dirty || active || now < viewSettleUntil) {
        paint(dt);
        dirty = false;
      }
    }
    requestAnimationFrame(frames);
  }

  function resize() {
    const size = field.getBoundingClientRect();
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    displayWidth = field.clientWidth || size.width;
    displayHeight = field.clientHeight || size.height;
    canvas.width = Math.round(displayWidth * pixelRatio);
    canvas.height = Math.round(displayHeight * pixelRatio);
    viewSettleUntil = performance.now() + 480;
    dirty = true;
  }

  function restoreAlternate() {
    clearTimeout(timer);
    renderer?.dispose();
    renderer = undefined;
    layer?.remove();
    canvas.hidden = false;
    field.dataset.view = 'alternate';
    el('view-note').hidden = false;
    dirty = true;
  }

  function startView() {
    const view = document.createElement('canvas');
    view.className = 'scene-layer';
    view.setAttribute('aria-hidden', 'true');
    const options = { antialias: true, powerPreference: 'low-power' };
    const context = view.getContext('webgl2', options) || view.getContext('webgl', options);
    if (!context) {
      restoreAlternate();
      return;
    }
    let timedOut = false;
    timer = setTimeout(() => {
      timedOut = true;
      restoreAlternate();
    }, 4200);
    import('./webgl.js').then(({ createMoonshotView }) => {
      if (timedOut) return;
      field.insertBefore(view, surface);
      layer = view;
      const viewRenderer = createMoonshotView(view, context);
      renderer = viewRenderer;
      viewRenderer.draw(state);
      viewRenderer.warm().catch(() => {});
      clearTimeout(timer);
      canvas.hidden = true;
      field.dataset.view = '3d';
      dirty = true;
      hintTime = performance.now();
      view.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        restoreAlternate();
      }, { once: true });
    }).catch(restoreAlternate);
  }

  surface.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !begin()) return;
    event.preventDefault();
    surface.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    Moonshot.steer(state, (event.clientX - drag.x) / (displayWidth * .24), (event.clientY - drag.y) / (displayHeight * .34));
  });
  surface.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId) stopSteering();
  });
  surface.addEventListener('lostpointercapture', () => { if (drag) stopSteering(); });
  surface.addEventListener('touchstart', event => event.preventDefault(), { passive: false });
  for (const name of ['contextmenu', 'selectstart']) surface.addEventListener(name, event => event.preventDefault());
  window.addEventListener('keydown', event => {
    if (ranking.open || drag || ![surface, document.body].includes(document.activeElement)) return;
    if (event.code === 'Space' && (keyHeld || state.phase === 'ready')) {
      event.preventDefault();
      if (!keyHeld && !event.repeat) keyHeld = begin();
    } else if (keyHeld && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
      event.preventDefault();
      const x = (event.code === 'ArrowRight') - (event.code === 'ArrowLeft');
      const z = (event.code === 'ArrowDown') - (event.code === 'ArrowUp');
      Moonshot.steer(state, x * .88, z * .82);
    }
  });
  window.addEventListener('keyup', event => {
    if (event.code === 'Space' && keyHeld) {
      event.preventDefault();
      stopSteering();
    } else if (keyHeld && event.code.startsWith('Arrow')) {
      Moonshot.steer(state, 0, 0);
    }
  });
  window.addEventListener('blur', stopSteering);
  el('advance').addEventListener('click', next);
  el('again').addEventListener('click', reset);
  el('rank-open').addEventListener('click', () => {
    stopSteering();
    drawRank();
    ranking.showModal();
  });
  ranking.addEventListener('close', () => {
    last = 0;
    dirty = true;
  });
  el('sound').addEventListener('click', () => {
    sound = !sound;
    Orbit.write('sound', sound);
    if (sound) enableSound();
    else audio?.suspend().catch(() => {});
    localize();
  });

  function shareDetails() {
    const url = document.querySelector('link[rel=canonical]').href;
    const text = label('title') + ' · ' + state.score + ' ' + label('points') + ' #ムーンショットゲーム';
    share.href = 'https://x.com/intent/post?' + new URLSearchParams({ text, url });
    if (!coarse) {
      share.target = '_blank';
      share.rel = 'noopener';
    }
    return { url, text };
  }

  function prepareShare() {
    if (state.phase !== 'result') return;
    shareDetails();
    const token = ++revision;
    shareFile = null;
    const source = paint(.05, true);
    if (!source.width || !source.height) return;
    const art = document.createElement('canvas');
    art.width = art.height = 1080;
    const g = art.getContext('2d');
    g.fillStyle = '#122038';
    g.fillRect(0, 0, 1080, 1080);
    const width = 976;
    const height = Math.min(642, source.height * width / source.width);
    const cropped = height < source.height * width / source.width;
    const pixels = cropped ? source.width * height / width : source.height;
    g.drawImage(source, 0, (source.height - pixels) * .5, source.width, pixels, 52, 178 + (642 - height) * .5, width, height);
    g.fillStyle = '#dcf5ec';
    g.textAlign = 'center';
    g.font = '650 50px system-ui';
    g.fillText(label('title') + ' · Little Orbit', 540, 117, 960);
    g.font = '800 104px system-ui';
    g.fillText(state.score + ' ' + label('points'), 540, 976, 940);
    art.toBlob(blob => {
      if (token === revision && blob) shareFile = new File([blob], 'moonshot-result.png', { type: 'image/png' });
    }, 'image/png');
  }

  function downloadResult() {
    if (!shareFile) return;
    const download = document.createElement('a');
    const url = URL.createObjectURL(shareFile);
    download.href = url;
    download.download = shareFile.name;
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    el('share-message').textContent = label('photo');
  }

  share.addEventListener('click', event => {
    const { url, text } = shareDetails();
    if (coarse && navigator.share && shareFile && navigator.canShare?.({ files: [shareFile] })) {
      event.preventDefault();
      navigator.share({ files: [shareFile], text: text + ' ' + url }).catch(error => {
        if (error.name !== 'AbortError') downloadResult();
      });
    } else {
      downloadResult();
    }
  });

  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) {
      stopSteering();
      audio?.suspend().catch(() => {});
    } else if (sound) audio?.resume().catch(() => {});
  });
  window.addEventListener('orbit-ad-pause', () => audio?.suspend().catch(() => {}));
  window.addEventListener('orbit-ad-resume', () => { if (sound) audio?.resume().catch(() => {}); });
  window.addEventListener('orbit-language', localize);
  new ResizeObserver(resize).observe(field);
  localize();
  resize();
  requestAnimationFrame(frames);
  startView();
})();
