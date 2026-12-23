import {readFile,writeFile,mkdir} from 'node:fs/promises';

// Recreate the game from editable sources, even in a clean checkout.
// No browser records are copied into the distributed HTML.
const text = file => readFile(new URL(file,import.meta.url),'utf8');
const placeIds = JSON.parse(await text('data/places.json')).map(p=>p.id);
const pinned = [...JSON.parse(await text('data/ids-v4.1.1.json')).places,'dokdo-seodo','dokdo-dongdo'];
if (JSON.stringify(placeIds)!==JSON.stringify(pinned)) throw Error('The published Wix place order must not change. Append new IDs with a versioned migration.');
const links=(await text('food-links.inc.js')).split('  function foodSearchUrl(')[0];
const validation=await text('shared-validation.inc.js');
const velo=(await text('wix-backend/passport-body.txt')).replace('/* @shared-validation */',()=>links+'\n'+validation);
await writeFile(new URL('wix-backend/uniqnotePass.web.js',import.meta.url),velo);

let html=await readFile(new URL('template.html',import.meta.url),'utf8');
function setJSON(name,value){
  const placeholder='window.'+name+'={}';
  if(!html.includes(placeholder))throw new Error('Missing data placeholder: '+name);
  html=html.replace(placeholder,()=> 'window.'+name+'='+JSON.stringify(value).replace(/</g,'\\u003c'));
}
const image=async name=>'data:image/'+name.split('.').pop()+';base64,'+(await readFile(new URL('art/'+name,import.meta.url))).toString('base64');
const logo=await image('logo.webp');
setJSON('APP_LOGO',logo);
setJSON('GAME_ASSETS',{standing:await image('standing.png'),playing:await image('playing.png'),logo,
  uniqnoteStamp:await image('Uniqnote_Stamp.png'),navyStamp:await image('Navy_Stamp.png'),foodStamp:await image('uniqtaste.png')});
for(const [name,file] of [['TRAVEL_REGIONS','data/travel-regions.geojson'],['BASEMAP_DATA','data/basemap-data.geojson'],['COAST_DATA','data/coast-data.geojson'],['ISLAND_DATA','data/places.json'],['GAME_LOOT','game-loot-expanded.json'],['APP_METADATA','app-game-metadata.json'],['ADMIN_BOUNDARIES','national-admin-boundaries-integrated.geojson'],['TOUR_SYNC_CONFIG','sync-config.json']])setJSON(name,JSON.parse(await readFile(new URL(file,import.meta.url),'utf8')));
const art=[];
for(const [varName,filename] of [['world-art','world'],['concert-art','seaside'],['concert-art-inland','hanok'],['concert-art-city','seoul']]){
  const bytes=await readFile(new URL('art/'+filename+'.webp',import.meta.url));
  art.push('--'+varName+':url("data:image/webp;base64,'+bytes.toString('base64')+'");');
}
html=html.replace(/<style id="tour-art">[\s\S]*?<\/style>\s*/g,'').replace('</head>',()=>'<style id="tour-art">:root{'+art.join('')+'}</style>\n</head>');
for(const [tag,id,file] of [['script','application-runtime','app-game.js'],['script','stage-runtime','game-stage.js'],['script','souvenir-card-runtime','loot-card-renderer.js'],['style','uniqnote-ui-clean','ui-clean.css'],['style','uniqnote-region-explorer','region-explorer.css'],['style','uniqnote-national-navigation','game-national-navigation.css'],['style','uniqnote-monochrome','game-monochrome.css'],['style','uniqnote-stamp-types','game-stamp-types.css'],['style','uniqnote-map-editorial','game-map-editorial.css'],['style','tour-detail','game-detail-map.css'],['style','tour-album','game-album.css'],['style','tour-stage','game-concert.css'],['style','tour-adventure','game-journey.css'],['style','tour-guide','game-guide.css'],['style','tour-food','game-food.css']]){
  let source=await readFile(new URL(file,import.meta.url),'utf8');
  if(id==='tour-adventure')source+='\n'+await text('game-music.css');
  if(id==='tour-food')source+='\n'+await text('game-food-lists.css');
  if(id==='application-runtime'){
    for(const m of source.matchAll(/\/\* @include ([\w.-]+\.inc\.js) \*\//g)){
      const contents=await readFile(new URL(m[1],import.meta.url),'utf8');
      source=source.replace(m[0],()=>contents);
    }
    const read=filename=>readFile(new URL(filename,import.meta.url));
    const json=async filename=>JSON.parse(await read(filename));
    let geography=await text('geography.html');
    for (const key of ['north','jeju','dokdo','yeonpyeong']) geography=geography.replace('{{'+key+'}}',await image(key+'.webp'));
    source=source.replace('<!-- @geography -->',()=>geography);
    // Only public restaurant facts. Photos are requested on demand, never sent to Wix.
    const dining={directory:await json('data/restaurant-directory.json'),stops:await json('data/food-stops.json'),
      photos:await json('data/food-photos.json'),
      seoul:(await read('data/seoul-menus.json.gz')).toString('base64'),
      seoulOptions:(await read('data/seoul-options.json.gz')).toString('base64')};
    source=source.replace('/* @food_catalog */{}',()=>JSON.stringify(dining).replace(/</g,'\\u003c'));
    const facts=await json('data/guide-facts.json'),credits=await json('gallery/credits.json'),photos={};
    for(const [id,pic] of Object.entries(credits)){
      if(pic.file)pic.url='data:image/webp;base64,'+(await read('gallery/'+pic.file)).toString('base64');
      photos[id]=[pic];
    }
    for(const [id,pic] of Object.entries(await json('data/kto-images.json')))(photos[id]??=[]).push(pic);
    const sea=Object.fromEntries(Object.entries(await json('data/fishing-photos.json')).map(([id,pic])=>[id,pic.url]));
    const atlas=(await read('data/local-atlas.json.gz')).toString('base64');
    const guide=JSON.stringify({photos,facts,sea,atlas}).replace(/</g,'\\u003c');
    source=source.replace('/* @guide_data */{}',()=>guide);
    new Function(source);
  }
  const block=`<${tag} id="${id}">\n${source}\n</${tag}>`;
  const pattern=new RegExp(`<${tag} id="${id}">[\\s\\S]*?</${tag}>`);
  if(!pattern.test(html)){if(tag==='style'){html=html.replace('</head>',block+'\n</head>');continue;}throw new Error('Missing embedded section: '+id);}
  html=html.replace(pattern,()=>block);
}
const intro = (await text('intro.html')).replace('__COVER__',await image('world.webp'));
const opening = '<script data-runtime-only id="uqIntroCode">(()=>{\n'+await text('intro.js')+'\n})();</script>';
// Keep exports self-contained and carry the notices with the three embedded Korean faces.
const notices=[await text('fonts/NEXON.txt'),await text('fonts/OFL.txt')].join('\n');
const faces=[];
for(const [role,file,weight,format] of [['Body','NEXON-Lv2-Gothic.otf',400,'opentype'],['Serif','TourSerif.woff2',600,'woff2'],['Button','TourButton.woff2',700,'woff2']]){
  const bytes=await readFile(new URL('fonts/'+file,import.meta.url));
  faces.push(`@font-face{font-family:"Tour ${role}";font-weight:${weight};font-display:swap;src:url("data:font/${file.split('.').pop()};base64,${bytes.toString('base64')}") format("${format}")}`);
}
const typography=`/* ${notices} */\n:root{--uq-logo:url("${await image('uniqnote-wordmark.png')}");--uq-map-logo:url("${await image('title-map.png')}")}\n${faces.join('\n')}\n${await text('game-type.css')}`;
const styles = '<style id="passportStyle">'+await text('passport.css')+'</style><style id="uqIntroStyle">'+await text('intro.css')+'</style><style id="uqType">'+typography+'</style><style id="uqTheme">'+await text('game-theme.css')+'</style>';
html=html.replace('</head>',()=>styles+'</head>').replace('<body class="opening-tour">',body=>body+intro+opening);
if (!html.includes('id="uqIntro"')) throw Error('Missing opening');
html=html.replace(/(<script id="initial-state" type="application\/json">)[\s\S]*?(<\/script>)/,'$1{}$2');
await mkdir(new URL('dist/',import.meta.url),{recursive:true});
await writeFile(new URL('dist/index.html',import.meta.url),html);
console.log('Built standalone UNIQNOTE travel game');
