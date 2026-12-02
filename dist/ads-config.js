'use strict';
// Enable only with your own approved publisher account and regional consent policy.
window.littleOrbitAds = { publisher: '', h5: false, consent: () => false };
(()=>{
 const config=window.littleOrbitAds;
 if(!/^ca-pub-\d{16}$/.test(config.publisher)||!config.consent())return;
 const game=!!document.querySelector('script[data-result]');
 if(game&&!config.h5)return;
 const script=document.createElement('script');script.async=true;script.crossOrigin='anonymous';
 script.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+encodeURIComponent(config.publisher);
 if(game){if(new URLSearchParams(location.search).has('adtest'))script.dataset.adbreakTest='on';script.dataset.adFrequencyHint='120s';window.adsbygoogle=window.adsbygoogle||[];let ready=false;
 window.adsbygoogle.push({preloadAdBreaks:'on',onReady:()=>{ready=true;}});
 window.OrbitAds={browse({started,done}){if(!ready){done();return;}window.adsbygoogle.push({type:'browse',name:'next-game',beforeAd:started,adBreakDone:done});}};
 }
 document.head.append(script);
})();
