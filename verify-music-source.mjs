import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const code=readFileSync(new URL('music-source.inc.js',import.meta.url),'utf8');
const {parseTourMusic,tourMusicURL}=runInNewContext(code+'\n({parseTourMusic,tourMusicURL})',{URL});
const video='f5q5n4FvgmA',list='PL0123456789ABCDEF0123456789Ab_-01';
const youtube='https://www.youtube.com/',music='https://music.youtube.com/';
for(const [type,id,links] of [
  ['video',video,[
    '  '+music+'watch?v='+video+'&si=private  ',
    'https://youtube.com/watch?v='+video+'#t=3',
    'https://youtu.be/'+video+'?t=30',
    'https://m.youtube.com/shorts/'+video+'/',
    youtube+'live/'+video
  ]],
  ['playlist',list,[
    music+'playlist?list='+list+'&si=private',
    music+'watch?v='+video+'&list='+list+'&index=5',
    'https://youtu.be/'+video+'?list='+list,
    youtube+'playlist?list='+list
  ]]
]){
  const source={type,id};
  for(const link of links)assert.deepEqual(structuredClone(parseTourMusic(link)),source);
  const canonical=tourMusicURL(source);
  assert.equal(canonical,youtube+(type==='video'?'watch?v=':'playlist?list=')+id);
  assert.deepEqual(structuredClone(parseTourMusic(canonical)),source);
  const player=new URL(tourMusicURL(source,true));
  assert.equal(player.origin,'https://www.youtube.com');
  assert.equal(player.pathname,'/embed/'+(type==='video'?id:'videoseries'));
  assert.deepEqual(Object.fromEntries(player.searchParams),{
    [type==='video'?'playlist':'list']:id,controls:'1',loop:'1',playsinline:'1',enablejsapi:'1'
  });
}
for(const invalid of [
  null,{},video,'javascript:alert(0)','http://youtu.be/'+video,
  'https://www.youtube.com.fake.invalid/watch?v='+video,
  'https://user:pass@youtu.be/'+video,'https://youtube.com@fake.invalid/watch?v='+video,
  'https://youtu.be:8080/'+video,'https://youtu.be/'+video+'/extra',
  youtube+'redirect?list='+list,music+'watch?v='+video+'&v='+video,
  youtube+'watch?v=short',music+'watch?v='+video+'x',
  youtube+'playlist?list=WL',music+'playlist?list='+list+'&list='+list,
  music+'playlist?list='+list+'%26autoplay%3D1',music+'watch?v='+video+'&list=',
  youtube+'playlist?list='+'A'.repeat(129)
])assert.equal(parseTourMusic(invalid),null);
for(const source of [null,{type:'audio',id:video},{type:'video',id:video+'?x'},{type:'playlist',id:list+'&x=1'}]){
  assert.equal(tourMusicURL(source),'');
  assert.equal(tourMusicURL(source,true),'');
}
console.log('PASS · YouTube Music, playlists, single videos, clean URLs and embed settings');
