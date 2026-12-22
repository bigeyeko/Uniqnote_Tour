  /* Keep the rewards, visit IDs and source links owned by the original renderers. */
  function enhanceAlbum(view){
    if(view==='passport'){
      const icon=$('#passportView .empty-icon');
      if(icon){
        icon.setAttribute('aria-hidden','true');
        icon.innerHTML=`<svg viewBox="0 0 200 112" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
          <path d="M49 31Q76 21 100 34Q126 21 151 31L162 91Q130 84 100 98Q70 84 38 91Z" fill="#ddc590"/>
          <path d="M53 23Q81 19 100 32Q120 19 147 23L156 85Q130 81 100 94Q70 81 44 85ZM100 32V94" fill="#fffdf5"/>
          <g stroke="#b98b4a" stroke-width="1.2"><path d="M60 38q16-2 30 3M59 45q16-2 31 3M58 52q16-2 32 3M57 59q16-2 33 3M56 66q17-2 34 3"/>
          <path d="M61 41l-3 21m15-20-2 15m14-13-2 21" stroke-width="2"/><ellipse cx="55.5" cy="62.5" rx="3.5" ry="2" fill="#b98b4a"/><ellipse cx="68.5" cy="57.5" rx="3.5" ry="2" fill="#b98b4a"/><ellipse cx="80.5" cy="65.5" rx="3.5" ry="2" fill="#b98b4a"/></g>
          <path d="M107 69c13 5 31-1 28-12-2-10-16-3-9 3 9 6 23-2 30-22" stroke-dasharray="3 5"/>
          <path d="m133 20 46-14-19 36-8-14Z" fill="#fffdf5"/><path d="m152 28 27-22-34 18-1 13 8-9Z" fill="#ddc590"/>
          <path d="m28 20 2.5 8L38 31l-7.5 2.5L28 41l-2.5-7.5L18 31l7.5-3ZM177 64l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#be9555" stroke="none"/>
        </svg>`;
      }
      return;
    }
    if(view!=='collections')return;
    const engravings=[
      'M8 13c0-3 1-5 3-5s3 3 2 6l-2 5-4-1ZM7 21l4 1-1 3-4-1ZM24 9c0-3-1-5-3-5s-3 3-2 6l2 5 4-1ZM25 17l-4 1 1 3 4-1Z',
      'M5 20h22l-4 5H9ZM16 19V4l-9 13h9m3-10 6 10h-6ZM5 28q3-2 6 0t6 0 6 0 4 0',
      'M4 22q12-6 24 0M5 25h7m4 0h8M14 20q1-9 7-12M21 8q-9-6-12 3l12-3q7-4 7 4ZM21 8l-3 7q6 0 3-7ZM4 17l3-5 4 5',
      'M12 22V8l13-3v14M12 12l13-3M12 22a4 3 0 1 1-8 0 4 3 0 0 1 8 0ZM25 19a4 3 0 1 1-8 0 4 3 0 0 1 8 0Z',
      'M4 11l6 5 6-10 6 10 6-5-4 12H8ZM9 26h14M16 14l-2 3 2 3 2-3ZM4 7V5m24 2V5',
      'M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3ZM12 5v19m8-16v19M7 16l2-2m6 1 2 2m6-1 2-3',
      'M7 16a9 9 0 0 1 16-6l3 4m0-6v6h-6M25 18A9 9 0 0 1 9 23l-3-4m0 6v-6h6',
      'M5 15a11 11 0 0 1 22 0v8M5 15v8M5 16h5v9H7a2 2 0 0 1-2-2ZM27 16h-5v9h3a2 2 0 0 0 2-2ZM13 15v5m3-8v11m3-8v5',
      'M7 23l2-6L22 4l5 5-13 13-7 1ZM9 17l5 5m5-15 5 5M5 27h23',
      'M16 5a11 11 0 1 1 0 22 11 11 0 1 1 0-22ZM16 10v7l5 2M13 2h6M5 5l3 3m19-3-3 3'
    ];
    const cards=$$('#badgesGrid .badge-card');
    for(const [n,card] of cards.entries()){
      const icon=$('.badge-emblem',card);
      if(!icon||!engravings[n])continue;
      icon.setAttribute('aria-hidden','true');
      icon.innerHTML=`<svg viewBox="0 0 56 60" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
        <path d="M28 2 52 14v27L28 57 4 41V14Z" opacity=".52"/>
        <path d="M28 6 48 16v23L28 52 8 39V16Z" stroke-width="1.3"/>
        <path d="${engravings[n]}" transform="translate(12 12)" stroke-width="1.8"/>
        <path d="m28 43 2 2-2 2-2-2Z" fill="currentColor" stroke="none"/>
      </svg>`;
    }
    const heading=$('#collectionsView .page-heading');
    if(heading){
      let summary=$('.album-tally',heading);
      if(!summary){summary=document.createElement('span');summary.className='album-tally';heading.append(summary);}
      summary.textContent='획득한 칭호  '+cards.filter(c=>c.classList.contains('unlocked')).length+' / '+cards.length;
    }
    for(const card of $$('#regionProgress .region-card')){
      if($('.album-region-link',card))continue;
      const region=REGIONS.find(i=>i.region===$('h3',card)?.textContent);
      if(!region)continue;
      const open=document.createElement('button');
      open.type='button';open.className='album-region-link';
      open.dataset.action='focus-region';open.dataset.id=region.id;
      open.setAttribute('aria-label',region.name+' 여행 지도 열기');
      open.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true"><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2ZM9 4v14m6-12v14"/></svg>';
      card.append(open);
    }
  }
