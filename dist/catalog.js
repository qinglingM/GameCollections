'use strict';
const catalog = document.querySelector('.games');
const cards = [...catalog.children];
const search = document.querySelector('#search');
const genre = document.querySelector('#genre');
const sort = document.querySelector('#sort');
const random = document.querySelector('#random');
let tab = location.hash === '#saved' ? 'saved' : 'all';
const names = {en:'Moonpile',zh:'月石叠叠',ja:'月石タワー',ko:'달돌 쌓기',th:'กองหินจันทร์'};
const descriptions={ja:'タイミングよく月石を落として、どこまで積めるか挑戦しよう。',ko:'타이밍을 맞춰 달돌을 얼마나 높이 쌓을 수 있는지 도전하세요.',th:'จับจังหวะแล้วซ้อนหินจันทร์ให้สูงที่สุด'};
const normalize = s => s.normalize('NFKC').toLocaleLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96)).trim();
const genres = new Set(cards.flatMap(c => (c.dataset.tags || '').split(' ').filter(Boolean)));
for(const tag of genres) genre.add(new Option(tag,tag));
function render(){
  document.querySelectorAll('[data-t]').forEach(el=>{el.textContent=word(el.dataset.t);});
  search.placeholder = search.ariaLabel = word('search');
  for(const option of [...genre.options].slice(1)) option.textContent=word(option.value);
  const saved=Orbit.list('favorites'), recent=Orbit.list('recent'), query=normalize(search.value);
  const visible=[];
  for(const card of cards){
    const d=card.dataset, isSaved=saved.includes(d.slug);
    const name=d[Orbit.lang] || (d.slug==='moonpile' && names[Orbit.lang]) || d.en;
    const desc=d['desc'+Orbit.lang[0].toUpperCase()+Orbit.lang.slice(1)] || (d.slug==='moonpile' && descriptions[Orbit.lang]) || d.descEn;
    card.querySelector('.game-title').textContent=name;card.querySelector('.desc').textContent=desc;card.querySelector('img').alt=name;
    const btn=card.querySelector('.save');btn.setAttribute('aria-pressed',String(isSaved));btn.textContent=isSaved?'♥':'♡';btn.ariaLabel=word(isSaved?'unsave':'save')+' · '+name;
    const terms=[name,desc,d.en,d.zh,d.tags].filter(Boolean).join(' ');
    card.hidden=(tab==='saved' && !isSaved)||(tab==='recent' && !recent.includes(d.slug))||!normalize(terms).includes(query)||(genre.value && !(d.tags||'').split(' ').includes(genre.value));
    if(!card.hidden) visible.push(card);
  }
  if(sort.value==='az') visible.sort((a,b)=>a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent,Orbit.lang));
  else if(tab==='recent') visible.sort((a,b)=>recent.indexOf(a.dataset.slug)-recent.indexOf(b.dataset.slug));
  for(const c of visible) catalog.append(c);
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.tab)));
  const empty=document.querySelector('#empty'); empty.hidden=visible.length>0;empty.textContent=word(query||genre.value?'noGames':tab==='saved'?'noSaved':tab==='recent'?'noRecent':'noGames');random.disabled=!visible.length;
}
function setTab(value){tab=value;render();}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
function followHash(){setTab(location.hash==='#saved'?'saved':'all');if(location.hash==='#saved')document.querySelector('#arcade').scrollIntoView();}
window.addEventListener('hashchange',followHash);
document.querySelectorAll('.nav nav a').forEach(a=>a.onclick=()=>setTab(a.hash==='#saved'?'saved':'all'));
cards.forEach(c=>c.querySelector('.save').onclick=()=>{const list=Orbit.list('favorites'),slug=c.dataset.slug;Orbit.write('favorites',list.includes(slug)?list.filter(x=>x!==slug):[slug,...list]);render();});
search.oninput=genre.onchange=sort.onchange=render;
random.onclick=()=>{const visible=cards.filter(c=>!c.hidden);if(visible.length)location.href=visible[Math.floor(Math.random()*visible.length)].querySelector('a').href;};
window.addEventListener('orbit-language',render);window.addEventListener('pageshow',render);window.addEventListener('storage',render);render();if(location.hash==='#saved') followHash();
