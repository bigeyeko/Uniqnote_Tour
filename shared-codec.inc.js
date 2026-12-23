// Run in the same closure as DATA. Preserve raw IDs in backups, encode only for the shared API.
const sharedPlaceCodes = new Map(DATA.map((place,n) => [place.id,'p'+n]));
// Wix v1 only accepts two stamp names. Keep unconverted visits byte-compatible.
// Prefix only a reclassified ID on the wire. Never overload user text or loot.
function diningVisitFormat(v,mode) {
  // Backup restoration also runs at startup, before the module's constants.
  if (typeof v?.id!=='string') return v;
  const toDining='meal-v2-m-',toShow='tour-v2-s-';
  const bornMeal=v.id.startsWith('meal-');
  if (mode==='encode') {
    if (v.stampType==='meal') return {...v,id:bornMeal?v.id:toDining+v.id,stampType:'uniqnote'};
    if (v.stampType==='uniqnote'&&bornMeal) return {...v,id:toShow+v.id};
  } else {
    if (v.id.startsWith(toDining)) return {...v,id:v.id.slice(toDining.length),stampType:v.stampType==='uniqnote'?'meal':v.stampType};
    if (v.id.startsWith(toShow+'meal-')) return {...v,id:v.id.slice(toShow.length)};
    // Only the Wix wire format overloads a plain meal- ID. A local backup may
    // legitimately contain this ID with a user-selected concert stamp.
    if (mode==='decode'&&bornMeal&&v.stampType==='uniqnote'&&!v.performed&&!v.lootId) return {...v,stampType:'meal'};
  }
  return v;
}
function diningWireId(v) { return diningVisitFormat(v,'encode').id; }
function checkDiningId(id,seen) {
  if (typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(id)||id in Object.prototype||seen.has(id))
    throw Error('식당 기록 ID가 올바르지 않거나 중복돼요.');
  seen.add(id);
}
function mealWireRecords(state) {
  if (!state.records || typeof state.records!=='object' || Array.isArray(state.records)) return state.records;
  const records = {...state.records};
  for (const place of state.customIslands) {
    if (place.kind!=='custom' || place.category!=='restaurant') continue;
    const row=records[place.id];
    if (!row) continue;
    const seen=new Set();
    records[place.id]={...row,visits:row.visits.map(v=>{
      checkDiningId(v.id,seen);
      if (v.stampType==='meal' && v.id.startsWith('meal-') && (v.performed!==false || v.lootId!=='')) throw Error('식당 도장 정보가 올바르지 않아요.');
      return diningVisitFormat(v,'encode');
    })};
  }
  return records;
}
function encodeShared(state) {
  const raw = validateShared({...state,records:mealWireRecords(state)},sharedPlaceCodes);
  const records = {};
  for (const [id,r] of Object.entries(raw.records)) records[sharedPlaceCodes.get(id) || id] = r;
  return {...raw,records};
}
function decodeShared(wire) {
  const raw = validateShared(wire);
  for (const place of raw.customIslands) {
    if (place.category!=='restaurant') continue;
    const row=raw.records[place.id];
    if (!row) continue;
    const seen=new Set();
    row.visits=row.visits.map(rawVisit=>{
      const v=diningVisitFormat(rawVisit,'decode');
      checkDiningId(v.id,seen);
      return v;
    });
  }
  const records = {};
  for (const [key,r] of Object.entries(raw.records)) records[key.startsWith('custom-') ? key : DATA[Number(key.slice(1))].id] = r;
  return {...raw,records};
}
function safe3wayMerge(base,local,latest) {
  function conflict() {
    const e = new Error('같은 기록을 다른 사람이 먼저 수정했어요. 내 기록을 백업한 뒤 최신 내용을 확인해 주세요.');
    e.code='CONFLICT'; throw e;
  }
  function same(a,b) {
    if (a===b) return true;
    if (!a || !b || typeof a!=='object' || typeof b!=='object') return false;
    return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => Object.prototype.hasOwnProperty.call(b,k) && same(a[k],b[k]));
  }
  function pick(b,l,r) { return same(b,l) ? r : same(b,r) || same(l,r) ? l : conflict(); }
  function byId(b,l,r,combine) {
    const [B,L,R] = [b,l,r].map(rows=>new Map(rows.map(row=>[row.id,row])));
    const rows = [];
    for (const k of new Set([...R.keys(),...L.keys()])) {
      const row = combine(B.get(k),L.get(k),R.get(k));
      if (row) rows.push(row);
    }
    return rows;
  }
  function visit(b,l,r) {
    if (!b || !l || !r) return pick(b,l,r);
    const row = {id:b.id};
    for (const key of ['stampType','memo','with','song','rating','lootId','performed','createdAt']) row[key]=pick(b[key],l[key],r[key]);
    const eatenMenu = pick(b.eatenMenu,l.eatenMenu,r.eatenMenu);
    if (eatenMenu) row.eatenMenu = eatenMenu;
    const datePart = v=>[v.precision,v.date];
    [row.precision,row.date] = pick(datePart(b),datePart(l),datePart(r));
    return row;
  }
  function place(b,l,r) {
    if (![b,l,r].every(p=>p?.category==='restaurant')) return pick(b,l,r);
    // Keep the address, coordinates and district together when merging menu edits.
    const location = ({menu,cuisine,...rest})=>rest;
    const row = pick(location(b),location(l),location(r));
    row.menu = pick(b.menu,l.menu,r.menu);
    const cuisine = pick(b.cuisine,l.cuisine,r.cuisine);
    if (cuisine) row.cuisine = cuisine;
    return row;
  }
  function foodList(b,l,r) {
    if (!b || !l || !r) return pick(b,l,r);
    const name = pick(b.name,l.name,r.name);
    if (same(b.placeIds,r.placeIds)) return {id:b.id,name,placeIds:l.placeIds};
    const [B,L,R] = [b,l,r].map(row=>new Set(row.placeIds));
    // Merge changes per restaurant. Removing one membership cannot erase another addition.
    const placeIds = [...new Set([...R,...L])].filter(id=>pick(B.has(id),L.has(id),R.has(id)));
    return {id:b.id,name,placeIds};
  }
  // A change of stamp and an edit on another device refer to one canonical visit.
  const canonical=state=>decodeShared(encodeShared(state));
  const [b,l,r] = [base,local,latest].map(canonical);
  const owner = pick(b.owner,l.owner,r.owner);
  const customIslands = byId(b.customIslands,l.customIslands,r.customIslands,place);
  const custom = new Set(customIslands.map(i=>i.id));
  const foodLists = byId(b.foodLists || [],l.foodLists || [],r.foodLists || [],foodList);
  const restaurants = new Set(customIslands.filter(p=>p.category==='restaurant').map(p=>p.id));
  if (foodLists.length>100 || foodLists.some(row=>row.placeIds.some(id=>!restaurants.has(id)))) conflict();
  const records = {};
  for (const key of new Set([...Object.keys(r.records),...Object.keys(l.records)])) {
    const [B,L,R] = [b,l,r].map(s=>s.records[key]||{wishlist:false,visits:[]});
    const wishlist = pick(B.wishlist,L.wishlist,R.wishlist);
    const visits = byId(B.visits,L.visits,R.visits,visit);
    if (wishlist || visits.length) {
      if (key.startsWith('custom-') && !custom.has(key)) conflict();
      records[key] = {wishlist,visits};
    }
  }
  return canonical({owner,customIslands,records,foodLists});
}
