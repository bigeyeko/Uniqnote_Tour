/* UNIQNOTE souvenir cards. Pure render helpers plus opt-in delegated UI binding.
   Usage: grid.innerHTML = items.map((item,n) => UniqnoteLootCards.render(item,owned.get(item.id),n)).join('');
          UniqnoteLootCards.bind(grid); // safe to call again after renders
   owned: {count, places:Set|string[], acquisitions:[{createdAt,date,precision,placeName}]}
   First collection date comes only from createdAt, never an invented travel date. */
(function (scope) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const text = (value, limit=2000) => typeof value === 'string' ? value.slice(0,limit) : '';
  const CATEGORY = {
    fruit:'과일·농산물', food:'지역의 맛', ceramic:'도자기', paper:'한지·종이',
    craft:'전통 공예', wood:'목공예', cheese:'치즈', tea:'차·커피', flower:'꽃·식물',
    souvenir:'여행 기념품', memory:'공연 기념 카드'
  };
  const ART = {
    wood: `<ellipse cx="80" cy="66" rx="53" ry="22" fill="#f2f2f2"/><ellipse cx="80" cy="66" rx="42" ry="15"/><path d="M27 66c3 34 19 55 53 55s50-21 53-55M35 85c24 16 66 16 90 0M40 98c22 14 58 14 80 0M59 119v7h42v-7M54 133h52"/><path d="M47 66c7-9 23-12 42-11M55 73c10-5 33-5 45-1M72 61c12-3 24-1 31 3" stroke="#999"/>`,
    fruit: `<path d="M79 55C56 31 29 53 34 85c4 29 20 46 38 44 7-1 9-4 16-4s12 5 18 3c17-6 27-31 25-53-3-28-28-40-49-19" fill="#f4f3ef"/><path d="M80 55c-2-13 2-26 10-34M85 40c11-15 24-13 32-12-4 13-17 21-32 12Z"/><path d="M48 74c-4 14 1 29 8 37M92 67c8-8 18-8 24-2"/><circle cx="55" cy="59" r="2" fill="currentColor" stroke="none"/>`,
    food: `<path d="M28 77h104c-4 33-21 48-52 48S32 110 28 77Z" fill="#f5f4f0"/><path d="M34 81h92M58 127h44M49 132h62M34 73c9-12 18-15 27-10 11-12 26-11 36-1 12-7 22-4 29 11"/><path d="M51 67c2-12 9-18 19-19M78 64c-5-10-2-19 7-27M96 67c2-7 8-12 16-14M52 40l3-6m9 0 2-6"/><path d="m99 38 31-15M104 44l30-14"/>`,
    ceramic: `<path d="M65 27h30v14c0 14 29 30 29 54 0 24-16 36-44 36S36 119 36 95c0-24 29-40 29-54V27Z" fill="#f3f2ed"/><ellipse cx="80" cy="27" rx="17" ry="5"/><path d="M67 41h26M59 55c9 5 33 5 42 0M43 85c20 9 54 9 74 0M39 106c23 10 59 10 82 0M59 129v5h42v-5"/><path d="m58 74 7-5 8 5 7-5 8 5 7-5 8 5M59 98c4-4 8-4 12 0s8 4 12 0 8-4 12 0 8 4 12 0"/>`,
    paper: `<path d="m39 40 81-15 6 96-81 14Z" fill="#edece8"/><path d="m31 34 82-9 7 98-82 10Z" fill="#fff"/><path d="m31 34 12 7 7 83-12 9M48 48l48-6M50 61l48-6M51 74l48-6M52 87l48-6M54 100l31-4" stroke="#84847f"/><path d="m72 30 7 96M80 29l7 96"/><path d="M79 66c-11-20-23-6-12 2 9 7 14 7 14 7s13-8 10-18c-4-12-15 0-12 9Zm1 8-9 27m11-27 13 24" fill="none"/>`,
    craft: `<path d="M79 28v21m-5-21h10M80 52C61 17 34 43 54 62c11 10 20 11 26 15 6-4 17-5 27-15 19-19-8-45-27-10Z" fill="#f4f3ef"/><path d="M79 59C60 34 46 49 63 63l17 10 17-10c17-14 3-29-16-4M80 76c-31-3-41 17-24 25 18 8 24-22 24-22s7 30 25 22c17-8 7-28-24-25Z"/><path d="M73 98v20M87 98v20M68 118h24l5 23H63l5-23Z" fill="#eeeeea"/><path d="M70 120v20m7-20v20m7-20v20m7-20v20"/>`,
    cheese: `<path d="m30 70 59-31 41 43v42H30Z" fill="#f1f0eb"/><path d="m30 70 100 12M89 39v27l41 16M30 82h100"/><ellipse cx="80" cy="64" rx="8" ry="4"/><ellipse cx="103" cy="73" rx="5" ry="3"/><path d="M30 97c12-8 18 9 7 12l-7-1"/><circle cx="69" cy="104" r="7"/><circle cx="107" cy="109" r="5"/><path d="M49 85c-5 9 9 13 11 4"/><path d="M26 129h108"/>`,
    tea: `<path d="M40 73h69v26c0 20-12 29-34 29s-35-9-35-29V73Z" fill="#f2f1ec"/><path d="M109 79h10c19 0 16 27-10 27M29 134h100M47 79h55M54 71c-11-15 13-17 3-33M77 69c-12-15 13-17 3-33"/><path d="M98 52c-1-18 11-28 26-29 0 17-9 30-26 29Zm0 0 19-22"/><path d="M31 139h95" stroke="#9a9a94"/>`,
    flower: `<path d="M81 75v56M81 104c-20-1-31-14-32-26 17 1 29 9 32 26ZM82 115c19-2 31-13 32-26-16 0-29 11-32 26Z" fill="#f3f2ee"/><path d="M79 57c-24-24-9-44 1-32 10-13 27 8 2 32M76 60c-32 4-38-20-22-21-2-17 26-14 26 18M82 59c2-32 28-35 26-18 16 0 11 26-23 22M80 63c24 23 9 43-1 31-10 13-27-8-2-32M75 62c-2 31-28 34-26 17-16 0-11-26 22-21" fill="#fff"/><circle cx="79" cy="59" r="10" fill="#e8e8e3"/><path d="M53 137h57M71 131v6m18-6v6"/>`,
    souvenir: `<path d="M35 55h90v71H35Z" fill="#f4f3ee"/><path d="M29 43h102v17H29ZM72 43v83h16V43" fill="#fff"/><path d="M79 42c-21-30-44-13-25-2 11 6 25 2 25 2s15-1 26-9c18-14-5-26-26 9Z"/><path d="M47 72h14M47 82h14M98 72h14M98 82h14M43 134h74"/><path d="m120 110 13 5-9 16-13-5 9-16Z" fill="#fff"/><circle cx="122" cy="117" r="1.5" fill="currentColor" stroke="none"/>`,
    memory: `<path d="M27 42h106v79H27Z" fill="#fff"/><path d="M35 50h90v63H35Z" stroke="#b6b6ae"/><path d="M90 42v79M102 57h15v17h-15Z"/>
      <g fill="rgb(33,62,75)">
        <path d="M56 67 80 61v6l-24 6Z"/><path d="M56 72v23M80 66v23"/>
        <ellipse cx="49.5" cy="96.5" rx="7" ry="4.7" transform="rotate(-22 49.5 96.5)"/>
        <ellipse cx="73.5" cy="90.5" rx="7" ry="4.7" transform="rotate(-22 73.5 90.5)"/>
      </g><path d="M98 91h22M98 99h18M39 132h82" stroke="#888881"/>`
  };
  function category(item={}) {
    const name = text(item.name,200);
    if(item.scope==='game'||item.category==='memory')return 'memory';
    if(/목기|목공예|나무그릇/.test(name)||item.category==='wood')return 'wood';
    if(/치즈/.test(name)||item.category==='cheese')return 'cheese';
    if(/도자|청자|백자|분청/.test(name)||['pottery','ceramic'].includes(item.category))return 'ceramic';
    if(/한지|종이/.test(name)||['paper','hanji'].includes(item.category))return 'paper';
    if(/커피|녹차|홍차|찻|차밭|차잎|보성차/.test(name)||['tea','coffee'].includes(item.category))return 'tea';
    if(/꽃|화훼|수선화|튤립|동백/.test(name)||['flower','plant'].includes(item.category))return 'flower';
    if(/감귤|유자|복숭아|대추|알밤|수박|사과|포도|딸기|울산 배|나주 배/.test(name)||['fruit','produce'].includes(item.category))return 'fruit';
    if(item.category==='craft'||/매듭|공예|화문석|나전|옻칠/.test(name))return 'craft';
    if(['food','seafood','agriculture'].includes(item.category))return 'food';
    return 'souvenir';
  }
  // Small engraved plates. Only these fixed illustrations, never a name from the catalogue, enter the SVG.
  const leafBlade='<path d="M80 125C76 111 44 76 80 23c36 53 4 88 0 102Z" fill="#99b696"/><path d="M80 134V43M76 99q-10-23-3-43m11 43q10-23 3-43" stroke="#405f55"/>';
  const fold='<path d="M57 35q23 13 46 0l3 13Q84 63 54 48Z" fill="#f3ce8f"/><path d="M56 49q23 10 48 0l-5 12q-15 10-39 0Z" fill="#c9975e"/><path d="M63 42q14 7 33 0" stroke="#fff2bf"/>';
  const plate={
    skewer:[-20,14].map((a,n)=>'<g transform="rotate('+a+' 80 123) translate('+(n?5:-5)+' 0)"><path d="M80 22v114" stroke-width="4" stroke="#aa7137"/>'+[0,26,52].map(y=>'<g transform="translate(0 '+y+')">'+fold+'</g>').join('')+'</g>').join(''),
    greens:[-46,-24,36,13].map(a=>'<g transform="rotate('+a+' 80 126) scale(.8 .94) translate(20 4)">'+leafBlade+'</g>').join('')+'<path d="M66 106q14 6 28 0l-3 11q-11 4-22 0Z" fill="#d8ac68"/><path d="m84 113 20 12m-20-12 15 18"/>',
    shell:'<g transform="rotate(-32 80 80)"><ellipse cx="80" cy="80" rx="57" ry="38" fill="#92b9b8"/><ellipse cx="80" cy="80" rx="49" ry="32" fill="#f8eacd"/><path d="M42 87C35 63 58 55 83 55c51 0 54 43 6 45-22 1-42 5-47-13Z" fill="#d4a664"/><path d="M54 84q18-26 49-15m-42 19q23-19 47-11" stroke="#926431"/>'+[0,1,2,3,4,5,6].map(k=>'<circle cx="'+(49+k*10)+'" cy="'+(114-Math.pow(k-3,2)*.8)+'" r="2" fill="#fff9ea" stroke-width="1"/>').join('')+'</g>',
    fish:'<g transform="rotate(-22 80 80)"><path d="M17 80q35-44 92-4l28-16-7 21 7 19-28-15Q53 120 17 80Z" fill="#c2d5d5"/><path d="M18 80q36-44 91-4Q57 63 18 80Z" fill="#5f8892"/><path d="M38 65q14 15 1 29M48 82l16 9-4-10ZM53 60l16-9-1 11m8 34 10 7 2-12M29 84l-6 1m33-23 5 8m5-8 5 8m5-6 5 7m4-5 5 6"/><circle cx="32" cy="76" r="2" fill="#112e42"/></g>',
    citrus:'<path d="M75 54q0-18 7-28M78 38Q49 10 36 31q17 16 42 7Z" fill="#729b6a"/><path d="M54 29l18 7" stroke="#f9efcf"/><path d="M77 52C22 30 7 114 64 124c74 13 87-80 27-75Z" fill="#efac54"/><path d="m62 52 14 6 14-5M37 78q3-12 17-16M39 89l2 6m7-3 1 2m6 7 3 3" stroke="#ffedb1" stroke-width="3"/><g transform="rotate(-20 108 98)"><circle cx="107" cy="101" r="28" fill="#fff0bf"/>'+Array.from({length:8},(_,i)=>'<path transform="rotate('+i*45+' 107 101)" d="m107 98-7-16q7-4 14 0Z" fill="#e9a351" stroke="#cd893d" stroke-width=".9"/>').join('')+'</g>',
    turnip:'<path d="M80 69C65 49 31 42 39 28q9-12 19 6 7-20 16 7-5-31 9-24 11-1 3 28 16-27 23-13 22-8 11 11L90 64Z" fill="#87a97f"/><path d="m51 34 26 30 4-31 2 32 25-25"/><path d="M79 56C24 42 30 104 64 115q14 4 20 17 2-12 18-21 38-26 6-51-9-7-29-4Z" fill="#fff9e9"/><path d="M42 76q3-28 37-20 31-6 39 17-27 19-76 3Z" fill="#ce99ad"/><path d="M59 90l14 2m-8 7 11 2m4-38 9-1"/>',
    bulb:'<path d="M75 29Q74 60 54 64C20 69 27 126 69 121l29-1c41-3 37-50 9-57Q86 55 84 28Z" fill="#f1deb3"/><path d="M75 53C39 80 47 119 69 121c-8-15-2-42 11-60 17 22 20 50 12 59M84 51c37 31 28 62 16 69M78 122l-9 8m13-7v10m5-10 6 7"/>',
    root:'<path d="M122 28C83 52 63 35 47 75q-10 27-22 49c29-16 58-3 78-38 11-19 8-40 19-58Z" fill="#c78f78"/><path d="M50 109q18-2 28-10m8-35 12 5M57 76l11-10m18 19 6-7M41 97l8-3m47-47 5-1" stroke="#f9ddad"/>',
    grape:'<path d="M75 59q10-16 22-30M87 37Q53 8 41 36q22 14 46 1Z" fill="#98b687"/>'+[[60,58],[84,55],[108,62],[69,81],[96,84],[78,104],[84,122],[51,79],[71,61],[92,63],[64,99],[93,103],[80,84]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="12" fill="#a299bd"/><path d="M'+(x-6)+' '+(y-4)+'l3-2" stroke="#f7eff7" stroke-width="3"/>').join(''),
    melon:'<path d="M21 78Q81 134 139 78c-15 70-102 73-118 0Z" fill="#7a9c6c"/><path d="M27 80l50-45 55 47q-50 68-105-2Z" fill="#eb8f74"/><path d="M40 74q43 35 79 0" stroke="#ffdbb3" stroke-width="3"/><path d="m62 64 2 4m12-10 1 4m15 2-1 4m-13 9v3" stroke-width="3"/>',
    pear:'<path d="M79 55q1-23 12-33m-7 14Q64 8 43 26q14 25 41 10Z" fill="#89a678"/><path d="M80 54C30 36 15 108 56 122c80 28 96-85 24-68Z" fill="#debd77"/><path d="M53 72q10-13 18-10M44 91l3 6m8 14 4 2m33-7h1m11-7h1m-11-9h1m14-13h1" stroke="#fff4c8" stroke-width="3"/>',
    peach:'<path d="M79 57Q62 15 31 29q20 32 48 28ZM83 54q9-40 44-22-16 23-44 22Z" fill="#8baa78"/><path d="M80 54C30 29 3 101 80 131c79-29 50-102 0-77Z" fill="#efaf92"/><path d="M80 54q27 23 3 65m-36-36q2-16 16-21" stroke="#a95c45"/>',
    grain:'<g transform="rotate(31 80 80)"><path d="M80 132V26M80 120Q42 98 44 74q28 16 36 46Zm0 0q35-15 36-45-26 9-36 45Z" fill="#8aaa83"/>'+[0,16,32,48].map(k=>'<path transform="translate(0 '+k+')" d="M80 48q-19-3-18-20 16 0 18 20Zm0 0q19-3 18-20-16 0-18 20Z" fill="#ddb263"/>').join('')+'</g>',
    chili:'<path d="M33 123q27-13 42-58 7-25 32-17 24 15-3 41-30 36-71 34Z" fill="#cf6956"/><path d="M106 48q10-12 19-17m-27 14 3 14 8-2 3 11 9-4q1-19-23-19Z" fill="#839e61"/><path d="M61 107q16-15 28-41" stroke="#f3c69b" stroke-width="3"/>',
    dumpling:'<path d="M23 90q34-71 87-47c13 6 23 29 24 47-29 18-89 24-111 0Z" fill="#e9c48b"/><path d="M24 90q17-8 14-19 14 2 14-13 16 3 16-11 13 8 24-5 5 9 18 5 2 12 13 12 1 11 8 17M38 99q52-20 77-41M48 102q43-12 72-34" stroke="#905c32"/><path d="M27 109q57 27 108 0" stroke="#997942"/>'
  };
  const subjects=[
    [/어묵/,'skewer'],[/명이나물|시금치|배추|약쑥|거문도쑥|미나리|쪽파|대파|깻잎|시래기|돌산갓|달래|참뽕|열무/,'greens'],
    [/전복/,'shell'],[/고등어/,'fish'],[/감귤|한라봉|유자/,'citrus'],[/순무/,'turnip'],[/마늘|양파/,'bulb'],
    [/고구마|울금|감자|황기|당귀|홍삼|산양삼|생강|토란/,'root'],[/포도|머루|오디|오미자|복분자(?!주)/,'grape'],
    [/수박/,'melon'],[/배$/,'pear'],[/복숭아/,'peach'],[/쌀|귀리|보리/,'grain'],[/고추$|고춧가루/,'chili'],[/만두/,'dumpling']
  ];
  function art(item={}, silhouette=false) {
    const key=category(item),name=text(item.name,200);
    const subject=key!=='memory'&&subjects.find(([match])=>match.test(name))?.[1];
    const color={wood:'#c98b56',paper:'#f6e4bb',craft:'#d2846d',cheese:'#f1c35d',fruit:'#da8878',tea:'#98b5a0',food:'#bed1ce',memory:'#f5e8ca',souvenir:'#dcb56c'}[key]||'#f9efd6';
    const body=plate[subject]||ART[key].replace(/fill="#[0-9a-f]+"/gi,'fill="'+color+'"').replace(/stroke="#[0-9a-f]+"/gi,'stroke="#956d38"');
    if(silhouette===true){
      // Keep only the object's monochrome outline, never the catalogue data or the back face.
      const shape=body.replace(/ (fill|stroke|stroke-width)="[^"]*"/g,'');
      return `<svg class="uq-object-art" viewBox="0 0 160 160" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><g transform="translate(8 8) scale(.9)">${shape}</g></svg>`;
    }
    const trim='<path d="M20 50V23h27m66 0h27v27M20 110v27h27m66 0h27v-27" stroke="#b39055" stroke-width="1.2"/><path d="m25 28 6 6m104-6-6 6M25 132l6-6m104 6-6-6" stroke="#b39055"/>';
    return `<svg class="uq-object-art uq-object-art-${key}" viewBox="0 0 160 160" width="160" height="160" fill="none" stroke="#213e4b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${trim}<g transform="translate(8 8) scale(.9)">${body}</g></svg>`;
  }
  function safeUrl(value) {
    try { const url=new URL(text(value,2000));return ['https:','http:'].includes(url.protocol)?url.href:''; } catch { return ''; }
  }
  function acquiredDate(value) {
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(value))return '';
    const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
    try {
      const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
      const get=t=>parts.find(p=>p.type===t)?.value||'';
      return `${get('year')}.${get('month')}.${get('day')}`;
    } catch { return date.toISOString().slice(0,10).replaceAll('-','.'); }
  }
  function travelDate(entry={}) {
    if(entry.precision==='unknown'||!entry.date)return '날짜 미상';
    const raw=text(entry.date,10);
    if(entry.precision==='year'&&/^\d{4}$/.test(raw))return raw+'년';
    if(entry.precision==='month'&&/^\d{4}-\d{2}$/.test(raw))return raw.slice(0,4)+'년 '+Number(raw.slice(5))+'월';
    if(entry.precision==='day'&&/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw.replaceAll('-','.');
    return '날짜 미상';
  }
  function normalizeOwned(got) {
    if(!got||typeof got!=='object')return {owned:false,count:0,places:[],events:[],first:''};
    const count=Number.isFinite(Number(got.count))?Math.max(0,Math.floor(Number(got.count))):0;
    const places=[...(got.places instanceof Set?got.places:Array.isArray(got.places)?got.places:[])].map(x=>text(x,120)).filter(Boolean);
    const events=(Array.isArray(got.acquisitions)?got.acquisitions:[]).filter(e=>e&&typeof e==='object').slice().sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
    const dated=events.map(e=>acquiredDate(e.createdAt)).filter(Boolean);
    const explicit=acquiredDate(got.firstAcquiredAt);
    return {owned:count>0,count,places:[...new Set(places)],events,first:explicit||dated[0]||''};
  }
  function render(item={}, got, index=0) {
    const owned=normalizeOwned(got), key=category(item), name=text(item.name,200)||'여행 기념 카드';
    const number=Number.isFinite(Number(index))?Math.max(0,Math.floor(Number(index)))+1:1;
    const serial=String(number).padStart(3,'0'), uid='uq-souvenir-'+number;
    if(!owned.owned) return `<article class="souvenir-card is-uncollected" aria-label="미수집 기념품 ${serial}">
      <div class="souvenir-front">
        <span class="souvenir-topline"><span class="souvenir-edition">UNIQNOTE / COLLECTION</span><span class="souvenir-number">${serial}</span></span>
        <span class="souvenir-art">${art(item,true)}</span>
        <span class="souvenir-front-footer"><svg width="14" height="17" viewBox="0 0 16 19" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="8" width="12" height="9" rx="1.8"/><path d="M4 8V6a4 4 0 0 1 8 0v2M8 11v3"/></svg>미수집</span>
      </div>
    </article>`;
    const origin=text(item.originLabel,200)||text(item.region,100)||'지역 정보 없음';
    const game=item.scope==='game'||key==='memory';
    const scopeLabel=game?'공연 기념 카드':text(item.scopeLabel,80)||(item.scope==='regional'?'여행권역 기념품':'지역 특산품');
    const source=safeUrl(item.sourceUrl), sourceTitle=text(item.sourceTitle,300)||'공식 지역 자료';
    const description=text(item.shortDescription,1800)||(game?'이 장소에서 남긴 공연의 기억을 담은 게임 기념 카드예요.':'이 지역을 기억하는 수집 카드예요.');
    const events=owned.events.slice(-3).reverse();
    const status=owned.owned?'수집 완료':'미수집';
    const sourceContent=source?`<a class="souvenir-source-link" href="${esc(source)}" target="_blank" rel="noopener noreferrer">${esc(sourceTitle)}</a>`:game?'<span>게임 속 공연 기록으로 만들어지는 기념 카드</span>':'<span>등록된 출처 정보 없음</span>';
    const originTerm=game?'기록 지역':'산지·유래';
    return `<article class="souvenir-card ${owned.owned?'is-collected':'is-uncollected'}" data-loot-id="${esc(text(item.id,150))}">
      <button type="button" class="souvenir-front" data-loot-flip="back" aria-expanded="false" aria-controls="${uid}-back" aria-label="${esc(name+' · '+status+' · 카드 뒷면 보기')}">
        <span class="souvenir-topline"><span class="souvenir-edition">UNIQNOTE / COLLECTION</span><span class="souvenir-number">${serial}</span></span>
        <span class="souvenir-art">${art(item)}<span class="souvenir-art-caption">${esc(CATEGORY[key])}</span></span>
        <span class="souvenir-front-copy"><span class="souvenir-origin">${esc(origin)}</span><strong class="souvenir-title">${esc(name)}</strong><span class="souvenir-kind">${esc(scopeLabel)}</span></span>
        <span class="souvenir-front-meta"><span class="souvenir-status">${owned.owned?'<span aria-hidden="true">✓</span> ':''}${status}</span><span class="souvenir-quantity">${owned.owned?'수집 '+owned.count.toLocaleString('ko-KR')+'개':'—'}</span></span>
        <span class="souvenir-front-footer"><span>${owned.owned?(owned.first?'첫 수집 '+owned.first:'수집일 기록 없음'):'첫 공연을 기다리는 카드'}</span><span class="souvenir-flip-hint">카드 정보</span></span>
      </button>
      <div class="souvenir-back" id="${uid}-back" hidden>
        <div class="souvenir-back-top"><span class="souvenir-edition">UNIQNOTE / ${serial}</span><button type="button" class="souvenir-back-button" data-loot-flip="front" aria-label="${esc(name+' 카드 앞면 보기')}">앞면 보기</button></div>
        <p class="souvenir-back-category">${esc(CATEGORY[key])} · ${esc(scopeLabel)}</p><h3 class="souvenir-back-title">${esc(name)}</h3>
        <p class="souvenir-description">${esc(description)}</p>
        <dl class="souvenir-facts"><div><dt>${originTerm}</dt><dd>${esc(origin)}</dd></div><div><dt>획득 상태</dt><dd>${status}${owned.owned?' · '+owned.count.toLocaleString('ko-KR')+'개':''}</dd></div><div><dt>첫 수집일</dt><dd>${owned.owned?(owned.first||'기록 없음'):'아직 수집 전'}</dd></div></dl>
        ${owned.owned?`<div class="souvenir-acquisitions"><h4>함께 남긴 여행</h4>${events.length?`<ul>${events.map(e=>`<li><span>${esc(text(e.placeName,120)||'장소 기록 없음')}</span><time>${esc(travelDate(e))}</time></li>`).join('')}</ul>`:`<p>${esc(owned.places.slice(0,3).join(' · ')||'장소 기록 없음')}</p>`}${owned.events.length>3?`<p class="souvenir-more-records">그 외 ${owned.events.length-3}개의 여행 기록</p>`:''}</div>`:`<p class="souvenir-uncollected-note">${game?'이 지역에서 첫 공연을 마치면 여기에 기록돼요.':'이 기념품과 연결된 지역에서 공연을 마치면 수집할 수 있어요.'}</p>`}
        <div class="souvenir-source"><span class="souvenir-source-label">${game?'카드 안내':'자료 출처'}</span>${sourceContent}</div>

      </div>
    </article>`;
  }
  const bound=new WeakSet();
  function flip(card, showBack) {
    const front=card?.querySelector('.souvenir-front'),back=card?.querySelector('.souvenir-back');
    if(!front||!back)return;
    front.hidden=showBack;back.hidden=!showBack;
    front.setAttribute('aria-expanded',String(showBack));card.classList.toggle('is-reversed',showBack);
    const target=showBack?back.querySelector('[data-loot-flip="front"]'):front;
    target?.focus({preventScroll:true});
  }
  function bind(root) {
    if(!root||bound.has(root))return;bound.add(root);
    root.addEventListener('click',event=>{
      const button=event.target.closest?.('[data-loot-flip]');if(!button||!root.contains(button))return;
      const card=button.closest('.souvenir-card');if(!card)return;
      event.preventDefault();flip(card,button.dataset.lootFlip==='back');
    });
    root.addEventListener('keydown',event=>{
      if(event.key!=='Escape')return;
      const card=event.target.closest?.('.souvenir-card.is-reversed');
      if(!card||!root.contains(card))return;event.preventDefault();event.stopPropagation();flip(card,false);
    });
  }
  scope.UniqnoteLootCards=Object.freeze({render,art,bind,category,categoryLabel:item=>CATEGORY[category(item)]});
})(window);
