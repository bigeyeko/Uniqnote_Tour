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
  function foodSearchUrl(provider,query){
    const q=encodeURIComponent(Array.from(String(query||'').replace(/[\ud800-\udfff]/gu,'').trim()).slice(0,180).join(''));
    if(provider==='naver')return q&&q!=='.'&&q!=='..'?'https://map.naver.com/p/search/'+q:'https://map.naver.com/';
    if(provider==='kakao')return q&&q!=='.'&&q!=='..'?'https://map.kakao.com/link/search/'+q:'https://map.kakao.com/';
    if(provider==='google')return q?'https://www.google.com/maps/search/?api=1&query='+q:'https://www.google.com/maps/';
    return '';
  }
  function parseFoodShare(raw){
    const text=typeof raw==='string'?raw.slice(0,12000).replace(/\r\n?/g,'\n').replace(/[\u200b\u200e\u200f\ufeff]/g,'').trim():'';
    const result={name:'',address:'',url:'',lat:null,lon:null,provider:''};
    const links=text.match(/https?:\/\/[^\s<>"“”‘’]+/ig)||[];
    if(links.length>1)return result; // Never pair one restaurant's label with another's URL.
    if(links.length){
      const cleaned=links[0].replace(/[.,;，。!?]+$/u,'');
      result.url=safeFoodUrl(cleaned)||safeFoodUrl(cleaned.replace(/[\])}]+$/,''));
      if(!result.url)return result;
    }else if(/(?:[a-z][\w+.-]*:\s*\/\/|(?:javascript|data|file|vbscript):|^(?:[a-z0-9-]+\.)+(?:com|kr|me|gl)\/)/i.test(text))return result;
    const u=result.url?new URL(result.url):null;
    result.provider=u?foodLinkProvider(u):'';
    const coord=/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/;
    function setPoint(point){
      const m=coord.exec((point||'').trim());
      if(!m)return false;
      const lat=Number(m[1]),lon=Number(m[2]);
      if(lat>=31&&lat<=40&&lon>=123&&lon<=133){result.lat=lat;result.lon=lon;}
      return true;
    }
    const area='(?:대한민국\\s*)?(?:전남광주통합특별시|서울|부산|대구|대전|인천|광주|울산|세종|경기|강원|전북|전남|충북|충남|경북|경남|경상북|경상남|전라북|전라남|충청북|충청남|제주)(?:특별자치시|특별자치도|특별시|광역시|시|도)?\\s+';
    const addr=new RegExp('^'+area+'(?:(?:[가-힣0-9·.]+(?:시|군|구|읍|면|동|로|길))(?=\\s|$)|[가-힣0-9·.]+(?:로|길)\\d+)');
    const splitAddr=new RegExp('[,·｜|]\\s*(?='+area+')');
    function label(value){
      let s=String(value||'').replace(/\s+/g,' ').trim();
      if(!s||/^(@|place_id:|loc:|cid[:=]|https?:|[+-]?\d+(?:\.\d+)?\s*,\s*[+-]?\d+|[0-9]+$)/i.test(s))return;
      if(addr.test(s)){if(!result.address)result.address=s;return;}
      const parts=s.split(splitAddr,2);
      if(parts.length===2&&addr.test(parts[1])){s=parts[0].trim();if(!result.address)result.address=parts[1];}
      if(!result.name)result.name=s;
    }
    const brand='(?:네이버\\s*지도|카카오\\s*맵|Kakao\\s*Map|Google\\s*(?:Maps?|지도)|구글\\s*지도)';
    const prefix=new RegExp('^\\s*(?:\\['+brand+'\\]|'+brand+'(?=\\s*[\\n:：]|$))[\\s:：]*','i');
    const suffix=new RegExp('\\s*[-–—|]\\s*'+brand+'$','i');
    let lines=(links.length?text.replace(links[0],''):text).replace(prefix,'');
    lines=lines.split('\n').map(line=>line.trim().replace(suffix,'').replace(/^(?:상호명?|장소명|주소|도로명(?:주소)?|지번(?:주소)?)\s*[:：]\s*/,'').trim())
      .filter(line=>line&&/[가-힣a-z0-9一-龥ぁ-んァ-ン]/i.test(line)&&!(/^(?:전화|문의|예약|tel)\s*[:：]|^(?:\+82[- ]?|0\d{1,3}[- ])\d{3,4}[- ]\d{4}|^\d\.\d+\s*[★⭐]/i.test(line)));
    for(const line of lines.slice(0,3)){
      if(setPoint(line))continue;
      if(!result.name||addr.test(line))label(line);
      else if(!result.address&&/\d/.test(line)&&/(?:[가-힣0-9]+(?:로|길|동|리|읍|면)|,\s*South Korea)/i.test(line))result.address=line;
    }
    if(result.provider==='kakao'){
      // A place ID or a shortened link has no name or coordinates of its own.
      const target=/^\/link\/(map|search)\/([^/]+)\/?$/.exec(u.pathname);
      if(target){
        let value='';
        try{value=decodeURIComponent(target[2]);}catch{}
        if(target[1]==='search')label(value);
        else{
          const pin=/^(.+),(-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?)$/.exec(value);
          if(pin){
            label(pin[1]);
            if(result.lat===null)setPoint(pin[2]);
          }
        }
      }
    }else if(u&&!['naver.me','maps.app.goo.gl','goo.gl'].includes(u.hostname)){
      const params=u.searchParams;
      const decode=s=>{try{return decodeURIComponent((s||'').replace(/\+/g,' '));}catch{return '';}};
      const g=result.provider==='google';
      const pathPart=(g?/^\/maps\/(?:place|search)\/([^/]+)/i:/^\/(?:p\/|v5\/)?search\/([^/]+)/i).exec(u.pathname);
      const query=(params.get(g?'query':'placeName')||params.get('q')||params.get('query')||'').trim();
      if(!/\/(?:dir|directions)(?:\/|$)/i.test(u.pathname)){
        for(const v of [decode(pathPart?.[1]),query]){
          if(!v)continue;
          if(result.lat===null&&setPoint(v))continue;
          if(!result.name)label(v);
        }
        if(result.lat===null&&g){
          const data=decode(u.pathname).split('/data=')[1]||params.get('data')||'';
          const pairs=[...data.matchAll(/!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)(?=!|$)/g)];
          if(pairs.length===1)setPoint(pairs[0][1]+','+pairs[0][2]);
        }
        if(result.lat===null&&!g){
          const a=params.get('lat')||params.get('latitude'),b=params.get('lng')||params.get('lon')||params.get('longitude');
          if(a&&b)setPoint(a+','+b);
        }
      }
    }
    result.name=result.name.slice(0,100);result.address=result.address.slice(0,300);
    return result;
  }
