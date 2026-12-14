'use strict';

(() => {
  const engine = PiExpedition;
  const el = id => document.getElementById(id);
  const app = el('app');
  const nameField = el('name');
  const languages = ['en', 'zh', 'ja', 'ko', 'th'];
  const locale = () => languages.indexOf(Orbit.lang);
  const t = (key, values = {}) => ExpeditionWords[key][locale()].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const prefsKey = 'pi-expedition-settings';
  const stored = Orbit.read(prefsKey, {}) || {};
  const campaign = {
    mode: stored.mode === 'local' ? 'local' : 'cpu',
    length: [2, 3, 4, 5].includes(stored.length) ? stored.length : 3,
    count: Number.isInteger(stored.count) && stored.count >= 2 && stored.count <= 10 ? stored.count : 3,
    cpuName: typeof stored.cpuName === 'string' ? stored.cpuName.slice(0, 6) : ''
  };
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  const lengthButtons = [...document.querySelectorAll('[data-length]')];
  const digitButtons = [...document.querySelectorAll('[data-digit]')];
  const tapeCells = Array.from({ length: 13 }, () => document.createElement('span'));
  const tapeLead = 4;
  const session = { phase: 'setup', code: '', entries: [], error: '', round: null };
  let sound = Orbit.read('sound', true) !== false;
  let audio;
  let numbers = new Intl.NumberFormat(Orbit.lang);
  el('tape').append(...tapeCells);
  const sayPosition = position => position === null ? t('notFound') : t('at', { position: numbers.format(position) });
  const playerName = (player, index) => player.name || (campaign.mode === 'cpu' ? t('you') : 'P' + (index + 1));

  function setPhase(phase) {
    session.phase = phase;
    app.dataset.phase = phase;
    el('setup').hidden = phase !== 'setup';
    el('flight').hidden = !['loading', 'flight', 'error'].includes(phase);
    el('result').hidden = phase !== 'result';
  }

  function saveSettings() {
    Orbit.write(prefsKey, campaign);
  }

  function showCode() {
    const code = session.code;
    const slots = Array.from({ length: campaign.length }, (_, index) => {
      const slot = document.createElement('span');
      slot.className = 'slot';
      slot.textContent = code[index] || '·';
      if (index === code.length) slot.classList.add('active');
      return slot;
    });
    el('code').replaceChildren(...slots);
    el('code').classList.toggle('invalid', Boolean(session.error));
    el('setup-error').textContent = session.error ? t(session.error) : '';
    el('submit').disabled = code.length !== campaign.length;
    el('erase').disabled = !code;
  }

  function renderSetup() {
    const local = campaign.mode === 'local', index = session.entries.length;
    for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === campaign.mode));
    for (const button of lengthButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.length) === campaign.length));
    el('player-choice').hidden = !local;
    el('fewer').disabled = campaign.count === 2;
    el('more').disabled = campaign.count === 10;
    el('count').textContent = campaign.count;
    el('setup-count').textContent = local
      ? t('turn', { turn: index + 1, count: campaign.count })
      : t('groupCount', { count: 6 });
    nameField.placeholder = local ? 'P' + (index + 1) : t('you');
    el('submit-label').textContent = t(local && index < campaign.count - 1 ? 'next' : 'begin');
    el('sample').textContent = '14159'.slice(0, campaign.length);
    showCode();
  }

  function resetSetup(moveFocus = false) {
    session.entries = [];
    session.error = session.code = '';
    session.round = null;
    nameField.value = campaign.mode === 'cpu' ? campaign.cpuName : '';
    setPhase('setup');
    renderSetup();
    if (moveFocus) focusTop('setup-title');
  }

  function changeCode(value) {
    if (value === session.code) return;
    session.code = value;
    session.error = '';
    showCode();
  }

  function enterDigit(digit) {
    if (session.code.length < campaign.length) changeCode(session.code + digit);
  }

  function submit() {
    if (session.phase !== 'setup' || session.code.length !== campaign.length || el('briefing').open) return;
    if (session.entries.some(entry => entry.code === session.code)) {
      session.error = 'taken';
      showCode();
      return;
    }
    const entry = { name: nameField.value.trim(), code: session.code };
    if (campaign.mode === 'cpu') {
      campaign.cpuName = entry.name;
      saveSettings();
      beginRound([entry, ...engine.opponents(entry.code)]);
      return;
    }
    if (session.entries.length + 1 === campaign.count) {
      beginRound([...session.entries, entry]);
      return;
    }
    session.entries.push(entry);
    session.error = session.code = nameField.value = '';
    renderSetup();
    focusTop('setup-title');
  }

  function focusTop(id) {
    el(id).tabIndex = -1;
    el(id).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function warmAudio() {
    if (!sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) {
        audio ||= new Audio();
        audio.resume().catch(() => {});
      }
    } catch {}
  }

  function signal(winner) {
    if (!sound || audio?.state !== 'running') return;
    const notes = winner ? [440, 587, 784] : [294, 221];
    notes.forEach((frequency, index) => {
      const start = audio.currentTime + index * .085;
      const tone = audio.createOscillator(), gain = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, start);
      gain.gain.exponentialRampToValueAtTime(.085, start + .021);
      gain.gain.exponentialRampToValueAtTime(.001, start + .18);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .19);
    });
  }

  async function loadChunk(index) {
    const response = await fetch('digits/' + index + '.txt');
    if (!response.ok) throw new Error('Unable to load decimal data');
    return response.text();
  }

  async function beginRound(players) {
    warmAudio();
    const round = {
      players, results: [], revealed: new Map(), digits: '', head: 0,
      fast: false, maxShown: 0, current: null, message: 'searching', loaded: 0
    };
    session.round = round;
    setPhase('loading');
    renderTape(round);
    updateFlight();
    focusTop('flight-title');

    try {
      const data = await engine.scan(players.map(player => player.code), loadChunk, {
        available: engine.PACKAGED_DIGITS,
        onProgress(loaded) {
          round.loaded = loaded;
          round.message = 'searched';
          renderDispatch();
        }
      });
      round.results = engine.rank(players, data.positions);
      round.digits = data.digits;
      round.maxShown = round.results.at(-1).position ?? engine.SEARCH_LIMIT;
    } catch (error) {
      console.warn('Pi Expedition:', error.message);
      round.message = 'loadError';
      setPhase('error');
      updateFlight();
      return;
    }

    Orbit.write('recent', ['pi-expedition', ...Orbit.list('recent').filter(slug => slug !== 'pi-expedition')].slice(0, 24));
    round.message = 'ready';
    setPhase('flight');
    updateFlight();
    await wait(1800);

    for (const [order, entry] of round.results.entries()) {
      round.current = null;
      round.message = 'scanning';
      updateFlight();
      const target = entry.position ?? engine.SEARCH_LIMIT;
      await advance(round, target, engine.stepDuration(order, round.fast));
      round.current = entry;
      round.revealed.set(entry.index, entry);
      round.message = 'located';
      updateFlight();
      signal(entry.status === 'winner');
      await wait(engine.stopDuration(entry.status === 'winner', round.fast));
    }

    setPhase('result');
    renderResult();
    focusTop('result-title');
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function advance(round, target, duration) {
    const from = round.head;
    if (reducedMotion.matches || from === target) {
      round.head = target;
      return Promise.resolve();
    }
    return new Promise(resolve => {
      const start = performance.now();
      let previous = 0;
      function frame(now) {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - progress) ** 2;
        round.head = Math.floor(from + (target - from) * eased);
        if (progress === 1 || now - previous >= 28) {
          renderTape(round);
          drawMap(el('flight-map'), round);
          previous = now;
        }
        if (progress < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  function renderTape(round) {
    el('position').textContent = round.head ? numbers.format(round.head) : '—';
    for (const [index, cell] of tapeCells.entries()) {
      const offset = index - tapeLead;
      cell.textContent = round.digits[round.head - 1 + offset] || '·';
      cell.classList.toggle('head', offset === 0);
      cell.classList.toggle('matched', round.current?.position != null && offset >= 0 && offset < campaign.length);
    }
  }

  function renderDispatch() {
    const { message, current, loaded } = session.round;
    if (message === 'located') {
      const name = playerName(current, current.index);
      const status = t(current.status);
      el('dispatch').textContent = t('located', { name, position: sayPosition(current.position) }) + ' · ' + status;
    } else {
      el('dispatch').textContent = t(message, { position: numbers.format(loaded) });
    }
  }

  function renderCrew(round) {
    el('crew').replaceChildren(...round.players.map((player, index) => {
      const outcome = round.revealed.get(index);
      const card = document.createElement('li');
      const title = document.createElement('strong');
      const code = document.createElement('b');
      const info = document.createElement('small');
      card.className = 'crew-card ' + (outcome?.status || 'waiting');
      card.dataset.code = player.code;
      title.textContent = playerName(player, index);
      code.textContent = player.code;
      info.textContent = outcome ? t(outcome.status) : t('waiting');
      if (outcome?.position != null) info.textContent += ' · ' + sayPosition(outcome.position);
      card.append(title, code, info);
      return card;
    }));
  }

  function updateFlight() {
    const round = session.round;
    const error = session.phase === 'error';
    const fast = el('fast');
    fast.disabled = session.phase !== 'flight' || round.fast;
    fast.setAttribute('aria-pressed', String(round.fast));
    fast.setAttribute('aria-label', t(round.fast ? 'fastOn' : 'fast'));
    el('recover').hidden = el('retry').hidden = !error;
    el('station').dataset.event = round.current?.status || '';
    renderDispatch();
    renderCrew(round);
    renderTape(round);
    drawMap(el('flight-map'), round);
  }

  function renderResult() {
    const { results, players } = session.round;
    const champion = results.at(-1);
    const cpu = campaign.mode === 'cpu';
    const featured = cpu ? results.find(result => result.index === 0) : champion;
    const position = sayPosition(featured.position);
    el('result-title').textContent = cpu
      ? t('cpuResult', { rank: featured.rank, count: players.length })
      : t('survivor', { name: playerName(champion, champion.index) });
    el('result-code').textContent = featured.code;
    el('result-position').textContent = position;
    el('standings').replaceChildren(...[...results].reverse().map(entry => {
      const row = document.createElement('tr');
      row.className = entry.status;
      row.dataset.code = entry.code;
      row.dataset.position = entry.position ?? '';
      row.dataset.rank = entry.rank;
      for (const value of [entry.rank, playerName(entry, entry.index), entry.code, entry.position === null ? t('notFound') : numbers.format(entry.position)]) {
        row.insertCell().textContent = value;
      }
      const status = document.createElement('small');
      status.textContent = t(entry.status);
      row.cells[1].append(status);
      return row;
    }));

    const share = new URL('https://x.com/intent/post');
    share.searchParams.set('text', t(cpu ? 'shareCpu' : 'shareLocal', {
      title: t('title'), code: featured.code, position, rank: featured.rank, count: players.length
    }));
    share.searchParams.set('url', document.querySelector('link[rel="canonical"]').href);
    el('share').href = share.href;
  }

  function drawMap(canvas, round) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * density) || canvas.height !== Math.round(height * density)) {
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
    }
    const ink = canvas.getContext('2d');
    if (!ink) return;
    ink.setTransform(density, 0, 0, density, 0, 0);
    ink.clearRect(0, 0, width, height);
    ink.strokeStyle = round ? '#294b40' : '#cad8b4';
    ink.lineWidth = 1;
    ink.beginPath();
    for (let x = 12.5; x < width; x += 24) {
      ink.moveTo(x, 0);
      ink.lineTo(x, height);
    }
    for (let y = 12.5; y < height; y += 24) {
      ink.moveTo(0, y);
      ink.lineTo(width, y);
    }
    ink.stroke();

    if (!round) {
      ink.strokeStyle = '#a1b987';
      for (let ring = 1; ring <= 10; ring++) {
        ink.beginPath();
        ink.ellipse(width * .53, height * .51, width * (.07 + ring * .062), height * (.09 + ring * .071), -.37, 0, 2 * Math.PI);
        ink.stroke();
      }
      ink.fillStyle = '#427353';
      for (const [x, y] of [[.21, .28], [.76, .24], [.82, .72], [.15, .72]]) {
        ink.beginPath();
        ink.arc(width * x, height * y, 3.5, 0, 2 * Math.PI);
        ink.fill();
      }
      return;
    }

    const span = Math.max(1, Math.log1p(round.maxShown));
    const origin = width * .06, scale = width * .88 / span;
    const track = position => origin + Math.log1p(position) * scale;
    const line = height * .43;
    ink.strokeStyle = '#638475';
    ink.beginPath();
    ink.moveTo(origin, line);
    ink.lineTo(width - origin, line);
    ink.stroke();
    for (const stop of round.revealed.values()) {
      if (stop.position === null) continue;
      ink.fillStyle = stop.status === 'winner' ? '#d5f48e' : '#f0b38e';
      ink.beginPath();
      ink.arc(track(stop.position), line, 3.5, 0, 2 * Math.PI);
      ink.fill();
    }
    ink.fillStyle = '#d5f48e';
    ink.fillRect(track(round.head) - 1, line - 9, 2, 18);
  }

  function localize() {
    numbers = new Intl.NumberFormat(Orbit.lang);
    document.title = t('title') + ' · Little Orbit';
    for (const node of document.querySelectorAll('[data-word]')) node.textContent = t(node.dataset.word);
    for (const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label', t(node.dataset.label));
    for (const key of ['roll', 'erase', 'help']) el(key).title = t(key);
    document.querySelector('[data-language]').setAttribute('aria-label', t('language'));
    el('sound').setAttribute('aria-pressed', String(sound));
    el('sound').setAttribute('aria-label', t(sound ? 'soundOn' : 'soundOff'));
    el('sound').title = t(sound ? 'soundOn' : 'soundOff');
    if (session.phase === 'setup') renderSetup();
    else if (session.phase === 'result') renderResult();
    else updateFlight();
  }

  for (const button of modeButtons) button.onclick = () => {
    campaign.mode = button.dataset.mode;
    saveSettings();
    resetSetup();
  };
  for (const button of lengthButtons) button.onclick = () => {
    campaign.length = Number(button.dataset.length);
    saveSettings();
    resetSetup();
  };
  function changeCount(delta) {
    campaign.count += delta;
    saveSettings();
    resetSetup();
  }
  el('fewer').onclick = () => changeCount(-1);
  el('more').onclick = () => changeCount(1);
  nameField.oninput = () => {
    if (campaign.mode !== 'cpu') return;
    campaign.cpuName = nameField.value;
    saveSettings();
  };
  for (const button of digitButtons) button.onclick = () => enterDigit(button.dataset.digit);
  el('roll').onclick = () => {
    session.error = '';
    session.code = engine.randomCode(campaign.length);
    showCode();
  };
  el('erase').onclick = () => changeCode(session.code.slice(0, -1));
  el('submit').onclick = submit;
  el('fast').onclick = () => {
    session.round.fast = true;
    updateFlight();
  };
  el('retry').onclick = () => beginRound(session.round.players);
  el('recover').onclick = () => {
    session.round = null;
    setPhase('setup');
    renderSetup();
    focusTop('setup-title');
  };
  el('again').onclick = () => resetSetup(true);
  el('sound').onclick = () => {
    sound = !sound;
    Orbit.write('sound', sound);
    warmAudio();
    localize();
  };
  el('help').onclick = () => el('briefing').showModal();
  document.addEventListener('keydown', event => {
    if (session.phase !== 'setup' || el('briefing').open || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const key = event.key;
    if (event.target === nameField) {
      if (key === 'Enter') {
        event.preventDefault();
        nameField.blur();
      }
      return;
    }
    if (event.target.matches('select, a') || event.target.closest('.top-controls')) return;
    if (/^\d$/.test(key)) enterDigit(key);
    else if (key === 'Backspace') changeCode(session.code.slice(0, -1));
    else if (key === 'Enter') {
      if (!event.repeat) submit();
    } else return;
    event.preventDefault();
  });
  window.addEventListener('orbit-language', localize);
  const observer = new ResizeObserver(() => {
    drawMap(el('atlas-map'));
    if (!el('flight').hidden && session.round) drawMap(el('flight-map'), session.round);
  });
  observer.observe(el('atlas-map'));
  observer.observe(el('flight-map'));
  resetSetup();
  localize();
})();
