  // Lists reference restaurants, never copies of their details or visits.
  let activeFoodList='';
  function cleanFoodLists(value,restaurants){
    if(!Array.isArray(value))return [];
    const valid=new Set((restaurants||[]).filter(isRestaurant).map(p=>p.id));
    const ids=new Set(),lists=[];
    for(const row of value){
      if(lists.length===100)break;
      if(typeof row?.id!=='string'||!/^list-[A-Za-z0-9_-]{1,95}$/.test(row.id)||ids.has(row.id))continue;
      const name=plain(row.name,40).trim();
      if(!name)continue;
      const places=Array.isArray(row.placeIds)?row.placeIds:[];
      lists.push({id:row.id,name,placeIds:[...new Set(places.filter(id=>valid.has(id)))]});
      ids.add(row.id);
    }
    return lists;
  }
  function foodListsFor(id){
    return (state.foodLists||[]).filter(row=>row.placeIds.includes(id)).map(row=>row.name);
  }
  function currentFoodList(){
    return (state.foodLists||[]).find(row=>row.id===activeFoodList);
  }
  function foodInActiveList(p){
    const row=currentFoodList();
    return !row||row.placeIds.includes(p.id);
  }
  function foodAddToActiveList(placeId){
    const row=currentFoodList();
    if(!row||row.placeIds.includes(placeId))return false;
    row.placeIds.push(placeId);
    return true;
  }
  function foodListBar(){
    const lists=state.foodLists||[];
    const selected=currentFoodList();
    if(!selected)activeFoodList='';
    const tab=(id,name,count)=>`<button type="button" class="fl-tab" data-fl-id="${h(id)}" aria-pressed="${id===activeFoodList}" title="${h(name)}"><span>${h(name)}</span><small>${count}</small></button>`;
    return `<section id="foodLists" aria-label="식당 목록">
      <div class="fl-strip">
        <div class="fl-tabs">${tab('','전체',foodList().length)}${lists.map(row=>tab(row.id,row.name,row.placeIds.length)).join('')}</div>
        ${lists.length<100?'<button type="button" class="dn-btn dn-text" data-fl-new>＋ 새 목록</button>':''}
      </div>
      ${selected?`<div class="fl-tools"><strong>${h(selected.name)}</strong><button type="button" class="dn-btn dn-text" data-fl-edit>목록 편집</button></div>`:''}
    </section>`;
  }
  function bindFoodListBar(){
    const bar=$('#foodLists');
    if(!bar)return;
    const active=bar.querySelector('[aria-pressed="true"]');
    if(active){
      const tabs=active.parentElement;
      tabs.scrollLeft=active.offsetLeft-(tabs.clientWidth-active.offsetWidth)/2;
    }
    bar.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.hasAttribute('data-fl-id')){
        activeFoodList=button.dataset.flId;
        foodHome();
        $('#foodLists [aria-pressed="true"]')?.focus({preventScroll:true});
      }else if(button.hasAttribute('data-fl-new'))foodListEditor();
      else if(button.hasAttribute('data-fl-edit'))foodListEditor(currentFoodList());
    };
  }
  function saveFoodLists(lists,selected){
    state.foodLists=cleanFoodLists(lists,state.customIslands);
    activeFoodList=selected;
    if(!currentFoodList())activeFoodList='';
    const saved=save();
    foodHome();
    if(!saved)toast('이 기기에 저장하지 못했어요. 기록을 백업해 주세요.');
  }
  function foodListNameProblem(name,exceptId){
    if(!name.trim())return '목록 이름을 입력해 주세요.';
    const lists=state.foodLists||[];
    if(!exceptId&&lists.length>=100)return '목록은 100개까지 만들 수 있어요.';
    if(lists.some(row=>row.id!==exceptId&&normal(row.name)===normal(name)))return '이미 있는 목록 이름이에요.';
    return '';
  }
  function foodListChoice(id,label,detail,checked){
    return `<label class="fl-option"><input type="checkbox" name="choice" value="${h(id)}" ${checked?'checked':''}><span>${h(label)}${detail?`<small>${h(detail)}</small>`:''}</span></label>`;
  }
  function foodListForm({title,intro='',label,name='',choices,submit,row,required=true}){
    foodPage(foodHeader(title)+`<form class="dn-main fl-form" id="foodListForm">
      ${intro}
      ${label?`<label for="flName">${label}</label><input id="flName" maxlength="40" autocomplete="off" placeholder="예) 공연 끝나고 갈 곳" value="${h(name)}">`:''}
      <p id="dnError" role="alert"></p>
      ${choices}
      <div class="dn-buttons">
        <button type="button" class="dn-btn dn-outline" data-fl-back>취소</button>
        <button type="submit" class="dn-btn dn-dark">${submit}</button>
      </div>
      ${row?'<button type="button" class="dn-btn dn-delete" data-fl-remove>목록 삭제</button>':''}
    </form>`);
    const form=$('#foodListForm'),field=$('#flName');
    $('[data-fl-back]',form).onclick=()=>foodHome();
    form.onsubmit=e=>{
      e.preventDefault();
      const value=field?.value.trim()||'';
      const problem=(required||value)?foodListNameProblem(value,row?.id):'';
      if(problem){$('#dnError').textContent=problem;field.focus();return;}
      const selected=[...form.querySelectorAll('input[name="choice"]:checked')].map(el=>el.value);
      form.applySelection(value,selected);
    };
    return form;
  }
  function foodListEditor(row){
    const restaurants=foodList(),member=new Set(row?.placeIds||[]);
    const options=restaurants.map(p=>foodListChoice(p.id,p.name,p.address||p.city,member.has(p.id))).join('');
    const choices=options?`<div class="fl-heading"><b>식당 담기</b><span id="flCount"></span></div>
      ${restaurants.length>5?'<input type="search" aria-label="담을 식당 검색" placeholder="식당 이름 또는 주소" id="flSearch">':''}
      <div class="fl-choices">${options}<p class="fl-none" hidden>검색 결과가 없어요.</p></div>`:'';
    const form=foodListForm({title:row?'목록 편집':'새 목록',label:'목록 이름',name:row?.name,choices,submit:row?'저장':'목록 만들기',row});
    if(options){
      const count=()=>$('#flCount').textContent=form.querySelectorAll('input:checked').length+'곳 선택';
      form.onchange=count;count();
      const search=$('#flSearch');
      if(search)search.oninput=()=>{
        const q=normal(search.value);
        let shown=0;
        for(const option of form.querySelectorAll('.fl-option')){
          option.hidden=!normal(option.textContent).includes(q);
          if(!option.hidden)shown++;
        }
        $('.fl-none',form).hidden=!!shown;
      };
    }
    if(row)$('[data-fl-remove]',form).onclick=()=>{
      foodPage(foodHeader('목록 삭제')+`<div class="dn-main">
        <p>‘${h(row.name)}’ 목록만 삭제할까요? 식당 핀과 방문 기록은 그대로 남아요.</p>
        <div class="dn-buttons"><button type="button" class="dn-btn dn-outline" data-fl-cancel>취소</button>
        <button type="button" class="dn-btn dn-dark" data-fl-confirm>목록 삭제</button></div>
      </div>`);
      $('[data-fl-cancel]').onclick=()=>foodListEditor(row);
      $('[data-fl-confirm]').onclick=()=>saveFoodLists(state.foodLists.filter(item=>item.id!==row.id),'');
    };
    form.applySelection=(name,placeIds)=>{
      const updated={id:row?.id||'list-'+uid(),name,placeIds};
      const lists=state.foodLists||[];
      saveFoodLists(row?lists.map(item=>item.id===row.id?updated:item):[...lists,updated],updated.id);
    };
  }
  function foodListPicker(id){
    const p=byId.get(id);
    if(!isRestaurant(p))return;
    const lists=state.foodLists||[];
    const choices=lists.length?`<div class="fl-choices">${lists.map(row=>foodListChoice(row.id,row.name,row.placeIds.length+'곳',row.placeIds.includes(id))).join('')}</div>`:'';
    const label=!lists.length?'목록 이름':lists.length<100?'새 목록 이름 (선택)':'';
    const form=foodListForm({title:'목록에 담기',intro:`<p class="fl-place">${h(p.name)}</p>`,label,choices,submit:'저장',required:!lists.length});
    form.applySelection=(name,ids)=>{
      const checked=new Set(ids);
      const updated=lists.map(row=>{
        const includes=row.placeIds.includes(id);
        if(checked.has(row.id)===includes)return row;
        return {...row,placeIds:includes?row.placeIds.filter(key=>key!==id):[...row.placeIds,id]};
      });
      let selected=checked.has(activeFoodList)?activeFoodList:'';
      if(name){
        selected='list-'+uid();
        updated.push({id:selected,name,placeIds:[id]});
      }
      saveFoodLists(updated,selected);
    };
  }
