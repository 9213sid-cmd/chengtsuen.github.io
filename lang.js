// 多語言，街區和作品內頁共用。沒選過就是原本的中英文版面，再點一次選中的語言也會回到原本。內頁的論述在 works/text/，由 tools/pages.py 產生
{
  const LANGS={en:'English','zh-Hant':'繁體中文','zh-Hans':'简体中文',ja:'日本語',ko:'한국어',es:'Español'}, ORDER=Object.keys(LANGS);
  const FONT={'zh-Hans':'SC',ja:'JP',ko:'KR'};
  // 每列依 ORDER 排，0＝維持原文
  const TEXT={
    // 提示文字，鍵就是原文
    '選單':['Menu',0,'菜单','メニュー','메뉴','Menú'],'語言':['Language',0,'语言','言語','언어','Idioma'],'關閉':['Close',0,'关闭','閉じる','닫기','Cerrar'],'上一張':['Previous image',0,'上一张','前の画像','이전 이미지','Imagen anterior'],'下一張':['Next image',0,'下一张','次の画像','다음 이미지','Imagen siguiente'],
    '時間與天氣':['Time and weather',0,'时间与天气','時刻と天気','시간과 날씨','Hora y tiempo'],'時間':['Time',0,'时间','時刻','시간','Hora'],'天氣':['Weather',0,'天气','天気','날씨','Tiempo'],
    '晴':['Clear',0,0,'晴れ','맑음','Despejado'],'陰':['Cloudy',0,'阴','曇り','흐림','Nublado'],'雨':['Rain',0,0,0,'비','Lluvia'],'霧':['Fog',0,'雾',0,'안개','Niebla'],
    '港口碼頭':['Harbour pier',0,'港口码头','港の桟橋','항구 선착장','Muelle del puerto'],'東嶼坪嶼碼頭':['Dongyupingyu pier',0,'东屿坪屿码头','東嶼坪嶼の桟橋','둥위핑위 선착장','Muelle de Dongyupingyu'],'涼亭與街角碼頭':['Pavilion and Corner pier',0,'凉亭与街角码头','あずまやと街角の桟橋','정자와 거리 모퉁이 선착장','Muelle del pabellón y la esquina'],'離島碼頭':['Islet pier',0,'离岛码头','離島の桟橋','섬 선착장','Muelle del islote'],
    '播放':['Play',0,0,'再生','재생','Reproducir'],'暫停':['Pause',0,'暂停','一時停止','일시정지','Pausar'],'播放音樂':['Play music',0,'播放音乐','音楽を再生','음악 켜기','Poner música'],'往下看':['Scroll down',0,'往下看','下へスクロール','아래로 스크롤','Desplazar hacia abajo'],
    '關掉音樂':['Turn off music',0,'关掉音乐','音楽を止める','음악 끄기','Quitar la música'],
    '看全部':['Show all',0,0,'全体を表示','전체 보기','Ver todo'],'放大':['Zoom in',0,0,'拡大','확대','Acercar'],'縮小':['Zoom out',0,'缩小',0,'축소','Alejar'],
    '拆開方塊':['Separate the blocks',0,'拆开方块','ブロックを離す','블록 떼어 놓기','Separar los bloques'],'拼成一條街':['Join into one street',0,'拼成一条街','一本の通りにつなげる','한 거리로 잇기','Unir en una calle'],
    '小地圖':['Map',0,'小地图','ミニマップ','미니맵','Minimapa'],'回到主頁':['Home',0,'回到主页','ホームへ戻る','홈으로','Volver al inicio'],'回到街區':['Back to the street',0,'回到街区','街区に戻る','거리로 돌아가기','Volver a la calle'],'鄭祖恩，回到街區':['CHENG, TSU-EN, back to the street',0,'郑祖恩，回到街区','鄭祖恩、街区に戻る','鄭祖恩, 거리로 돌아가기','CHENG, TSU-EN, volver a la calle'],'其他作品':['Other works',0,0,'ほかの作品','다른 작품','Otras obras'],
    '載入中…':['Loading…',0,'载入中…','読み込み中…','불러오는 중…','Cargando…'],
    // 團隊作品裡自己負責的部分（沒有內頁的兩件；有內頁的寫在 tools/pages.py）
    '我負責建築設計、3D 建模和渲染':['My part: architectural design, 3D modelling and rendering',0,'我负责建筑设计、3D 建模和渲染','担当：建築設計、3D モデリング、レンダリング','담당: 건축 설계, 3D 모델링, 렌더링','Mi parte: diseño arquitectónico, modelado 3D y renders'],
    '我負責設計發想、3D 建模和渲染':['My part: concept, 3D modelling and rendering',0,'我负责设计发想、3D 建模和渲染','担当：コンセプト、3D モデリング、レンダリング','담당: 콘셉트, 3D 모델링, 렌더링','Mi parte: concepto, modelado 3D y renders'],
    // 瀏覽統計（stat.js）
    'Visits are counted with Google Analytics.':[0,'用 Google Analytics 統計瀏覽次數。','用 Google Analytics 统计浏览次数。','Google Analytics で訪問数を数えています。','Google Analytics로 방문 수를 셉니다.','Las visitas se cuentan con Google Analytics.'],
    'How Google uses this data':[0,'Google 如何使用這些資料','Google 如何使用这些数据','Google によるデータの利用','Google의 데이터 사용 방식','Cómo usa Google estos datos'],
    'Turn off':[0,'關掉','关掉','オフにする','끄기','Desactivar'],'Turn on':[0,'打開','打开','オンにする','켜기','Activar'],
    'May this site use Google cookies to count visits?':[0,'可以用 Google 的 cookie 統計瀏覽次數嗎？','可以用 Google 的 cookie 统计浏览次数吗？','訪問数を数えるために Google の Cookie を使ってもよいですか。','방문 수를 세기 위해 Google 쿠키를 사용해도 될까요?','¿Puede este sitio usar cookies de Google para contar las visitas?'],
    'Yes':[0,'可以','可以','はい','예','Sí'],'No':[0,'不要','不要','いいえ','아니요',0],
    // 進入角色後的操作說明
    '搭乘':['Boarding',0,0,'乗り降り','탑승','Embarque'],'上車':['Ride',0,'上车','乗る','타기','Montar'],'下車':['Get off',0,'下车','降りる','내리기','Bajar'],'玩遊戲':['Play the game',0,'玩游戏','ゲームで遊ぶ','게임하기','Jugar'],'看這件作品':['View this work',0,'看这件作品','この作品を見る','이 작품 보기','Ver esta obra'],'White Model':[0,'白模','白模','白模型','화이트 모델','Maqueta blanca'],'腳踏車租借點':['Bike rental',0,'自行车租借点','レンタサイクル','자전거 대여소','Alquiler de bicicletas'],'上船':['Board',0,0,'乗船','승선','Embarcar'],'下船':['Get off',0,0,0,'하선','Desembarcar'],'本島':['Main island',0,'本岛',0,'본섬','Isla principal'],
    keys:['<span><b>WASD</b> walk</span><span><b>Mouse</b> look</span><span><b>Shift</b> run</span><span><b>Space</b> jump</span><span><b>Wheel</b> zoom</span><span class="tab"><b>Tab</b> switch view</span><span><b>Enter</b> open work</span>',0,'<span><b>WASD</b> 走路</span><span><b>鼠标</b> 转视角</span><span><b>Shift</b> 跑</span><span><b>空格键</b> 跳</span><span><b>滚轮</b> 远近</span><span class="tab"><b>Tab</b> 换视角</span><span><b>Enter</b> 看作品</span>','<span><b>WASD</b> 歩く</span><span><b>マウス</b> 視点</span><span><b>Shift</b> 走る</span><span><b>スペース</b> ジャンプ</span><span><b>ホイール</b> 遠近</span><span class="tab"><b>Tab</b> 視点切替</span><span><b>Enter</b> 作品を見る</span>','<span><b>WASD</b> 걷기</span><span><b>마우스</b> 시점</span><span><b>Shift</b> 달리기</span><span><b>스페이스</b> 점프</span><span><b>휠</b> 거리</span><span class="tab"><b>Tab</b> 시점 전환</span><span><b>Enter</b> 작품 보기</span>','<span><b>WASD</b> andar</span><span><b>Ratón</b> mirar</span><span><b>Shift</b> correr</span><span><b>Espacio</b> saltar</span><span><b>Rueda</b> zoom</span><span class="tab"><b>Tab</b> cambiar vista</span><span><b>Enter</b> ver la obra</span>'],
    esc:['<span><b>Hold Ctrl</b> show the cursor</span><span><b>Esc</b> back to overview</span>',0,'<span><b>按住 Ctrl</b> 显示光标</span><span><b>Esc</b> 回到全景</span>','<span><b>Ctrl 長押し</b> カーソルを表示</span><span><b>Esc</b> 全体に戻る</span>','<span><b>Ctrl 누르고 있기</b> 커서 표시</span><span><b>Esc</b> 전체 보기</span>','<span><b>Mantén Ctrl</b> mostrar el cursor</span><span><b>Esc</b> volver a la vista general</span>'],
    free:['<span><b>Click the view</b> keep playing</span><span><b>Esc</b> back to overview</span>',0,'<span><b>点一下画面</b> 继续操控</span><span><b>Esc</b> 回到全景</span>','<span><b>画面をクリック</b> 操作を続ける</span><span><b>Esc</b> 全体に戻る</span>','<span><b>화면 클릭</b> 계속 조작</span><span><b>Esc</b> 전체 보기</span>','<span><b>Clic en la vista</b> seguir</span><span><b>Esc</b> volver a la vista general</span>'],
    thumb:['<span><b>Drag left side</b> walk</span><span><b>Swipe right side</b> look</span><span><b>Tap the ground</b> go there</span>',0,'<span><b>左边拖动</b> 走路</span><span><b>右边滑动</b> 转视角</span><span><b>点地面</b> 走过去</span>','<span><b>左側でドラッグ</b> 歩く</span><span><b>右側でスワイプ</b> 視点</span><span><b>地面をタップ</b> そこへ歩く</span>','<span><b>화면 왼쪽 드래그</b> 걷기</span><span><b>화면 오른쪽 밀기</b> 시점</span><span><b>바닥 탭</b> 그곳으로 걷기</span>','<span><b>Arrastra en el lado izquierdo</b> andar</span><span><b>Desliza en el lado derecho</b> mirar</span><span><b>Toca el suelo</b> ir allí</span>'],
    // 學期
    '一上':['Y1 S1',0,0,'1年前期','1-1','1.º S1'],'一下':['Y1 S2',0,0,'1年後期','1-2','1.º S2'],'二上':['Y2 S1',0,0,'2年前期','2-1','2.º S1'],'二下':['Y2 S2',0,0,'2年後期','2-2','2.º S2'],'三上':['Y3 S1',0,0,'3年前期','3-1','3.º S1'],'四上':['Y4 S1',0,0,'4年前期','4-1','4.º S1'],
    // 節日，原文是英文
    plain:[0,'平常','平日','ふだん','평상시','Día normal'],xmas:[0,'聖誕節','圣诞节','クリスマス','크리스마스','Navidad'],eve:[0,'跨年','跨年','年越し','새해맞이','Nochevieja'],cny:[0,'農曆新年','农历新年','旧正月','설날','Año Nuevo Lunar'],
    yuan:[0,'元宵節','元宵节','元宵節','정월대보름','Faroles'],mazu:[0,'媽祖誕辰','妈祖诞辰','媽祖生誕祭','마조 탄신일','Natalicio de Mazu'],grad:[0,'畢業季','毕业季','卒業シーズン','졸업 시즌','Graduación'],duan:[0,'端午節','端午节','端午節','단오절','Barcos Dragón'],
    qixi:[0,'七夕','七夕','七夕','칠석',0],pudu:[0,'中元節','中元节','中元節','중원절','Fantasmas'],moon:[0,'中秋節','中秋节','中秋節','중추절','Medio Otoño'],kong:[0,'孔子誕辰','孔子诞辰','孔子生誕祭','공자 탄신일','Día de Confucio'],hallow:[0,'萬聖節','万圣节','ハロウィン','핼러윈',0],
    // 案名的譯名（使用者 2026-12-27 要求全部補齊）：小島左下角、圖片牆、選單、座標、內頁開頭都用這份。大標題本身不換；0＝和大標題或英文小標題一樣，不重複
    '孤城':['Lone City',0,'孤独之城','孤立した城','외로운 성','Ciudad solitaria'],'从眾':['Following the Crowd',0,'从众','衆に従う','군중을 따르다','Seguir a la multitud'],'馬桶刷':[0,0,'马桶刷','トイレブラシ','변기 솔','Escobilla de baño'],
    '有風的地方':['Where the Wind Is',0,'有风的地方','風のある場所','바람이 있는 곳','Donde hay viento'],'壁上觀':['Watching from the Wall',0,'壁上观','高みの見物','강 건너 불구경','Ver los toros desde la barrera'],'ΑΓΚΩΝ':['Elbow','手肘','手肘','肘','팔꿈치','Codo'],
    'JELLY BOB':[0,'果凍鮑伯','果冻鲍勃','ジェリー・ボブ','젤리 밥',0],'嶼見前山':['Meeting the Front Hill',0,'屿见前山','島で出会う前の山','섬에서 만난 앞산','Encuentro con la colina'],'棟如森與商':['Forest Building and Business',0,'栋如森与商','森のような建築とビジネス','숲을 닮은 건물과 비즈니스','Edificio-bosque y negocios'],
    '零碳單元':['Zero-Carbon Unit',0,'零碳单元','ゼロカーボンユニット','탄소 제로 유닛','Unidad de carbono cero'],'街角':['Street Corner',0,'街道转角','まちかど','길모퉁이','La esquina'],
    // 帶路的動物
    '安平劍獅':[0,0,'安平剑狮','安平の剣獅','칼을 문 안핑 사자','León de la espada'],'台灣黑狗':[0,0,'台湾黑狗','台湾犬','대만 검둥개','Perro de Formosa'],'橘貓':[0,0,'橘猫','茶トラ猫','치즈 고양이','Gato naranja'],'老鼠':[0,0,'老鼠','ネズミ','쥐','Ratón'],
    // 名片
    cv:[0,'對我而言，設計的價值不僅在於提出創意，更在於把概念一步步落地，成為真實世界能接納與使用的空間。我善於自學，希望在一次次的嘗試中，找到設計與工程之間的平衡。',
      '对我而言，设计的价值不仅在于提出创意，更在于把概念一步步落地，成为真实世界能接纳与使用的空间。我善于自学，希望在一次次的尝试中，找到设计与工程之间的平衡。',
      '私にとって設計の価値は、アイデアを出すことだけでなく、コンセプトを一歩ずつ形にし、現実の世界に受け入れられ、使われる空間にすることにあります。独学を得意とし、試みを重ねるなかで、設計とエンジニアリングのバランスを見つけたいと考えています。',
      '저에게 설계의 가치는 아이디어를 내는 데 그치지 않고, 개념을 한 걸음씩 구체화해 현실 세계가 받아들이고 사용할 수 있는 공간으로 만드는 데 있습니다. 스스로 배우는 데 익숙하며, 거듭된 시도 속에서 설계와 공학 사이의 균형을 찾고자 합니다.',
      'Para mí, el valor del diseño no está solo en la creatividad, sino en llevar los conceptos, paso a paso, a espacios tangibles que el mundo real pueda acoger y utilizar. Aprendo con facilidad por mi cuenta y, en cada intento, busco el equilibrio entre el diseño y la ingeniería.'],
    edu1:['National Cheng Kung University, Architecture (Engineering)',0,'成功大学 建筑学系工程组','国立成功大学 建築学科 工学コース','국립성공대학교 건축학과 공학 전공','Universidad Nacional Cheng Kung, Arquitectura (Ingeniería)'],
    edu2:['National Cheng Kung University, Urban Planning',0,'成功大学 都市计划学系','国立成功大学 都市計画学科','국립성공대학교 도시계획학과','Universidad Nacional Cheng Kung, Urbanismo'],
    edu3:['National Changhua Senior High School, Math and Science',0,'国立彰化高级中学 数理实验班','国立彰化高級中学 数理実験クラス','국립창화고등학교 수리실험반','Instituto Nacional de Changhua, ciencias y matemáticas'],
    exp1:['AS. studio',0,'原型结构','AS. studio','AS. studio','AS. studio']
  };
  const root=document.documentElement, first=new Map(), read=()=>{try{const k=localStorage.lang; return LANGS[k]?k:''}catch{return now}};
  let now=''; now=read();
  const of=(k,text=TEXT)=>now&&text[k]?.[ORDER.indexOf(now)]||'';
  window.tr=(k,or=k)=>of(k)||or;
  window.say=(e,k)=>{e.dataset.say=k; const t=tr(k); e.setAttribute('aria-label',t); if(e.tagName==='BUTTON') e.title=t};   // 圖示的名稱和滑過的提示
  const font=k=>{const f=FONT[k]; if(!f) return; FONT[k]=''; root.querySelector('head').append(Object.assign(document.createElement('link'),{rel:'stylesheet',href:`https://fonts.googleapis.com/css2?family=Noto+Serif+${f}:wght@400;700&display=swap`}))};
  document.head.append(Object.assign(document.createElement('style'),{textContent:':lang(zh-Hans){font-family:"Noto Serif SC","Noto Serif TC","Songti SC",SimSun,serif}:lang(ja){font-family:"Noto Serif JP","Noto Serif TC","Yu Mincho","Hiragino Mincho ProN",serif}:lang(ko){font-family:"Noto Serif KR","Noto Serif TC",AppleMyungjo,Batang,serif;word-break:keep-all}'}));
  window.speak=more=>{                                         // 套用目前的語言；內頁會把自己的論述傳進來
    Object.assign(TEXT,more); font(now); tr.lang=now;
    for(const e of document.querySelectorAll('[data-k]')){if(!first.has(e)) first.set(e,[e.innerHTML,e.lang]); const [html,lang]=first.get(e), t=of(e.dataset.k); e.innerHTML=t||html; if(t||lang) e.lang=t?now:lang; else e.removeAttribute('lang')}
    for(const e of document.querySelectorAll('[data-say]')) say(e,e.dataset.say);
    for(const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed',b.lang===now);
  };
  const globe=document.querySelector('#lang'), list=document.querySelector('#langs'), show=on=>{list.hidden=!on; globe.setAttribute('aria-expanded',on); if(on) ORDER.forEach(font)};
  globe.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/></svg>';
  list.append(...ORDER.map(k=>{const li=document.createElement('li'), b=document.createElement('button'); b.lang=k; b.textContent=LANGS[k]; b.onclick=()=>{now=now===k?'':k; try{localStorage.lang=now}catch{} show(false); speak()}; li.append(b); return li}));
  globe.onclick=()=>show(list.hidden);
  addEventListener('pointerdown',e=>{if(!list.hidden&&!e.target.closest?.('#lang,#langs')) show(false)},true);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){e.stopImmediatePropagation(); show(false); globe.focus()}},true);
  addEventListener('pageshow',e=>{if(e.persisted){now=read(); speak()}});
  for(const e of document.querySelectorAll('[aria-label]')) if(TEXT[e.getAttribute('aria-label')]) e.dataset.say=e.getAttribute('aria-label');
  speak();
}
