'use strict';

const GlobeWords = (() => {
  const keys = ('title back deck soundOn soundOff language help close stage materials tools terrain weather clear confirm share ' +
    'addPhoto photoTitle dropGuide dragHint shortHint selected spin scale lift remove full photoFull photoTemporary photoError ' +
    'saved shareError cleared choose importHint motion motionOn motionUnavailable helpAdd helpEdit helpShake helpView helpKeys ' +
    'helpPhoto helpShare helpMotion canvasError').split(' ');
  const copy = {
    en:[
      'Snow Globe','Game library','Make a little world under glass.','Sound on','Sound off','Language','Controls','Close',
      'Snow globe workbench','Materials','Scene tools','Ground','Flurry','Clear','Tap again to clear','Share',
      'Import an image','Custom image','Drag a miniature into the globe','Drag the glass to shake · Drag outside to turn','Glass to shake · Outside to turn','Selected',
      'Rotate','Resize','Height','Remove','The globe holds up to 30 pieces.','You can import up to 5 images.','This image is available for this visit. Browser storage is full.',
      'This image could not be opened.','PNG downloaded','The picture could not be shared.','All pieces cleared','Choose a miniature',
      'Add up to five images. Hold a thumbnail to remove it and all its copies.','Enable phone motion','Phone motion enabled','Phone motion is unavailable. Drag the glass to shake it.',
      'Tap a miniature for automatic placement or drag it into the globe. Move it onto another piece to stack it.',
      'Select a piece to rotate, resize or remove it. The up/down handle raises floating pieces. Drag a piece outside the globe to remove it.',
      'Drag empty glass or the base to shake the flurry. On a supported phone, enable motion below to shake and tilt.',
      'Drag the background to orbit. Scroll or pinch to zoom the view. With a piece selected, scroll to resize it. Pinch and twist on a piece to resize and turn it.',
      'Q / E or Shift + scroll turns a selected piece. Delete removes it. Esc deselects it.',
      'Import one image at a time under Images. Hold an imported thumbnail to remove the image and its copies.',
      'Share saves a square PNG. On desktop it also opens the X composer. Add your downloaded picture to the post there.',
      'Use the on-screen gestures whenever motion access is unavailable.',
      'The globe needs a browser with canvas support.'
    ],
    ja:[
      'スノードーム','ゲーム一覧','ガラスの中に、小さな世界を。','音あり','音なし','言語','操作方法','閉じる',
      'スノードーム工房','素材','シーンの操作','地面','舞うもの','全消去','もう一度押して全消去','共有',
      '画像を読み込む','自分の画像','素材をドームにドラッグ','ガラスをドラッグで振る・外側をドラッグで回す','内側で振る・外側で回す','選択中',
      '回転','大きさ','高さ','削除','ドームに置けるのは30個までです。','画像は5枚まで読み込めます。','保存容量が足りないため、この画像は今回だけ使えます。',
      '画像を開けませんでした。','PNGをダウンロードしました','画像を共有できませんでした。','小物をすべて消去しました','小物を選ぶ',
      '画像は5枚まで追加できます。長押しで画像とすべての複製を削除します。','端末の動きを有効にする','端末の動きが有効です','端末の動きを使えません。ガラスをドラッグして振れます。',
      '素材をタップすると自動配置。ドラッグでも置けます。他の小物の上に載せると重なります。',
      '小物を選ぶと回転・拡縮・削除ができます。浮く素材は上下ハンドルで高さを調整できます。ドームの外にドラッグして離すと削除します。',
      '空いているガラスや台座をドラッグして振ります。対応端末では下のボタンで動きを有効にできます。',
      '背景をドラッグして視点を回します。スクロールやピンチでズーム。小物を選択中にスクロールすると拡縮します。小物をピンチしてひねると拡縮・回転できます。',
      'Q / E または Shift＋スクロールで回転。Delete で削除、Esc で選択解除。',
      '「画像」から一枚ずつ読み込みます。長押しで画像とその複製を削除します。',
      '共有で正方形のPNGを保存します。PCではXの投稿画面も開きます。ダウンロードした画像を投稿に添付してください。',
      '端末の動きを使えない場合も画面のドラッグで振れます。',
      'Canvasに対応したブラウザーが必要です。'
    ],
    ko:[
      '스노 글로브','게임 목록','유리 안에 작은 세상을 만들어 보세요.','소리 켜짐','소리 꺼짐','언어','조작 방법','닫기',
      '스노 글로브 작업대','소재','장면 도구','바닥','흩날림','모두 지우기','한 번 더 눌러 지우기','공유',
      '이미지 가져오기','내 이미지','소재를 유리구 안으로 끌어 넣으세요','유리를 끌어 흔들기 · 바깥을 끌어 회전','유리에서 흔들기 · 바깥에서 회전','선택됨',
      '회전','크기','높이','삭제','장식은 30개까지 놓을 수 있어요.','이미지는 5개까지 가져올 수 있어요.','저장 공간이 부족해 이 이미지는 이번 방문에서만 사용할 수 있어요.',
      '이미지를 열 수 없어요.','PNG를 다운로드했어요','이미지를 공유할 수 없어요.','장식을 모두 지웠어요','장식 선택',
      '이미지는 5개까지 추가할 수 있어요. 길게 누르면 이미지와 모든 복사본이 지워져요.','기기 움직임 켜기','기기 움직임이 켜졌어요','기기 움직임을 사용할 수 없어요. 유리를 끌어 흔들 수 있어요.',
      '소재를 누르면 자동으로 배치돼요. 끌어서 넣을 수도 있어요. 다른 장식 위에 놓으면 쌓을 수 있어요.',
      '장식을 선택하면 돌리거나 크기를 바꾸거나 지울 수 있어요. 높이 손잡이로 떠 있는 장식을 움직이세요. 유리구 밖으로 끌어서 놓으면 지워져요.',
      '빈 유리나 받침을 끌어 흔드세요. 지원 기기는 아래 버튼으로 흔들기와 기울이기를 켤 수 있어요.',
      '배경을 끌어 시점을 돌려요. 스크롤이나 두 손가락으로 확대해요. 장식을 선택하고 스크롤하면 크기가 바뀌어요. 장식에 두 손가락을 대고 오므리거나 비틀 수도 있어요.',
      'Q / E 또는 Shift와 스크롤로 돌려요. Delete로 지우고 Esc로 선택을 해제해요.',
      '이미지에서 한 장씩 가져오세요. 길게 누르면 이미지와 복사본이 지워져요.',
      '공유하면 정사각형 PNG가 저장돼요. 데스크톱에서는 X 작성 화면도 열려요. 다운로드한 이미지를 글에 첨부하세요.',
      '기기 움직임을 쓸 수 없어도 화면을 끌어 흔들 수 있어요.',
      'Canvas를 지원하는 브라우저가 필요해요.'
    ],
    th:[
      'ลูกแก้วหิมะ','คลังเกม','สร้างโลกใบเล็กในลูกแก้ว','เปิดเสียง','ปิดเสียง','ภาษา','วิธีเล่น','ปิด',
      'โต๊ะจัดลูกแก้วหิมะ','ของตกแต่ง','เครื่องมือฉาก','พื้น','เอฟเฟกต์โปรย','ล้างทั้งหมด','แตะอีกครั้งเพื่อล้าง','แชร์',
      'นำเข้ารูปภาพ','รูปของฉัน','ลากของตกแต่งเข้าไปในลูกแก้ว','ลากลูกแก้วเพื่อเขย่า · ลากด้านนอกเพื่อหมุน','ด้านในเขย่า · ด้านนอกหมุน','เลือกแล้ว',
      'หมุน','ปรับขนาด','ความสูง','ลบ','วางของตกแต่งได้สูงสุด 30 ชิ้น','นำเข้ารูปได้สูงสุด 5 รูป','พื้นที่จัดเก็บเต็ม รูปนี้ใช้ได้ในครั้งนี้เท่านั้น',
      'เปิดรูปนี้ไม่ได้','ดาวน์โหลด PNG แล้ว','แชร์รูปไม่ได้','ล้างของตกแต่งแล้ว','เลือกของตกแต่ง',
      'เพิ่มได้ห้ารูป กดรูปค้างเพื่อลบรูปและสำเนาทั้งหมด','เปิดใช้การเคลื่อนไหวของเครื่อง','เปิดใช้การเคลื่อนไหวแล้ว','ใช้การเคลื่อนไหวของเครื่องไม่ได้ ลากลูกแก้วเพื่อเขย่าได้',
      'แตะของตกแต่งเพื่อวางอัตโนมัติ หรือลากเข้าไปในลูกแก้ว วางบนของชิ้นอื่นเพื่อซ้อนกัน',
      'เลือกของตกแต่งเพื่อหมุน ปรับขนาด หรือลบ ใช้ที่จับขึ้นลงเพื่อปรับความสูงของชิ้นที่ลอย ลากออกนอกลูกแก้วแล้วปล่อยเพื่อลบ',
      'ลากพื้นที่ว่างบนลูกแก้วหรือฐานเพื่อเขย่า หากอุปกรณ์รองรับ เปิดการเคลื่อนไหวด้วยปุ่มด้านล่าง',
      'ลากฉากหลังเพื่อหมุนมุมมอง เลื่อนล้อหรือจีบสองนิ้วเพื่อซูม เมื่อเลือกของตกแต่ง เลื่อนล้อเพื่อปรับขนาด หรือจีบและบิดสองนิ้วบนชิ้นนั้น',
      'ใช้ Q / E หรือ Shift พร้อมล้อเพื่อหมุน ใช้ Delete เพื่อลบ และ Esc เพื่อยกเลิกการเลือก',
      'นำเข้าทีละรูปในหมวดรูปภาพ กดรูปค้างเพื่อลบรูปและสำเนา',
      'ปุ่มแชร์บันทึก PNG สี่เหลี่ยม บนคอมพิวเตอร์จะเปิดหน้าสร้างโพสต์ X ด้วย แนบรูปที่ดาวน์โหลดในโพสต์',
      'หากใช้การเคลื่อนไหวของเครื่องไม่ได้ ยังลากหน้าจอเพื่อเขย่าได้',
      'ต้องใช้เบราว์เซอร์ที่รองรับ Canvas'
    ]
  };
  const categories = {
    en:['Animals','Winter','Spring','Summer','Autumn','Town','Nature','Images'],
    ja:['動物','冬','春','夏','秋','街','自然','画像'],
    ko:['동물','겨울','봄','여름','가을','마을','자연','이미지'],
    th:['สัตว์','ฤดูหนาว','ฤดูใบไม้ผลิ','ฤดูร้อน','ฤดูใบไม้ร่วง','เมือง','ธรรมชาติ','รูปภาพ']
  };
  const ground = {
    en:['Snow','Meadow','Beach','Autumn'],ja:['雪','草地','砂浜','秋の地面'],ko:['눈밭','풀밭','해변','가을 땅'],th:['หิมะ','ทุ่งหญ้า','ชายหาด','พื้นฤดูใบไม้ร่วง']
  };
  const effect = {
    en:['Snowflakes','Petals','Gold flakes','Hearts','Maple leaves'],ja:['雪','花びら','金のきらめき','ハート','紅葉'],
    ko:['눈송이','꽃잎','금빛 반짝이','하트','단풍잎'],th:['เกล็ดหิมะ','กลีบดอกไม้','ประกายทอง','หัวใจ','ใบเมเปิล']
  };
  const names = {
    en:'Cat|Sleeping cat|Dog|Rabbit|Bear|Penguin|Reindeer|Duck|Bird|Crab|Fir tree|Snowman|Gift|Igloo|Sled|Snowy rock|Star|Candle|Cherry blossom|Tulip|Torii|Dango|Butterfly|Palm|Seashell|Starfish|Lighthouse|Sailboat|Parasol|Pool float|Watermelon|Maple tree|Mushroom|Pumpkin|Tree stump|House|Clock|Windmill|Streetlamp|Bench|Fence|Bridge|Mailbox|Train|Car|Mountain|Rock|Pond|Cloud|Rainbow|Balloon|Heart',
    ja:'ネコ|ねむるネコ|イヌ|ウサギ|クマ|ペンギン|トナカイ|アヒル|小鳥|カニ|クリスマスツリー|雪だるま|プレゼント|イグルー|そり|雪の岩|星|ろうそく|桜|チューリップ|鳥居|団子|チョウ|ヤシの木|貝殻|ヒトデ|灯台|ヨット|パラソル|浮き輪|スイカ|カエデ|キノコ|カボチャ|切り株|家|時計|風車|街灯|ベンチ|柵|橋|郵便ポスト|列車|車|山|岩|池|雲|虹|風船|ハート',
    ko:'고양이|자는 고양이|개|토끼|곰|펭귄|순록|오리|작은 새|게|크리스마스트리|눈사람|선물|이글루|썰매|눈 덮인 바위|별|양초|벚나무|튤립|도리이|당고|나비|야자수|조개껍데기|불가사리|등대|돛단배|파라솔|튜브|수박|단풍나무|버섯|호박|그루터기|집|시계|풍차|가로등|벤치|울타리|다리|우체통|기차|자동차|산|바위|연못|구름|무지개|풍선|하트',
    th:'แมว|แมวนอน|สุนัข|กระต่าย|หมี|เพนกวิน|เรนเดียร์|เป็ด|นกน้อย|ปู|ต้นคริสต์มาส|ตุ๊กตาหิมะ|ของขวัญ|อิกลู|เลื่อนหิมะ|หินคลุมหิมะ|ดาว|เทียน|ต้นซากุระ|ทิวลิป|เสาโทริอิ|ดังโงะ|ผีเสื้อ|ต้นปาล์ม|เปลือกหอย|ดาวทะเล|ประภาคาร|เรือใบ|ร่มชายหาด|ห่วงยาง|แตงโม|ต้นเมเปิล|เห็ด|ฟักทอง|ตอไม้|บ้าน|นาฬิกา|กังหันลม|โคมไฟถนน|ม้านั่ง|รั้ว|สะพาน|ตู้ไปรษณีย์|รถไฟ|รถยนต์|ภูเขา|หิน|บ่อน้ำ|เมฆ|สายรุ้ง|ลูกโป่ง|หัวใจ'
  };
  const order=GlobeModels.categories.flat();
  for (const lang of Object.keys(copy)) {
    copy[lang]=Object.fromEntries(keys.map((key,i)=>[key,copy[lang][i]]));
    const labels=names[lang].split('|');
    names[lang]=Object.fromEntries(order.map((id,i)=>[id,labels[i]]));
  }
  return {copy,categories,ground,effect,names};
})();
