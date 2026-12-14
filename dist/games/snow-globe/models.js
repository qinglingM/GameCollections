'use strict';

const GlobeModels = (() => {
  const assets = Object.create(null);
  const categories = [
    ['cat','sleeping-cat','dog','rabbit','bear','penguin','reindeer','duck','bird','crab'],
    ['fir','snowman','gift','igloo','sled','snow-rock','star','candle'],
    ['cherry','tulip','torii','dango','butterfly'],
    ['palm','shell','starfish','lighthouse','sailboat','umbrella','float','watermelon'],
    ['maple','mushroom','pumpkin','stump'],
    ['house','clock','windmill','streetlamp','bench','fence','bridge','mailbox','train','car'],
    ['mountain','rock','pond','cloud','rainbow','balloon','heart'], []
  ];
  const c = {
    ink:'#304855', dark:'#223844', wood:'#99684e', bark:'#77584b', brass:'#e5b267', cream:'#fff1d8',
    white:'#f5f6ec', snow:'#e3f3f5', blue:'#78b4c8', deep:'#5289a9', moss:'#3f8275', sage:'#85ae8f',
    mint:'#a9d3b1', sun:'#f7cc76', melon:'#e37462', rust:'#b95146', clay:'#d49166', cocoa:'#9b6e58',
    pink:'#ec9ca4', rose:'#d96784', violet:'#9483b1', light:'#ffd3d4'
  };
  const circle = (n, radius, offset = 0) => Array.from({length:n}, (_, i) => {
    const a = i / n * Math.PI * 2 + offset;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });
  const star = (outer, inner) => circle(10, 1, Math.PI / 2).map(([x,y],i) => [x * (i%2 ? inner : outer), y * (i%2 ? inner : outer)]);
  const heart = [[0,-.9],[-.93,.12],[-1,.57],[-.78,.94],[-.39,1],[0,.67],[.39,1],[.78,.94],[1,.57],[.93,.12]];
  function make(id, width, height, build, options = {}) {
    const shapes = [];
    const add = (form, color, x, y, z, shape, motion) => shapes.push({form,color,x,y,z,...shape,motion});
    const soft = (color,x,y,z,rx,ry,rz,tilt=0,motion) => add('soft',color,x,y,z,{rx,ry,rz,tilt},motion);
    const block = (color,x,y,z,w,h,d,motion) => add('prism',color,x,y,z,{outline:[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],depth:d},motion);
    const prism = (color,x,y,z,outline,depth,motion) => add('prism',color,x,y,z,{outline,depth},motion);
    const taper = (color,x,y,z,bottom,top,h,sides=12) => add('taper',color,x,y,z,{bottom,top,h,sides});
    build({soft, block, prism, taper});
    assets[id] = {id, size:[width,height], shapes, top:.96, ...options, flying:options.lift !== undefined};
  }

  function quad(g, {body, chest, muzzle, ears = 'point', tail = body, muzzleDepth = .12, hoof = body, squat = false}) {
    const {soft,prism} = g, head = squat ? .39 : .72;
    soft(tail,-.24,squat ? .21 : .36,-.29,.33,.069,.075,-.46);
    soft(body,0,squat ? .21 : .40,-.11,.32,squat ? .19 : .34,.36);
    if (chest) soft(chest,0,squat ? .23 : .38,.19,.197,squat ? .16 : .263,.12);
    for (const x of [-.195,.195]) {
      for (const z of [-.29,.2]) soft(hoof,x,squat ? .072 : .118,z,.101,squat ? .072 : .118,.125);
      if (ears === 'point') prism(body,x,head+.21,.15,[[x < 0 ? -.14 : -.08,-.09],[.12,-.09],[x < 0 ? -.072 : .084,.206]],.115);
      if (ears === 'point') prism(c.pink,x,head+.236,.213,[[-.063,-.064],[.062,-.064],[x < 0 ? -.038 : .045,.107]],.013);
      if (ears === 'round') soft(body,x*1.18,head+.176,.16,.113,.125,.077);
      if (ears === 'round') soft(c.clay,x*1.18,head+.183,.219,.064,.075,.032);
      if (ears === 'flop') soft(tail,x*1.38,head-.005,.163,.101,.202,.093,x*1.9);
      if (ears === 'long') {
        soft(body,x*.76,head+.294,.126,.093,.248,.069,-x*1.25);
        soft(c.pink,x*.77,head+.325,.182,.044,.159,.032,-x*1.25);
      }
    }
    soft(body,0,head,.168,.282,.244,.225);
    soft(muzzle,0,head-.075,.337,.163,.105,muzzleDepth);
    for (const x of [-.108,.108]) {
      soft(c.dark,x,head+.03,.377,.026,squat ? .012 : .036,.020,squat ? -x*3 : 0);
      if (!squat) soft(c.white,x-.008,head+.042,.392,.008,.009,.006);
    }
    soft(ears === 'point' || ears === 'long' ? c.rose : c.dark,0,head-.045,.335+muzzleDepth,.041,.025,.023);
  }

  make('cat',.9,1.13,g => quad(g,{body:'#da8a62',chest:c.cream,muzzle:c.cream,tail:'#ba694d'}));
  make('sleeping-cat',.9,.79,g => quad(g,{body:'#aa91b1',muzzle:c.cream,tail:'#887391',squat:true}));
  make('dog',.92,1.03,g => quad(g,{body:'#efd3a4',chest:c.white,muzzle:c.cream,ears:'flop',tail:c.cocoa}));
  make('rabbit',.76,1.27,g => quad(g,{body:'#ddd3e6',chest:c.white,muzzle:c.white,ears:'long',tail:c.white}));
  make('bear',.91,1.04,g => quad(g,{body:c.cocoa,chest:c.clay,muzzle:'#deb68d',ears:'round',tail:c.wood}));
  make('penguin',.77,.99,({soft,prism}) => {
    soft(c.ink,0,.437,0,.298,.427,.24); soft(c.white,0,.388,.155,.208,.289,.119);
    soft(c.dark,0,.741,.025,.25,.224,.21);
    for (const x of [-.151,.151]) {
      soft(c.sun,x,.061,.125,.115,.06,.131);
      soft(c.ink,x*1.77,.41,0,.078,.238,.103,-x*3);
      soft(c.white,x*.67,.752,.198,.068,.102,.05);
      soft(c.dark,x*.67,.758,.237,.026,.033,.013);
    }
    prism(c.brass,0,.659,.25,[[-.093,.044],[.093,.044],[0,-.062]],.092);
  });
  make('reindeer',.88,1.38,g => {
    quad(g,{body:'#bc8463',chest:c.cream,muzzle:c.cream,ears:'round',hoof:c.wood});
    for (const x of [-.16,.16]) {
      g.soft(c.wood,x,1.109,.04,.036,.225,.047,-x*2.5);
      g.soft(c.wood,x*1.45,1.18,.042,.032,.139,.042,-x*5);
      g.soft(c.wood,x*.78,1.218,.036,.03,.111,.04,x*4);
    }
  });
  function bird(g, body, wing, small) {
    const {soft} = g;
    soft(body,0,.30,-.1,.258,.227,.358);
    soft(body,0,.571,.12,.20,.20,.208);
    soft(c.brass,0,.53,.324,.102,.051,.127);
    soft(wing,0,.325,-.354,.137,.105,.15,-.1);
    for (const x of [-.112,.112]) {
      soft(c.dark,x,.617,.279,.032,.035,.03);
      soft(c.sun,x,.063,.041,.059,.05,.09);
      soft(wing,x*1.97,.326,-.115,.077,.13,.217,0,small ? (x < 0 ? 'wingLeft' : 'wingRight') : undefined);
    }
  }
  make('duck',.63,.78,g => bird(g,'#f2cb6e','#e7a44f',false));
  make('bird',.64,.78,g => bird(g,'#74adb8','#4b819d',true),{lift:1.34});
  make('crab',1.04,.68,({soft}) => {
    soft(c.melon,0,.231,0,.302,.19,.22);
    for (const x of [-1,1]) {
      for (let i=0;i<3;i++) soft(c.rust,x*(.29+i*.022),.124,.12-i*.13,.171,.035,.045,-x*.36);
      soft(c.melon,x*.363,.328,.14,.071,.16,.07,-x*.67);
      soft(c.rust,x*.451,.471,.159,.089,.128,.08,-x*.32);
      soft(c.melon,x*.382,.45,.17,.048,.091,.067,x*.45);
      soft(c.melon,x*.124,.391,.121,.037,.109,.037);
      soft(c.white,x*.124,.481,.142,.052,.062,.052);
      soft(c.dark,x*.124,.486,.183,.024,.03,.021);
    }
  });

  function evergreen({taper,soft}, snow) {
    taper(c.wood,0,.172,0,.114,.105,.336);
    for (const [y,r,h] of [[.361,.44,.57],[.655,.34,.53],[.931,.24,.51]]) {
      taper(c.moss,0,y,0,r,.012,h,10);
      if (snow) taper(c.snow,0,y+.091,0,r*.71,.007,h*.73,10);
    }
    soft(c.brass,0,1.197,0,.049,.059,.047);
  }
  make('fir',.91,1.26,g=>evergreen(g,true));
  make('snowman',.77,1.19,({soft,taper}) => {
    soft(c.snow,0,.285,0,.325,.285,.29);soft(c.white,0,.7,0,.24,.23,.224);
    taper(c.rose,0,.509,0,.244,.218,.096);soft(c.rose,.115,.374,.257,.081,.182,.04,.41);
    taper(c.ink,0,.916,0,.284,.265,.052);taper(c.dark,0,1.043,0,.17,.145,.217);
    soft(c.clay,0,.648,.248,.053,.042,.125);
    for (const x of [-.094,.094]) soft(c.dark,x,.751,.197,.031,.034,.027);
    for (const y of [.202,.323,.428]) soft(c.ink,0,y,.27,.026,.028,.021);
  });
  make('gift',.72,.64,({block,soft}) => {
    block(c.rose,0,.259,0,.61,.50,.56);block(c.melon,0,.495,0,.669,.13,.61);
    block(c.cream,0,.27,0,.105,.55,.627);block(c.cream,0,.27,0,.679,.55,.105);
    for (const x of [-.095,.095]) soft(c.brass,x,.569,0,.107,.053,.041,x*5);
  });
  make('igloo',1.16,.66,({soft,prism}) => {
    soft(c.snow,0,.14,-.09,.5,.508,.432);
    for (let n=0;n<3;n++) {
      const y=.19+n*.138, r=.497*Math.sqrt(1-((y-.14)/.51)**2);
      for (let i=0;i<11;i++) {
        const a=(i+(n%2)*.5)*Math.PI*2/11;
        soft(n%2 ? '#d0e8e9' : c.white,Math.sin(a)*r*.93,y,Math.cos(a)*r*.80-.09,.10,.061,.10);
      }
    }
    const entry=[[-.232,-.173],[.232,-.173],[.215,.094],[.116,.185],[-.116,.185],[-.215,.094]];
    prism(c.snow,0,.179,.357,entry,.37);
    prism(c.deep,0,.135,.55,entry.map(([x,y])=>[x*.72,y*.66]),.013);
  });
  make('sled',.94,.53,({block,prism}) => {
    for (const x of [-.24,.24]) {
      block(c.wood,x,.09,-.046,.098,.08,.84);
      block(c.brass,x,.198,-.25,.074,.21,.096);
      block(c.brass,x,.198,.24,.074,.21,.096);
      prism(c.wood,x,.135,.353,[[-.059,-.085],[.059,-.085],[.059,.13],[-.021,.113]],.133);
    }
    for (const x of [-.18,0,.18]) block(c.melon,x,.333,-.016,.158,.095,.71);
    block(c.rust,0,.409,.34,.66,.09,.105);
  });
  function stone({soft}, snowy) {
    soft('#8b9f9c',0,.246,-.03,.52,.249,.344,-.12);
    soft('#728788',-.248,.171,.101,.255,.171,.275,.22);
    if (snowy) soft(c.snow,.02,.394,-.04,.429,.107,.27,-.09);
    else soft(c.sage,.10,.413,-.05,.206,.072,.17,-.18);
  }
  make('snow-rock',1.07,.51,g=>stone(g,true));
  make('star',.72,.73,({prism}) => {
    prism(c.brass,0,.345,0,star(.365,.169),.146);
    prism(c.sun,0,.359,.084,star(.263,.125),.025);
  },{lift:1.64});
  make('candle',.49,.98,({taper,soft,block}) => {
    taper(c.brass,0,.057,0,.246,.203,.108); taper(c.cream,0,.361,0,.144,.155,.612);
    soft(c.white,.106,.554,.092,.043,.118,.04);
    block(c.dark,0,.685,0,.027,.051,.029);
    soft(c.sun,0,.8,0,.065,.126,.068,-.23,'flame');
    soft('#fff0a7',0,.753,.018,.035,.059,.049,0,'flame');
  });

  function leafy({soft,taper}, tones) {
    taper(c.bark,0,.416,0,.155,.082,.828,8);
    soft(c.bark,-.117,.635,0,.056,.291,.061,.51);
    soft(c.bark,.13,.664,-.03,.052,.279,.066,-.61);
    for (const [i,[x,y,z,r]] of [[-.29,.89,.01,.29],[.24,.93,.10,.31],[0,1.1,-.13,.36],[-.07,1.07,.19,.284],[.36,1.09,-.12,.183],[-.30,1.14,-.07,.234],[.07,1.28,.024,.20]].entries()) {
      soft(tones[i%tones.length],x,y,z,r,r*.77,r*.85);
    }
  }
  make('cherry',1.18,1.48,g=>leafy(g,[c.pink,c.light,'#e292ad','#f9bfc5']));
  make('tulip',.60,.93,({soft,taper}) => {
    taper(c.moss,0,.335,0,.032,.028,.66,8);
    soft(c.sage,-.119,.278,0,.072,.255,.049,.55);
    soft(c.moss,.13,.316,.04,.057,.219,.043,-.73);
    for (const [x,y,z] of [[-.112,.708,0],[.106,.716,-.005],[0,.758,-.105],[0,.768,.073]]) soft(c.rose,x,y,z,.114,.159,.108,-x*2.2);
    soft(c.pink,-.032,.747,.117,.101,.13,.086,.15);
  });
  make('torii',1.1,1.03,({block,prism}) => {
    for (const x of [-.33,.33]) {
      block(c.rust,x,.464,0,.132,.92,.159);
      block(c.dark,x,.091,0,.167,.181,.188);
    }
    block(c.melon,0,.666,0,.91,.101,.107);
    prism(c.rust,0,.904,0,[[-.545,-.056],[.545,-.056],[.57,.072],[.453,.041],[-.453,.041],[-.57,.072]],.207);
    block(c.dark,0,.988,0,1.02,.057,.241);
    block(c.brass,0,.798,.097,.097,.16,.046);
  });
  make('dango',.51,.96,({taper,soft}) => {
    taper(c.wood,0,.472,0,.029,.022,.925,8);
    for (const [y,color] of [[.249,c.sage],[.49,c.cream],[.722,c.pink]]) soft(color,0,y,.01,.166,.142,.157);
  });
  make('butterfly',.91,.69,({soft}) => {
    for (const x of [-1,1]) {
      const motion=x<0?'wingLeft':'wingRight';
      soft(c.rose,x*.245,.432,0,.208,.214,.046,x*-.46,motion);
      soft(c.pink,x*.174,.234,0,.158,.145,.039,x*.37,motion);
      soft(c.cream,x*.276,.471,.037,.068,.075,.014,x*-.46,motion);
      soft(c.wood,x*.055,.59,0,.018,.103,.022,-x*.52);
    }
    soft(c.wood,0,.348,.02,.045,.212,.05);
  },{lift:1.15});

  make('palm',1.15,1.51,({soft,taper}) => {
    taper(c.wood,0,.559,0,.126,.073,1.13,9);
    for(let i=0;i<6;i++) taper(c.bark,0,.19+i*.143,0,.118-i*.009,.108-i*.008,.028,9);
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      soft(i%2?c.sage:c.moss,Math.cos(a)*.31,1.144+Math.sin(a)*.105,Math.sin(a)*.28,.286,.075,.182,Math.cos(a)*-.49);
    }
    for(const x of [-.075,.075]) soft(c.cocoa,x,1.037,.107,.079,.078,.074);
  });
  make('shell',.76,.54,({soft}) => {
    soft(c.pink,0,.202,0,.341,.189,.178);
    for(let i=-3;i<=3;i++) soft(i%2?c.light:c.cream,i*.078,.25-Math.abs(i)*.032,.092,.057,.225,.10,-i*.18);
    soft(c.rose,0,.08,.077,.194,.067,.115);
  });
  make('starfish',.77,.65,({prism,soft}) => {
    prism(c.melon,0,.292,0,star(.365,.145),.115);
    for(const [x,y] of star(.24,.11).filter((_,i)=>!(i%2))) soft(c.brass,x,.29+y,.062,.032,.036,.024);
    soft(c.clay,0,.29,.065,.071,.066,.038);
  });
  make('lighthouse',.69,1.48,({taper,block}) => {
    taper(c.deep,0,.063,0,.331,.297,.125);
    for(let i=0;i<5;i++) taper(i%2?c.rust:c.cream,0,.217+i*.16,0,.251-i*.019,.233-i*.019,.167);
    taper(c.ink,0,1.002,0,.231,.25,.077);
    taper(c.brass,0,1.156,0,.162,.162,.231,8);
    for(const x of [-.117,.117]) block(c.ink,x,1.162,.111,.031,.234,.034);
    taper(c.melon,0,1.358,0,.247,.022,.236,12);
    block(c.dark,0,.322,.236,.078,.148,.046);
  });
  make('sailboat',.92,1.09,({soft,block,prism}) => {
    soft(c.deep,0,.125,0,.461,.13,.217);
    soft(c.cream,0,.205,0,.405,.065,.18);
    block(c.wood,.058,.589,0,.047,.792,.054);
    prism(c.white,-.034,.617,0,[[-.39,-.32],[.052,-.32],[.052,.365]],.043);
    prism(c.melon,.104,.497,0,[[0,-.145],[.288,-.145],[0,.346]],.053);
    prism(c.brass,.13,.993,0,[[-.065,-.05],[.173,.036],[-.065,.096]],.037);
  });
  make('umbrella',1.03,1.11,({taper,prism}) => {
    taper(c.wood,0,.436,0,.039,.022,.869,8);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const b=(i+1)*Math.PI/4;
      // Each colored gore lies on the same canopy slope.
      const points = [[0,1.106,0],[.51*Math.cos(a),.758,.51*Math.sin(a)],[.51*Math.cos(b),.758,.51*Math.sin(b)]];
      prism(i%2?c.cream:c.melon,0,0,0,[],0,{panel:points});
    }
    taper(c.brass,0,1.073,0,.059,.031,.088);
  });
  make('float',.83,.28,({soft}) => {
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      soft(Math.floor(i/2)%2?c.cream:c.melon,Math.cos(a)*.298,.131,Math.sin(a)*.298,.117,.127,.117);
    }
  });
  make('watermelon',.80,.66,({prism,soft}) => {
    const wedge=[[-.399,-.218],[.397,-.218],[.35,-.033],[.23,.115],[0,.219],[-.23,.115],[-.35,-.033]];
    prism(c.moss,0,.25,0,wedge,.243);
    prism(c.pink,0,.266,.121,wedge.map(([x,y])=>[x*.88,y*.84]),.023);
    for(const [x,y] of [[-.21,.22],[-.097,.297],[.10,.293],[.219,.227],[0,.363]]) soft(c.dark,x,y,.147,.017,.027,.009,x*2);
  });

  make('maple',1.18,1.48,g=>leafy(g,['#e49b5c','#f6bc6b','#cf694b','#ec8b56']));
  make('mushroom',.79,.79,({soft,taper}) => {
    taper(c.cream,0,.28,0,.131,.088,.553);
    soft(c.rust,0,.511,0,.398,.252,.329);soft(c.rose,0,.515,.015,.326,.218,.294);
    for (const [x,y,z,r] of [[-.203,.595,.231,.068],[.148,.649,.209,.065],[.027,.568,.294,.047],[-.069,.737,.110,.056],[.25,.552,.175,.051]]) soft(c.cream,x,y,z,r,r*.52,r*.66);
  });
  make('pumpkin',.87,.74,({soft,taper}) => {
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      soft(i%2?'#e8a05d':'#d88849',Math.cos(a)*.157,.315,Math.sin(a)*.145,.269,.309,.232);
    }
    taper(c.moss,0,.619,0,.067,.044,.25,7);
  });
  make('stump',.78,.53,({taper,soft}) => {
    taper(c.bark,0,.23,0,.392,.309,.46,12);
    taper('#c59b6d',0,.455,0,.305,.307,.035);
    for (let i=0;i<5;i++) taper(i%2?'#c7a67d':'#ad8259',.012,.474+i*.002,.022,.257-i*.045,.257-i*.045,.01);
    soft(c.sage,-.2,.447,.178,.121,.043,.073);
  });

  make('house',1.04,1.23,({block,prism}) => {
    block(c.cream,0,.36,0,.812,.713,.675);
    prism(c.rust,0,.707,0,[[-.518,0],[.518,0],[0,.483]],.766);
    block(c.rust,.241,.963,-.153,.126,.403,.138);
    block(c.deep,.091,.202,.352,.192,.402,.052);
    block(c.moss,-.222,.42,.347,.192,.201,.043);
    block(c.sun,-.222,.425,.374,.142,.15,.019);
    block(c.wood,-.221,.336,.381,.204,.038,.065);
    block(c.deep,-.427,.422,.047,.047,.201,.233);
    block(c.sun,-.456,.427,.047,.018,.151,.175);
  },{top:.93});
  make('clock',.77,1.12,({block,soft,prism}) => {
    block(c.wood,0,.33,0,.449,.641,.24);block(c.brass,0,.575,.07,.171,.402,.172);
    soft(c.wood,0,.77,0,.37,.339,.162);soft(c.brass,0,.769,.113,.298,.274,.072);
    soft(c.cream,0,.77,.167,.259,.237,.042);
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      soft(c.wood,Math.cos(a)*.208,.77+Math.sin(a)*.189,.196,.015,.017,.012);
    }
    prism(c.ink,0,.766,.213,[[.01,-.022],[-.021,-.003],[-.03,.152],[0,.174],[.013,.028],[.119,.079],[.135,.045]],.019);
  });
  make('windmill',1.12,1.5,({taper,block,prism,soft}) => {
    taper(c.cream,0,.482,0,.365,.22,.96,8);
    taper(c.rust,0,1.029,0,.306,.026,.242,8);block(c.deep,0,.216,.345,.137,.352,.05);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+.36;
      const sail=[[.048,-.021],[.512,-.054],[.49,.096],[.11,.073]].map(([x,y])=>[Math.cos(a)*x-Math.sin(a)*y,Math.sin(a)*x+Math.cos(a)*y]);
      prism(i%2?c.brass:c.wood,0,.96,.357,sail,.034,'mill');
    }
    soft(c.deep,0,.96,.394,.078,.075,.049);
  });
  make('streetlamp',.57,1.34,({taper,block,soft}) => {
    taper(c.ink,0,.06,0,.201,.153,.12);
    taper(c.ink,0,.516,0,.058,.043,.956,8);
    taper(c.dark,0,.959,0,.122,.154,.089,6);
    taper(c.sun,0,1.108,0,.142,.164,.241,6);
    for(const x of [-1,1]) for(const z of [-1,1]) block(c.ink,x*.105,1.11,z*.082,.029,.234,.03);
    taper(c.dark,0,1.274,0,.207,.045,.128,6);
    soft(c.brass,0,1.338,0,.047,.04,.037);
  });
  make('bench',.99,.68,({block}) => {
    for (const x of [-.332,.332]) {
      for (const z of [-.142,.145]) block(c.ink,x,.164,z,.083,.33,.073);
      block(c.ink,x,.479,-.145,.055,.39,.07);
    }
    for(const z of [-.142,0,.142]) block(c.wood,0,.307,z,.97,.064,.126);
    for(const y of [.474,.596]) block(c.clay,0,y,-.165,.97,.082,.051);
  },{top:.48});
  make('fence',.98,.68,({block,prism}) => {
    for(const y of [.194,.398]) block(c.clay,0,y,0,.97,.065,.073);
    for(const x of [-.386,-.193,0,.193,.386]) prism(c.wood,x,.287,.047,[[-.046,-.287],[.046,-.287],[.046,.227],[0,.338],[-.046,.227]],.07);
  });
  make('bridge',1.13,.56,({block}) => {
    for(let i=0;i<9;i++) {
      const x=(i-4)*.119, y=.117+(1-(x/.51)**2)*.155;
      block(c.clay,x,y,0,.126,.12,.555);
      for(const z of [-.25,.25]) {
        block(c.rust,x,y+.229,z,.128,.054,.056);
        if(i%2===0) block(c.wood,x,y+.115,z,.046,.258,.053);
      }
    }
  },{top:.58});
  make('mailbox',.63,.90,({block,prism}) => {
    block(c.wood,0,.265,0,.102,.527,.114);
    prism(c.deep,0,.623,0,[[-.303,-.142],[.303,-.142],[.303,.025],[.266,.126],[.176,.177],[-.202,.177],[-.303,.079]],.292);
    block(c.ink,-.136,.642,.156,.226,.034,.035);
    block(c.melon,.20,.737,.175,.042,.265,.039);
    block(c.melon,.253,.847,.174,.139,.062,.039);
  });
  make('train',1.10,.84,({block,soft,taper}) => {
    block(c.ink,0,.188,0,1.067,.166,.44);
    soft(c.moss,-.184,.409,0,.337,.225,.246);
    block(c.deep,.253,.443,0,.335,.445,.413);
    block(c.sun,.263,.501,.219,.184,.156,.033);
    block(c.rust,.253,.666,0,.411,.098,.482);
    taper(c.ink,-.32,.674,0,.061,.096,.265,9);
    for(const z of [-.238,.238]) for(const x of [-.342,-.045,.294]) {
      soft(c.dark,x,.127,z,.126,.125,.047);
      soft(c.brass,x,.127,z*1.14,.061,.062,.028);
    }
  });
  make('car',.99,.62,({block,soft,prism}) => {
    soft(c.rose,0,.225,0,.488,.165,.25);
    prism(c.melon,.011,.366,0,[[-.34,-.068],[.34,-.068],[.217,.062],[.104,.174],[-.147,.174],[-.261,.1]],.382);
    prism(c.blue,0,.417,.203,[[-.227,-.033],[.243,-.033],[.11,.09],[-.122,.09]],.018);
    block(c.melon,0,.453,.217,.035,.135,.024);
    for(const z of [-.223,.223]) for(const x of [-.272,.27]) {
      soft(c.dark,x,.119,z,.119,.115,.051);
      soft(c.cream,x,.119,z*1.15,.052,.051,.025);
    }
    for(const z of [-.126,.126]) soft(c.sun,-.44,.255,z,.055,.053,.058);
  });

  make('mountain',1.23,1.38,({taper}) => {
    taper(c.deep,-.158,.595,-.04,.465,.008,1.188,6);
    taper(c.moss,.241,.439,.125,.389,.015,.878,6);
    taper(c.snow,-.158,1.031,-.04,.152,.006,.322,6);
    taper(c.snow,.241,.764,.125,.113,.014,.231,6);
  });
  make('rock',1.07,.51,g=>stone(g,false));
  make('pond',1.11,.28,({soft}) => {
    soft(c.sage,0,.079,0,.544,.083,.385);
    soft(c.blue,0,.123,.022,.463,.044,.318);
    soft(c.snow,-.073,.161,.035,.218,.009,.119);
    for(const [x,z] of [[-.304,.185],[.214,-.21],[.352,.109]]) soft(c.moss,x,.137,z,.081,.022,.056);
    soft(c.pink,.214,.187,-.21,.062,.052,.064);
  });
  make('cloud',1.06,.53,({soft}) => {
    for(const [x,y,z,rx,ry] of [[0,.199,0,.475,.16],[-.30,.256,0,.218,.174],[.20,.245,.005,.289,.197],[-.066,.329,-.04,.256,.203],[.095,.323,.13,.22,.171]]) soft(y>.29?c.white:c.snow,x,y,z,rx,ry,.181);
  },{lift:1.75});
  make('rainbow',1.14,.78,({prism,soft}) => {
    const colors=[c.rose,c.clay,c.sun,c.sage,c.blue,c.violet];
    for(let i=0;i<colors.length;i++) {
      const r=.514-i*.045, vertices=Array.from({length:17},(_,j)=>[Math.cos(j*Math.PI/16),Math.sin(j*Math.PI/16)]);
      const outer=vertices.map(([x,y])=>[x*r,y*r]);
      const inner=vertices.reverse().map(([x,y])=>[x*(r-.046),y*(r-.046)]);
      prism(colors[i],0,.176,0,[...outer,...inner],.112);
    }
    for(const x of [-.408,.408]) {
      soft(c.snow,x,.112,.025,.154,.104,.11);
      soft(c.white,x*.92,.17,.031,.087,.104,.087);
    }
  });
  make('balloon',.67,1.00,({soft,block,prism}) => {
    soft(c.melon,0,.667,0,.318,.326,.272);soft(c.rose,-.108,.703,.079,.18,.259,.198);
    soft(c.light,-.149,.774,.229,.035,.093,.036,.22);
    prism(c.melon,0,.335,0,[[-.068,-.059],[.068,-.059],[0,.066]],.078);
    block(c.wood,-.012,.164,0,.017,.273,.017);
  },{lift:1.32});
  make('heart',.74,.75,({prism}) => {
    prism(c.rose,0,.354,0,heart.map(([x,y])=>[x*.348,y*.349]),.139);
    prism(c.pink,0,.378,.074,heart.map(([x,y])=>[x*.253,y*.249]),.027);
  },{lift:1.47});

  function photo(record) {
    const ratio = record.width / record.height;
    const width = Math.max(.32, .95 * Math.min(1, ratio));
    const height = Math.max(.24, .96 * Math.min(1, 1 / ratio));
    return {...record, size:[Math.max(.51,width),height+.12], top:1, flying:false, shapes:[
      {form:'soft',color:'#8faab0',x:0,y:.045,z:0,rx:Math.max(.255,width*.39),ry:.046,rz:.174,tilt:0},
      {form:'photo',x:0,y:height/2+.085,z:0,w:width,h:height}
    ]};
  }

  return {assets,categories,photo};
})();
