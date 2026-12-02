'use strict';
// An owner-supplied adapter may request an interstitial only at explicit game-to-game navigation.
// It must call started() once the ad is actually open and done() after dismissal or no fill.
(()=>{
 const tag=document.currentScript,slot=document.querySelector(tag.dataset.inline),result=document.querySelector(tag.dataset.result);
 if(!slot||!result)return;
 let lastInput=-Infinity,shownAt=0,candidate=null,armed=false;
 document.addEventListener('pointerdown',()=>{lastInput=performance.now();},{passive:true});
 async function findCandidate(){
 try {
 const root=new URL('../../',location.href),response=await fetch(new URL('index.html',root));
 if(!response.ok)return;
 const doc=new DOMParser().parseFromString(await response.text(),'text/html');
 const items=[...doc.querySelectorAll('.games li')].filter(li=>li.dataset.slug && !Orbit.list('recent').includes(li.dataset.slug) && !location.pathname.endsWith('/games/'+li.dataset.slug+'/'));
 if(!items.length)return;
 const item=items[Math.floor(Math.random()*items.length)],anchor=item.querySelector('a'),img=item.querySelector('img');
 if(!anchor||!img)return;
 const link=new URL(anchor.getAttribute('href'),root);
 if(link.origin!==root.origin||!link.pathname.startsWith(new URL('games/',root).pathname))return;
 candidate={item,link,img:new URL(img.getAttribute('src'),root).href};refresh();
 }catch{}
 }
 function navigate(e){
 const adapter=window.OrbitAds;if(!adapter?.browse)return;
 e.preventDefault();if(armed)return;armed=true;let finished=false;
 function finish(){if(finished)return;finished=true;clearTimeout(timer);window.dispatchEvent(new Event('orbit-ad-resume'));location.assign(candidate.link);}
 const timer=setTimeout(finish,1500);
 try{adapter.browse({started(){if(finished)return;clearTimeout(timer);window.dispatchEvent(new Event('orbit-ad-pause'));},done:finish});}catch{finish();}
 }
 function refresh(){
 if(!candidate)return;
 slot.classList.add('candidate');
 if(result.hidden || innerHeight<600){slot.replaceChildren();shownAt=0;return;}
 shownAt ||= performance.now();
 if(performance.now()-shownAt<1200||performance.now()-lastInput<800)return;
 if(slot.firstChild)return;
 const a=document.createElement('a'),icon=new Image();a.className='nextlink';a.href=candidate.link;a.onclick=navigate;icon.src=candidate.img;icon.alt='';
 const title=candidate.item.dataset[Orbit.lang]||candidate.item.dataset.en;a.append(icon,document.createTextNode(title));slot.append(a);
 }
 window.addEventListener('orbit-language',()=>{slot.replaceChildren();refresh();});
 new MutationObserver(refresh).observe(result,{attributes:true,attributeFilter:['hidden']});
 setInterval(()=>{if(!document.hidden&&candidate)refresh();},350);findCandidate();
})();
