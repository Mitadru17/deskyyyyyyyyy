import {createGame} from './engine.mjs';
import {levels,story} from './levels.mjs';
import {createAudio} from './audio.mjs';

const byId = id => document.getElementById(id);
const cabinet=byId('cabinet'), canvas=byId('game'), cover=byId('cover'), title=byId('title'), action=byId('action');
const hud=byId('hud'), touch=byId('touch'), pause=byId('pause'), rotate=byId('rotate'), sound=byId('sound');
const restart=byId('restart'), notice=byId('notice');
const portrait=matchMedia('(orientation: portrait)');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const getSaved=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
const setSaved=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
const audio=createAudio({muted:getSaved('neon.sound','off')!=='on',music:true});
let muted=getSaved('neon.sound','off')!=='on', manualRotate=getSaved('neon.rotate','off')==='on';
let mode, latest = {}, noticeTimer, modalAction, lastFocusMode, relayScene='';
const inputSources={left:new Set(),right:new Set(),jump:new Set(),dash:new Set()};
const game=createGame(canvas,{levels,reducedMotion:()=>reduce.matches,onUpdate:update,onEvent:event=>{audio.play(event);if(['checkpoint','save'].includes(event.type))say('CHECKPOINT ONLINE');}});
const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:'jump',KeyW:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyX:'dash',KeyK:'dash'};
function source(key,id,on){
  const s=inputSources[key]; if(on)s.add(id);else s.delete(id);
  game.input[key]=s.size>0;
  document.querySelector('[data-input='+key+']').dataset.down=String(s.size>0);
}
function clearControls(){for(const [k,s] of Object.entries(inputSources)){s.clear();source(k,'',false)}}
function say(message){notice.textContent=message;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.hidden=true,1500)}
function focusCanvas(){requestAnimationFrame(()=>canvas.focus({preventScroll:true}))}
function show(modeNext,opts={}){
  if (mode===modeNext && modeNext!=='level-complete')return;
  mode=modeNext;
  const playing=mode==='playing';
  cover.hidden=playing; touch.hidden=!playing;hud.hidden=!playing; pause.hidden=!playing;
  audio.setPaused?.(!playing);
  if (playing){focusCanvas();lastFocusMode=true;return}
  clearControls();
  cover.dataset.mode=mode;
  byId('eyebrow').textContent=opts.label||'BENGALURU / 01:47 AM';
  title.innerHTML=opts.title||'NEON<br><em>ROOFTOPS</em>';
  byId('storyLine').textContent=opts.copy||story.intro;
  action.replaceChildren(document.createTextNode(opts.button||'Start run'),Object.assign(document.createElement('span'),{textContent:' →',ariaHidden:'true'}));
  byId('prompt').textContent=opts.foot||'03 DISTRICTS  /  01 LAST SIGNAL';
  restart.hidden=!['paused','level-complete'].includes(mode);
  modalAction=opts.go||(()=>game.start());
  if(lastFocusMode)requestAnimationFrame(()=>action.focus({preventScroll:true}));
}
function update(n){
  latest=n;
  const index=n.levelIndex??0, level=levels[index]||levels[0];
  byId('district').textContent='DISTRICT '+String(index+1).padStart(2,'0')+' / '+String(levels.length).padStart(2,'0');
  byId('levelName').textContent=level.name;
  byId('score').textContent=(n.levelScore??n.score??0)+' / '+(n.levelTotal??level.collectibles.length);
  const dash=byId('dashState');dash.textContent=n.dashReady===false?'DASH SPENT':'DASH READY';dash.dataset.ready=n.dashReady!==false;
  if (n.state==='playing'||n.state==='running'){relayScene='';show('playing');return}
  if (!reduce.matches && (n.state==='level-complete'||n.state==='won')) {
    const scene=n.state+':'+index;
    if(relayScene!==scene && relayScene!==scene+':shown'){
      relayScene=scene;touch.hidden=true;pause.hidden=true;clearControls();say('RELAY ONLINE');
      setTimeout(()=>{if(relayScene===scene){relayScene=scene+':shown';update(latest)}},950);
      return;
    }
    if(relayScene===scene)return;
  }
  if (n.state==='paused'){show('paused',{label:'RUN ON HOLD',title:'<em>PAUSED.</em>',copy:'Your relay progress is still here.',button:'Resume run',go:()=>game.resume(),foot:'ESC TO RESUME'});return}
  if (n.state==='level-complete' && mode!=='level-complete') {
    show('level-complete',{label:'RELAY '+String(index+1).padStart(2,'0')+' ONLINE',title:'SIGNAL<br><em>RESTORED.</em>',copy:level.after,button:'Next district',go:()=>game.next(),foot:'NEXT // '+(levels[index+1]?.name.toUpperCase()??'LAST SIGNAL')});return
  }
  if (n.state==='won'){
    const runTime=Math.floor(n.time??0), m=String(Math.floor(runTime/60)).padStart(2,'0'), s=String(runTime%60).padStart(2,'0');
    show('won',{label:'TRANSMISSION COMPLETE',title:'CITY<br><em>ONLINE.</em>',copy:story.ending,button:'Run it back',go:()=>game.restart(),foot:`${n.score??0}/${n.total??39} CELLS  /  ${n.deaths??0} FALLS  /  ${m}:${s}`});return
  }
  if(n.state==='ready')show('ready');
}
function togglePause(){if(mode==='playing')game.pause();else if(mode==='paused')game.resume()}
function syncSound(){sound.textContent=muted?'Sound off':'Sound on';sound.setAttribute('aria-label',muted?'Enable sound':'Mute sound');sound.setAttribute('aria-pressed',String(!muted));audio.setMuted(muted)}
function syncOrientation(){const active=manualRotate&&portrait.matches;cabinet.classList.toggle('is-rotated',active);rotate.setAttribute('aria-pressed',String(active));requestAnimationFrame(()=>game.resize?.())}
action.addEventListener('click',()=>{audio.unlock();modalAction?.()});
restart.addEventListener('click',()=>{audio.unlock();game.restart()});
sound.onclick=()=>{muted=!muted;syncSound();setSaved('neon.sound',muted?'off':'on');if(!muted)audio.unlock()};
pause.onclick=togglePause;
rotate.onclick=()=>{if(portrait.matches){manualRotate=!manualRotate;setSaved('neon.rotate',manualRotate?'on':'off');syncOrientation()}else say('YOU’RE ALREADY IN LANDSCAPE')};
portrait.addEventListener('change',syncOrientation);
addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Escape'){if(mode==='playing'||mode==='paused'){e.preventDefault();togglePause()}return}
  const key=keyMap[e.code];if(!key||mode!=='playing')return;
  if((e.code==='Space')&&e.target instanceof HTMLButtonElement&&!e.target.dataset.input)return;
  e.preventDefault();source(key,e.code,true);
});
addEventListener('keyup',e=>{const key=keyMap[e.code];if(key)source(key,e.code,false)});
for(const button of touch.querySelectorAll('[data-input]')){
  const key=button.dataset.input;
  button.addEventListener('pointerdown',event=>{event.preventDefault();button.setPointerCapture?.(event.pointerId);source(key,event.pointerId,true)});
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(evt,event=>source(key,event.pointerId,false));
  button.addEventListener('contextmenu',event=>event.preventDefault());
}
addEventListener('blur',clearControls);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearControls();if(mode==='playing')game.pause()}});
syncSound();syncOrientation();show('ready');
if(new URLSearchParams(location.search).has('qa')){
  window.__gameQA=()=>({...latest, ...(typeof game.snapshot==='function'?game.snapshot():game.snapshot||{}), mode, rotated:cabinet.classList.contains('is-rotated')});
}
