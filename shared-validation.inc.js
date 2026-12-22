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
