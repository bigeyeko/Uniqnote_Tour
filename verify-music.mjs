import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const code=read('music-source.inc.js')+'\n'+read('music.inc.js');
const html=read('dist/index.html');
assert.ok(html.includes('id="uqMusicToggle"')&&html.includes('uqMusicDock'));
assert.ok(html.includes('clone.querySelectorAll(\'#uqMusicDock,script[src*="youtube.com/"]\')'));

const handlers={},saved=new Map(),created=[],revoked=[];
let blockDialog=false,stage=false,observe,dock,video,plays=0,pauses=0,destroyed=0;
function node(){
  const kids=new Map();
  return {
    dataset:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v;},
    addEventListener(k,f){this[k]=f;},focus(){},closest(){return null;},
    querySelector(k){if(!kids.has(k))kids.set(k,node());return kids.get(k);},
    querySelectorAll(){return [this.querySelector('first'),this.querySelector('second')];},
    append(child){this.child=child;},replaceChildren(){this.child=null;},remove(){this.removed=true;},
    load(){},play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;},removeAttribute(){}
  };
}
const button=node();
const document={
  hidden:false,body:{append(d){dock=d;}},head:node(),querySelectorAll:()=>[],
  querySelector:k=>k==='dialog[open]'?blockDialog:stage,
  addEventListener:(key,fn)=>{handlers[key]=fn;},
  createElement(name){created.push(name);return node();}
};
const localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
class Player{
  constructor(frame,{events}){video=this;this.frame=frame;this.events=events;}
  getPlayerState(){return this.state;}
  getVideoUrl(){return 'https://www.youtube.com/watch?v='+this.id;}
  playVideo(){plays++;this.state=1;}
  pauseVideo(){pauses++;this.state=2;}
  destroy(){destroyed++;}
}
class MediaURL extends URL{
  static createObjectURL(f){return 'blob:'+f.name;}
  static revokeObjectURL(id){revoked.push(id);}
}
const env={document,localStorage,window:{YT:{Player}},location:new URL('https://example.org/tour/'),
  URL:MediaURL,$:s=>s==='#uqMusicToggle'?button:null,wicon:()=>'',MutationObserver:class{
    constructor(fn){observe=()=>fn([]);}observe(){}
  }};
runInNewContext(code,env);
assert.deepEqual(created,[],'no media before interaction');
button.click();
const q=k=>dock.querySelector(k);
const src=()=>new URL(video.frame.src);
assert.equal(src().pathname,'/embed/ZM57AFIo_tU');
assert.equal(src().searchParams.get('playlist'),'ZM57AFIo_tU,f5q5n4FvgmA');
assert.equal(src().searchParams.get('origin'),'https://example.org');
assert.equal(saved.size,0);
const originalFrame=video.frame;
q('.um-size').onclick();
assert.equal(q('.um-size')['aria-expanded'],'false');
q('.um-size').onclick();
assert.equal(q('.um-size')['aria-expanded'],'true');
assert.equal(video.frame,originalFrame);
assert.equal(destroyed,0,'folding a window must not interrupt the song');
video.events.onReady({target:video});
video.state=1;video.id='f5q5n4FvgmA';video.events.onStateChange({target:video,data:1});
assert.match(q('.um-title').textContent,/고요한 아침/);
blockDialog=true;observe();assert.equal(dock.hidden,true);assert.equal(pauses,1);
stage=true;blockDialog=false;observe();assert.equal(plays,0);
stage=false;observe();assert.equal(plays,1);assert.equal(dock.hidden,false);
video.state=2;document.hidden=true;handlers.visibilitychange();document.hidden=false;handlers.visibilitychange();
assert.equal(plays,1,'a paused player stays paused');
const list='PL0123456789test';
q('input[type=url]').value='https://music.youtube.com/playlist?list='+list+'&si=ignored';
q('form').onsubmit({preventDefault(){}});
assert.equal(src().pathname,'/embed/videoseries');
assert.equal(src().searchParams.get('list'),list);
assert.equal(saved.get('uniqnote-tour-music-v1'),'https://www.youtube.com/playlist?list='+list);
assert.equal(saved.size,1);
const old=video;blockDialog=true;observe();
assert.ok(destroyed>=2,'an unready iframe cannot keep playing invisibly');
blockDialog=false;observe();assert.notEqual(old,video);
assert.equal(src().searchParams.has('autoplay'),false);
q('first').onclick();assert.equal(saved.size,0);
q('.um-original').onclick();
assert.equal(dock.dataset.kind,'link');
assert.equal(q('.um-media').child,null);
document.hidden=true;handlers.visibilitychange();document.hidden=false;handlers.visibilitychange();
assert.equal(q('.um-media').child,null);
q('.um-size').onclick();
const picker=q('input[type=file]');
picker.files=[{name:'track.one.mp3'},{name:'track.two.mp3'}];picker.onchange();
const filePlayer=()=>q('.um-media').child;
assert.equal(filePlayer().src,'blob:track.one.mp3');
q('.um-size').onclick();
q('.um-play').onclick();assert.equal(filePlayer().paused,true);
q('.um-play').onclick();assert.equal(filePlayer().paused,false);
stage=true;observe();assert.equal(filePlayer().paused,true);
stage=false;observe();assert.equal(filePlayer().paused,false);
filePlayer().onended();assert.equal(filePlayer().src,'blob:track.two.mp3');
q('.um-close').onclick();assert.equal(dock.removed,true);assert.equal(button['aria-expanded'],'false');
assert.deepEqual(revoked,['blob:track.one.mp3','blob:track.two.mp3']);
assert.equal(saved.size,0);
console.log('PASS · Boy Meets Girl, album order, playlist settings, visibility, stage and file cleanup');
