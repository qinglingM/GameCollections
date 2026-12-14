'use strict';
const keys = 'arcade favorites featured moonpile intro play toy collection library search all recent random allGenres newest title new stacking about privacy terms noGames noSaved noRecent save unsave'.split(' ');
const translations={
 en:['Arcade','Favorites','Featured game','Moonpile','Stack a tower of ceramic moons.\nFind your moment and let each stone fall.','Play now','3D stacking game','Collection','Game library','Search games','All games','Recently played','Surprise me','All genres','Newest first','Title A–Z','New','Stacking','About','Privacy','Terms','No games match this search.','Tap the heart on a game to save it here.','Play a game and it will appear here.','Save','Remove from favorites'],
 zh:['游戏库','我的收藏','本期精选','月石叠叠','把大小各异的月石叠成一座塔。\n看准时机，轻轻松手。','开始游玩','3D 堆叠游戏','作品集','游戏库','搜索游戏','全部游戏','最近游玩','随机玩一款','全部类型','最新发布','按名称','新作','堆叠','关于','隐私','使用条款','没有找到符合条件的游戏。','点游戏封面上的爱心，就能在这里找到它。','玩过的游戏会出现在这里。','收藏','取消收藏'],
 ja:['ゲーム','お気に入り','おすすめ','月石タワー','陶器の月石を高く積み上げよう。\nタイミングを合わせて石を落とそう。','遊ぶ','3D 積み上げ','作品集','ゲーム一覧','ゲームを検索','すべて','最近遊んだ','おまかせ','全ジャンル','新着順','名前順','新作','積み上げ','概要','プライバシー','利用規約','一致するゲームはありません。','ハートでお気に入りに追加できます。','遊んだゲームがここに表示されます。','保存','お気に入りから削除'],
 ko:['게임','즐겨찾기','추천 게임','달돌 쌓기','도자기 달돌을 높이 쌓아 보세요.\n때를 맞춰 돌을 놓으세요.','플레이','3D 쌓기 게임','컬렉션','게임 모음','게임 검색','전체','최근 플레이','무작위 게임','모든 장르','최신순','이름순','신작','쌓기','소개','개인정보','이용약관','일치하는 게임이 없습니다.','하트를 눌러 게임을 저장하세요.','플레이한 게임이 여기에 표시됩니다.','저장','즐겨찾기 해제'],
 th:['เกม','รายการโปรด','เกมแนะนำ','กองหินจันทร์','ซ้อนหินจันทร์เซรามิกให้เป็นหอคอย\nจับจังหวะแล้วปล่อยหินลงมา','เล่นเลย','เกมเรียงหิน 3 มิติ','คอลเลกชัน','คลังเกม','ค้นหาเกม','ทั้งหมด','เล่นล่าสุด','สุ่มเกม','ทุกประเภท','ใหม่ล่าสุด','ตามชื่อ','ใหม่','เรียงซ้อน','เกี่ยวกับ','ความเป็นส่วนตัว','ข้อกำหนด','ไม่พบเกมที่ตรงกัน','แตะหัวใจเพื่อบันทึกเกมที่นี่','เกมที่เล่นจะแสดงที่นี่','บันทึก','เลิกบันทึก']
};
const washWords={en:["Piglet Spa","A white piglet buried in mud.\nTurn and rinse to reveal its creamy white coat.","Wash & unwind"],zh:["猪猪洗澡","一只浑身裹着厚泥的小白猪。\n顺着水流，看白白的肚皮露出来。","冲洗解压"],ja:["こぶたスパ","くるりと回して、泥まみれの白いこぶたをピカピカに。","水洗い"],ko:["아기 돼지 목욕","진흙투성이 하얀 아기 돼지를 구석구석 씻어 주세요.","물놀이"],th:["สปาลูกหมู","หมุนลูกหมูสีขาวแล้วล้างโคลนออกให้ทั่วตัว","ล้างโคลน"]};
const timingWords = { en:'Timing', zh:'时机挑战', ja:'タイミング', ko:'타이밍', th:'จับจังหวะ' };
const physicsWords = { en:'Physics', zh:'物理挑战', ja:'物理チャレンジ', ko:'물리 도전', th:'ฟิสิกส์' };
const numberWords = { en:'Numbers', zh:'数字竞赛', ja:'数字対戦', ko:'숫자 대전', th:'เกมตัวเลข' };
const creativeWords = { en:'Creative', zh:'自由创作', ja:'創作', ko:'창작', th:'สร้างสรรค์' };
window.word = key => key === 'creative' ? creativeWords[Orbit.lang] : key === 'numbers' ? numberWords[Orbit.lang] : key === 'physics' ? physicsWords[Orbit.lang] : key === 'timing' ? timingWords[Orbit.lang] : washWords[Orbit.lang][["pigwash","washIntro","washing"].indexOf(key)] ?? translations[Orbit.lang][keys.indexOf(key)] ?? key;
