'use strict';
window.Orbit = (() => {
  const cache = new Map();
  function read(key, fallback) {
    try { const item = localStorage.getItem('little-orbit:' + key); return item === null ? (cache.get(key) ?? fallback) : JSON.parse(item); }
    catch { return cache.get(key) ?? fallback; }
  }
  function write(key, value) {
    cache.set(key, value);
    try { localStorage.setItem('little-orbit:' + key, JSON.stringify(value)); } catch {}
  }
  const supported = ['en','zh','ja','ko','th'];
  let lang = read('language', null);
  if (!supported.includes(lang)) lang = (navigator.languages || [navigator.language]).map(l => l.split('-')[0]).find(l => supported.includes(l)) || 'en';
  function setLanguage(value, persist) {
    lang = value;
    if (persist) write('language', value);
    document.documentElement.lang = value === 'zh' ? 'zh-CN' : value;
    document.querySelectorAll('[data-language]').forEach(s => {s.value = value;});
    window.dispatchEvent(new Event('orbit-language'));
  }
  function list(key) { const data = read(key, []); return Array.isArray(data) ? data.filter(x => typeof x === 'string') : []; }
  document.querySelectorAll('[data-language]').forEach(s => {
    for (const [value,label] of [['ja','日本語'],['ko','한국어'],['th','ไทย']]) if (!s.querySelector('option[value="'+value+'"]')) s.add(new Option(label,value));
    s.addEventListener('change', () => setLanguage(s.value, true));
  });
  setLanguage(lang, false);
  return {read,write,list,get lang(){return lang;}};
})();
