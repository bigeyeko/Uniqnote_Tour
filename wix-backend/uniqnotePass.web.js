import wixData from 'wix-data';
import { webMethod, Permissions } from 'wix-web-module';
import { Buffer } from 'buffer';
import { deflateSync, inflateSync } from 'zlib';

  // No network calls. Short links stay opaque, and a camera centre is not a place pin.
  function foodLinkProvider(u){
    const host=u.hostname,path=u.pathname;
    if(host==='naver.me' && /^\/[a-z0-9_-]+\/?$/i.test(path))return 'naver';
    if(/^(?:m\.|pc\.)?place\.naver\.com$/.test(host)&&/^\/(?:restaurant|place|cafe|attraction|accommodation|hospital|hairshop|shopping|home)(?:\/|$)/i.test(path))return 'naver';
    if(/^(?:m\.)?map\.naver\.com$/.test(host)&&(/^\/(?:p|v5|link|local|search2?|place|restaurant|entry)(?:\/|$)/i.test(path)||path==='/'))return 'naver';
    if(host==='kko.kakao.com'&&/^\/[a-z0-9_-]+\/?$/i.test(path))return 'kakao';
    if(host==='place.map.kakao.com'&&/^\/\d+\/?$/.test(path))return 'kakao';
    if(host==='map.kakao.com'&&(path==='/'||/^\/link\/(?:map|search)\/[^/]+\/?$/.test(path)))return 'kakao';
    if(host==='maps.app.goo.gl'&&/^\/[a-z0-9_-]+\/?$/i.test(path))return 'google';
    if(host==='goo.gl'&&/^\/maps\/[a-z0-9_-]+\/?$/i.test(path))return 'google';
    if(/^(?:(?:www|maps)\.)?google\.(?:com|co\.kr)$/.test(host)&&(/^\/maps(?:\/|$)/i.test(path)||(host.startsWith('maps.')&&path==='/'&&['q','query','cid'].some(k=>u.searchParams.has(k)))))return 'google';
    return '';
  }
  function safeFoodUrl(url){
    if(typeof url!=='string')return '';
    const s=url.trim();
    if(!/^https?:\/\/[a-z0-9.-]+(?:[/?#]|$)/i.test(s)||s.length>4096||/[\\\u0000-\u001f\u007f]/.test(s))return '';
    try{
      const u=new URL(s);
      if(!foodLinkProvider(u)||u.username||u.password||u.port)return '';
      u.protocol='https:';
      return u.href.length<=4096?u.href:'';
    }catch{return '';}
  }

// Shared state v1. The built-in place table is pinned to the supplied 6,789-item release plus two Dokdo stops.
function validateShared(raw, knownIds, todayKST) {
  const check = ok => {if (!ok) throw new Error('유효하지 않은 여행 기록이에요.');};
  const obj = o => {check(o && typeof o === 'object' && !Array.isArray(o));};
  const str = (s,n,required=false) => {
    check(typeof s === 'string' && s.length <= n && (!required || s.trim().length) && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s));
    return s;
  };
  const id = s => {check(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(str(s,100)) && !(s in Object.prototype));return s;};
  const today = todayKST || new Date(Date.now()+32400000).toISOString().slice(0,10);
  const regions = '서울 인천 경기 강원 충북 충남 대전 세종 전북 전남 광주 경북 경남 대구 부산 울산 제주 기타'.split(' ');
  obj(raw); obj(raw.records);
  const owner = str(raw.owner,40,true);
  check(Array.isArray(raw.customIslands) && raw.customIslands.length <= 1000);
  const custom = new Set(), restaurants = new Set();
  const customIslands = raw.customIslands.map(i => {
    obj(i); const key = id(i.id);
    check(/^custom-[a-zA-Z0-9]/.test(key) && !custom.has(key)); custom.add(key);
    const {lat,lon,region} = i;
    const food = i.kind==='custom' && i.category==='restaurant';
    check(regions.includes(region));
    check((food && lat===null && lon===null) || (Number.isFinite(lat) && Number.isFinite(lon) && lat>=31 && lat<=40 && lon>=123 && lon<=133));
    const parentId = i.parentId == null ? null : id(i.parentId);
    const adminCode = i.adminCode == null ? null : str(i.adminCode,5);
    check(parentId === null || /^(?:city-geonames-[0-9]+|admin-sig-[0-9]{5})$/.test(parentId));
    check(adminCode === null || /^\d{5}$/.test(adminCode));
    const extra = {};
    if (food) {
      restaurants.add(key);
      extra.category = 'restaurant';
      extra.menu = str(i.menu ?? '',120);
      const cuisine = str(i.cuisine ?? '',60).trim();
      if (cuisine) extra.cuisine = cuisine;
      const url = str(i.mapUrl ?? '',4096);
      extra.mapUrl = safeFoodUrl(url);
      check(!url || extra.mapUrl);
    }
    return {id:key,name:str(i.name,100,true),lat,lon,province:str(i.province,100),region,city:str(i.city,100),parentId,adminCode,kind:'custom',source:food?'내 식당 기록':'직접 추가',sourceUrl:'',address:str(i.address,food?300:200),...extra};
  });
  const lists = raw.foodLists === undefined ? [] : raw.foodLists;
  check(Array.isArray(lists) && lists.length<=100);
  const listIds = new Set();
  const foodLists = lists.map(list => {
    obj(list);
    const key = id(list.id);
    check(/^list-[A-Za-z0-9_-]{1,95}$/.test(key) && !listIds.has(key));
    listIds.add(key);
    const name = str(list.name,40,true).trim();
    check(Array.isArray(list.placeIds) && list.placeIds.length<=restaurants.size);
    const members = new Set();
    for (const member of list.placeIds) {
      check(restaurants.has(member) && !members.has(member));
      members.add(member);
    }
    return {id:key,name,placeIds:[...members]};
  });
  const records = {};
  let count = 0;
  for (const [key,r] of Object.entries(raw.records)) {
    id(key);
    check(custom.has(key) || (knownIds ? knownIds.has(key) : /^p(?:0|[1-9]\d{0,3})$/.test(key) && Number(key.slice(1)) < 6791));
    obj(r);
    check(typeof r.wishlist === 'boolean' && Array.isArray(r.visits) && r.visits.length<=500);
    count += r.visits.length; check(count <= 30000);
    const ids = new Set();
    const visits = r.visits.map(v => {
      obj(v); const vid = id(v.id);
      check(!ids.has(vid)); ids.add(vid);
      const {precision,date,stampType,rating,performed} = v;
      str(date,10);
      if (precision === 'unknown') check(date === '');
      else {
        const pattern = precision==='year' ? /^\d{4}$/ : precision==='month' ? /^\d{4}-(0[1-9]|1[0-2])$/ : precision==='day' ? /^\d{4}-\d{2}-\d{2}$/ : null;
        check(pattern && pattern.test(date) && date.slice(0,4)>='1800' && date<=today.slice(0,date.length));
        if (precision==='day') check(Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date);
      }
      check((stampType==='uniqnote' || stampType==='navy') && Number.isInteger(rating) && rating>=0 && rating<=5 && typeof performed==='boolean');
      const lootId = v.lootId==='' ? '' : id(v.lootId);
      const createdAt = str(v.createdAt,40,true);
      check(Number.isFinite(Date.parse(createdAt)) && new Date(createdAt).toISOString()===createdAt);
      const visit = {id:vid,precision,date,stampType,memo:str(v.memo,2000),with:str(v.with,120),song:str(v.song,200),rating,lootId,performed,createdAt};
      const eatenMenu = restaurants.has(key) ? str(v.eatenMenu ?? '',200).trim() : '';
      if (eatenMenu) visit.eatenMenu = eatenMenu;
      return visit;
    });
    if (r.wishlist || visits.length) records[key] = {wishlist:r.wishlist,visits};
  }
  return {owner,customIslands,records,...(foodLists.length ? {foodLists} : {})};
}


const TABLE = 'UniqnoteSharedPass';
const options = {suppressAuth:true};
const blank = {owner:'유니크노트',customIslands:[],records:{}};
async function head() {
  const r = await wixData.query(TABLE).descending('versionNumber').limit(1).find({suppressAuth:true,consistentRead:true});
  return r.items[0];
}
function unpack(row) {
  if (!row) return blank;
  return JSON.parse(inflateSync(Buffer.from(row.payload,'base64')).toString('utf8'));
}
// The former Wix iframe cannot parse restaurants with a null pin.
// Hide restaurants, their stamps and lists from legacy browsers. Restore them on legacy writes.
function restaurantIds(data) {
  return new Set(data.customIslands.filter(p=>p.category==='restaurant').map(p=>p.id));
}
function packet(row, key, supportsFood) {
  const state=unpack(row);
  if (!supportsFood && row) {
    delete state.foodLists;
    const hidden=restaurantIds(state);
    state.customIslands=state.customIslands.filter(p=>!hidden.has(p.id));
    for (const id of hidden) delete state.records[id];
  }
  return {key, version:row ? row.versionNumber : 0, state};
}
function preserveRestaurants(original, incoming) {
  const hidden=restaurantIds(original);
  const keep=original.customIslands.filter(p=>hidden.has(p.id));
  const records={...incoming.records};
  for (const id of hidden) {
    if (original.records[id]) records[id]=original.records[id];
    else delete records[id];
  }
  return {...incoming, customIslands:incoming.customIslands.filter(p=>!hidden.has(p.id)).concat(keep), records,
    foodLists:original.foodLists};
}
function removals(oldData, nextData) {
  let n = 0;
  const custom = new Set(nextData.customIslands.map(i=>i.id));
  for (const place of oldData.customIslands) if (!custom.has(place.id)) n++;
  const lists = new Set((nextData.foodLists || []).map(list=>list.id));
  for (const list of oldData.foodLists || []) if (!lists.has(list.id)) n++;
  for (const [id,r] of Object.entries(oldData.records)) {
    if (id.startsWith('custom-') && !custom.has(id)) continue;
    const current = nextData.records[id] || {visits:[],wishlist:false};
    if (r.wishlist && !current.wishlist) n++;
    const ids = new Set(current.visits.map(v=>v.id));
    for (const v of r.visits) if (!ids.has(v.id)) n++;
  }
  return n;
}
export const passport = webMethod(Permissions.Anyone, async (req) => {
  if (!req || !['read','write'].includes(req.op) || !Number.isSafeInteger(req.version)) return {key:'invalid'};
  const supportsFood=req.supportsFood===true;
  const row = await head();
  const version = row ? row.versionNumber : 0;
  if (req.op === 'read') return req.version === version ? {key:'same',version} : packet(row,'ok',supportsFood);
  if (req.version !== version) return packet(row,'race',supportsFood);
  const original = unpack(row);
  let state;
  try {
    state = validateShared(supportsFood ? req.state : preserveRestaurants(original,req.state));
    // Do not let an old or incompatible build silently erase restaurant metadata.
    const food=restaurantIds(original);
    if (state.customIslands.some(p=>food.has(p.id)&&p.category!=='restaurant')) return {key:'invalid'};
  } catch (e) { return {key:'invalid'}; }
  const text = JSON.stringify(state);
  if (text === JSON.stringify(original)) return {key:'saved',version};
  if (removals(original,state)>1) return {key:'bulk'};
  if (Buffer.byteLength(text,'utf8')>820000) return {key:'size'};
  const payload = deflateSync(Buffer.from(text,'utf8')).toString('base64');
  if (payload.length>430000) return {key:'size'};
  if (row && Date.now()-new Date(row._createdDate).getTime()<900) return {key:'busy'};
  const next = version + 1;
  const item = {_id:'pass-'+next,versionNumber:next,title:'UNIQNOTE · '+next,payload};
  try {
    await wixData.insert(TABLE,item,options);
  } catch (err) {
    const newer = await head();
    if (newer && newer.versionNumber>version) return packet(newer,'race',supportsFood);
    throw err;
  }
  // Keep a bounded rollback window for the site owner. Historical copies stay admin-only.
  if (next > 60) {
    try { await wixData.remove(TABLE,'pass-'+(next-60),options); } catch (e) { console.warn('Passport revision retention deferred'); }
  }
  return {key:'saved',version:next};
});
