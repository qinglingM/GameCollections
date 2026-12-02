'use strict';
(async()=>{
 const list=document.getElementById('latest');
 try{
 const root=document.querySelector('header a').href;
 const resp=await fetch(new URL('index.html',root));
 if(!resp.ok)return;
 const html=new DOMParser().parseFromString(await resp.text(),'text/html');
 for(const card of [...html.querySelectorAll('.games li')].slice(0,6)){
 const li=document.createElement('li'),a=document.createElement('a');a.href=new URL(card.querySelector('a').getAttribute('href'),root);
 a.textContent=card.dataset[Orbit.lang]||card.dataset.en;li.append(a);list.append(li);
 }
 }catch{}
})();
