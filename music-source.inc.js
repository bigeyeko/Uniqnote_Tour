  // Retain only a YouTube ID. Shared links can contain session and tracking parameters.
  function validTourMusic(type,id){
    if(typeof id!=='string')return false;
    if(type==='video')return /^[A-Za-z0-9_-]{11}$/.test(id);
    return type==='playlist'&&/^[A-Za-z0-9_-]{10,128}$/.test(id);
  }
  function parseTourMusic(value){
    if(typeof value!=='string')return null;
    const raw=value.trim();
    if(!/^https:\/\/(?:(?:(?:www|music|m)\.)?youtube\.com|youtu\.be)\//i.test(raw)||/[\s\\]/.test(raw))return null;
    let url;
    try{url=new URL(raw);}catch{return null;}
    const query=url.searchParams,path=url.pathname.replace(/\/$/,'');
    if(query.getAll('list').length>1||query.getAll('v').length>1)return null;
    const list=query.get('list');
    if(list!==null&&!validTourMusic('playlist',list))return null;
    if(url.hostname!=='youtu.be'&&path==='/playlist'){
      return list?{type:'playlist',id:list}:null;
    }
    let video;
    if(url.hostname==='youtu.be')video=path.slice(1);
    else if(path==='/watch')video=query.get('v');
    else video=path.match(/^\/(?:shorts|live)\/([^/]+)$/)?.[1];
    if(!validTourMusic('video',video))return null;
    return list?{type:'playlist',id:list}:{type:'video',id:video};
  }
  function tourMusicURL(source,embed=false){
    const {type,id}=source||{};
    if(!validTourMusic(type,id))return '';
    const base='https://www.youtube.com/',list=type==='playlist';
    if(!embed)return base+(list?'playlist?list=':'watch?v=')+id;
    const player=list?'videoseries?list='+id:id+'?playlist='+id;
    return base+'embed/'+player+'&controls=1&loop=1&playsinline=1&enablejsapi=1';
  }
