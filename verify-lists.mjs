// Use the real list handlers with small in-memory form and storage fixtures.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const restaurant=(id,name)=>({id,kind:'custom',category:'restaurant',name});
const a=restaurant('custom-a','한옥 <국수>'),b=restaurant('custom-b','공연장 카페');
const state={customIslands:[a,b,{id:'custom-stage',kind:'custom'}],records:{[a.id]:{visits:[{id:'first'}]}}};
const before=structuredClone(state),writes=[];
const form={querySelectorAll:()=>form.selected.map(value=>({value})),selected:[]};
const ui={'#foodListForm':form,'#flName':{focus(){}}};
const api=new Function('state','ui','writes',`
  const $=s=>ui[s]??(ui[s]={}),h=s=>String(s).replaceAll('<','&lt;'),plain=(s,n)=>typeof s==='string'?s.slice(0,n):'';
  const normal=s=>s.toLowerCase().replace(/\\s/g,''),uid=()=>String(writes.length+1);
  const byId=new Map(state.customIslands.map(p=>[p.id,p]));
  const isRestaurant=p=>p?.category==='restaurant',foodList=()=>state.customIslands.filter(isRestaurant);
  const foodHeader=s=>s,foodPage=s=>ui.html=s,foodHome=()=>{},save=()=>writes.push(structuredClone(state));
  ${read('food-lists.inc.js')}
  return {cleanFoodLists,foodListPicker,foodListsFor,foodListBar,foodInActiveList,
    currentFoodList,foodListEditor,foodAddToActiveList};
`)(state,ui,writes);
const submit=(name,...ids)=>{
  ui['#flName'].value=name;form.selected=ids;form.onsubmit({preventDefault(){}});
};
assert.deepEqual(api.cleanFoodLists(undefined,[]),[]);
const source={id:'list-a',name:'  가고 싶은 곳  ',placeIds:[a.id,a.id,'custom-missing','custom-stage']};
assert.deepEqual(api.cleanFoodLists([{},source,source,null,{id:'bad',name:'복제'}],state.customIslands),
  [{...source,name:source.name.trim(),placeIds:[a.id]}]);
const max=api.cleanFoodLists(Array.from({length:110},(_,i)=>({id:'list-'+i,name:'식'.repeat(50)})),[]);
assert.equal(max.length,100);assert.equal(max[0].name.length,40);
api.foodListPicker(a.id);submit('  ');assert.equal(writes.length,0);
assert.ok(!ui.html.includes('<국수>'));
submit('가고 싶은 곳');assert.deepEqual(api.foodListsFor(a.id),['가고 싶은 곳']);
const first=api.currentFoodList().id;
api.foodListEditor();submit('가고싶은곳');assert.equal(writes.length,1);
submit('공연 후 <야식>',a.id,b.id);
assert.deepEqual(api.foodListsFor(a.id),['가고 싶은 곳','공연 후 <야식>']);
assert.match(api.foodListBar(),/&lt;야식/);
api.foodListEditor(api.currentFoodList());submit('공연 후 한 끼',a.id);
assert.ok(api.foodInActiveList(a));assert.ok(!api.foodInActiveList(b));
assert.equal(api.foodAddToActiveList(b.id),true);assert.equal(api.foodAddToActiveList(b.id),false);
assert.deepEqual(api.currentFoodList().placeIds,[a.id,b.id]);
api.foodListPicker(a.id);submit('',first);
assert.deepEqual(api.foodListsFor(a.id),['가고 싶은 곳']);
api.foodListEditor();submit('빈 목록');
assert.equal(api.currentFoodList().placeIds.length,0);
api.foodListEditor(state.foodLists[0]);ui['[data-fl-remove]'].onclick();ui['[data-fl-confirm]'].onclick();
assert.deepEqual(api.foodListsFor(a.id),[]);
assert.deepEqual(api.foodListsFor(b.id),['공연 후 한 끼']);
assert.deepEqual(state.customIslands,before.customIslands);assert.deepEqual(state.records,before.records);
assert.deepEqual(writes.at(-1),state);
console.log('PASS · user-named lists, multi-selection, rename, removal, pin and visit retention');
