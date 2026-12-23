  function helpDialog(){
    const pages=[
      ['첫 도장','첫 무대에 도장을 찍어요',[
        '지도에서 <b>금빛 표식</b>을 고르고 아래쪽 <b>도장 찍기</b>를 눌러요.',
        '방문 날짜는 건너뛰어도 돼요. 그날의 노래와 메모는 <b>추억 더 남기기</b>에 적어요.',
        '<b>유니크노트</b>나 <b>해군홍보단</b> 도장을 고르면 연주가 시작돼요. 기념품이 나올 때까지 기다려 주세요.'
      ],'도장은 여행 도감에, 기념품은 전리품에 모여요.'],
      ['장소','다음 무대를 찾아볼까요?',[
        '오른쪽 <b>＋</b>나 마우스 휠, 두 손가락으로 지도를 확대하면 도시와 섬, 저장한 맛집과 방문 도장이 차례로 보여요.',
        '오른쪽의 겹친 지도 아이콘을 누르면 <b>지도 표시</b>가 열려요. 지역명, 맛집, 도장, 찜과 명소를 따로 고를 수 있어요.',
        '카메라는 <b>명소</b>, 깃발은 <b>가볼 만한 곳</b>이에요. 마우스를 올리거나 한 번 터치하면 이름이 보여요.'
      ],'시·군·구 이름을 누르면 <b>지역 탐험</b>이 열려요. 표시 설정은 이 브라우저에만 기억해요.'],
      ['기록','그날의 기억을 고쳐요',[
        '<b>여행 도감</b>에서 장소를 고르고 고칠 방문 기록의 <b>수정</b>을 눌러요.',
        '날짜, 메모, 노래나 도장을 바꾼 뒤 <b>기억 저장</b>을 눌러요.',
        '같은 장소에 또 갔다면 <b>도장 더 찍기</b>로 새 기록을 남겨요. <b>전리품</b>에서 미수집 카드는 실루엣으로 보여요. 섬에서 직접 찾아보세요.'
      ],'다시 듣기로 그날의 연주를 한 번 더 감상할 수 있어요.'],
      ['식당','식당을 여권에 담아요',[
        '상단 <b>식당</b>에서 상호와 지역을 입력한 후 검색 버튼을 눌러요.',
        '지점을 고른 뒤 자동으로 채워진 정보를 확인하고 저장해요. 위치가 비어 있으면 지도에 핀을 찍어요.',
        '먹은 메뉴를 적고 <b>식당 도장 찍기</b>를 눌러요. 나중에 <b>수정</b>을 누르면 식당 정보와 방문 기록을 따로 고칠 수 있어요.'
      ],'‘새 목록’으로 모음집을 만들고 ‘목록에 담기’로 한 식당을 여러 목록에 넣을 수 있어요.'],
      ['음악','여행에 음악을 더해요',[
        '오른쪽 위 <b>음표</b>를 누르면 유니크노트의 음악을 들을 수 있어요.',
        '<b>음악 선택</b>에서 YouTube Music이나 YouTube의 재생목록 공유 링크를 붙여 넣어요. 다음에 이 브라우저에서 음표를 누르면 같은 목록이 열려요.',
        '<b>기기에서 고르기</b>로 여러 곡을 선택할 수도 있어요. 기기의 파일은 이 창에서만 재생돼요.'
      ],'−로 접고 ＋로 펼쳐요. 한 줄로 듣기를 누르면 YouTube가 새 탭에서 열려요.'],
      ['저장','여행 기록 이어 쓰기',[
        cloudEnabled()?'방문 기록과 찜은 자동으로 저장돼요. 다른 기기에서도 그대로 이어져요.':'방문 기록과 찜, 식당은 이 브라우저에 저장돼요.',
        '저장 상태는 오른쪽 위 메뉴의 <b>기록 관리</b>에서 확인해요.',
        '<b>기록 백업 · JSON</b>으로 사본을 보관하고 <b>백업 불러오기</b>로 복원해요.'
      ],'여행 기록을 파일로 간직하려면 ‘기록 담은 HTML 저장’을 눌러요.']
    ];
    openDialog(`<div id="uqBook"><div class="ub-mast">UNIQNOTE · TOUR NOTES</div><h2 id="dialogTitle">음악 여행 수첩</h2>
      <nav aria-label="사용법 목차">${pages.map(([label],i)=>`<button type="button" data-ub-page="${i}" aria-controls="uqBookPage">${label}</button>`).join('')}</nav>
      <article id="uqBookPage" tabindex="0" aria-live="polite" aria-atomic="true"></article>
      <div class="ub-foot"><button type="button" data-ub-prev>‹ 이전</button><span></span><button type="button" data-ub-next></button></div></div>`);
    const book=$('#uqBook'), panel=$('#uqBookPage'), tabs=Array.from(book.querySelectorAll('[data-ub-page]')), prev=book.querySelector('[data-ub-prev]'),next=book.querySelector('[data-ub-next]');
    let current=0;
    function showPage(i){
      if(i<0||i>=pages.length)return;
      current=i;
      const [,title,steps,tip]=pages[i];
      tabs.forEach((tab,n)=>tab.setAttribute('aria-pressed',String(i===n)));
      panel.innerHTML=`<h3>${title}</h3><ol>${steps.map((line,n)=>`<li><i aria-hidden="true">0${n+1}</i><span>${line}</span></li>`).join('')}</ol><aside>${tip}</aside>`;
      panel.scrollTop=0;
      if(!i&&document.activeElement===prev)tabs[i].focus({preventScroll:true});
      prev.disabled=i===0;
      book.querySelector('.ub-foot span').textContent='0'+(i+1)+' / 0'+pages.length;
      next.textContent=i===pages.length-1?'수첩 닫기':'다음 ›';
    }
    tabs.forEach((tab,i)=>tab.onclick=()=>showPage(i));
    prev.onclick=()=>showPage(current-1);
    next.onclick=()=>current===pages.length-1?closeDialog():showPage(current+1);
    book.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.ctrlKey||e.altKey||e.metaKey)return;
      e.preventDefault();showPage(current+(e.key==='ArrowRight'?1:-1));tabs[current].focus({preventScroll:true});
    };
    showPage(0);tabs[0].focus({preventScroll:true});
  }
