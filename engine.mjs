import { idleRigFrame } from './pose-rig.mjs';

/* NIGHT SHIFT // fixed-step platformer runtime, renderer and collision engine. */
export const TUNING = Object.freeze({width:28,height:48,run:307,gravity:1510,jump:610,dash:655,dashSeconds:.21,coyote:.11,jumpBuffer:.12,step:1/120});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const approach=(n,target,d)=>n<target?Math.min(target,n+d):Math.max(target,n-d);
const frac=n=>n-Math.floor(n);
const hash=n=>frac(Math.sin(n*127.1+76.2)*43758.5453123);
const TAU=Math.PI*2;
const basePalette={sky:'#0d1728',haze:'#294059',far:'#192b40',middle:'#20354a',near:'#30475b',edge:'#849cb0',floor:'#18273a',accent:'#65eece',second:'#b7a6ff',warm:'#ffd596',danger:'#ff6e78'};
const defaultArt={idle:'./art/hero-idle.webp',run:['./art/hero-run-a.webp','./art/hero-run-b.webp','./art/hero-run-c.webp','./art/hero-run-b.webp'],jump:'./art/hero-jump.webp',fall:'./art/hero-fall.webp',dash:'./art/hero-dash.webp',land:'./art/hero-land.webp',drone:['./art/drone-a.webp','./art/drone-b.webp','./art/drone-c.webp','./art/drone-b.webp'],collectible:'./art/collectible.webp',spike:'./art/spike.webp',checkpoint:'./art/checkpoint.webp'};
const H=TUNING.height,W=TUNING.width;
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const rectFor=(p,insetX=0,insetY=0)=>({x:p.x-W/2+insetX,y:p.y-H+insetY,w:W-2*insetX,h:H-insetY-1});
const levelHeight=l=>l.height||540;
const padded=(obj,n)=>({x:obj.x-n,y:obj.y-n,w:(obj.w||0)+2*n,h:(obj.h||0)+2*n});
const normArt=(art={})=>Object.fromEntries(Object.entries({...defaultArt,...art}).map(([k,v])=>[k,Array.isArray(v)?v:[v]]));

export function createGame(canvas,options={}){
 const {levels,onUpdate=()=>{},onEvent=()=>{},reducedMotion=false,art,headless=false,auto=true}=options;
 if(!levels?.length)throw new Error('At least one level is required.');
 const g=headless?null:canvas?.getContext('2d',{alpha:false});
 const artFiles=normArt(art);
 const input={left:false,right:false,jump:false,dash:false};
 const prev={jump:false,dash:false};
 const sprites=new Map();
 const load=src=>{
   if(typeof src!=='string'||typeof Image==='undefined')return src??null;
   if(!sprites.has(src)){const im=new Image();im.decoding='async';im.src=src;sprites.set(src,im);}
   return sprites.get(src);
 };
 for(const frames of Object.values(artFiles))for(const f of frames)load(f?.src||f);
 for(const l of levels){
   const bg=Array.isArray(l.background)?l.background:[l.background];
   for(const f of bg)load(f?.src||f);
 }
 const imageReady=im=>!!im&&(im.complete===undefined||im.complete)&&(im.naturalWidth??im.width)>0;
 const levelProps=levels.map(l=>({platforms:l.platforms||[],hazards:l.hazards||[],collectibles:l.collectibles||[],checkpoints:l.checkpoints||[],signs:l.signs||[],decor:l.decor||[]}));
 const total=levelProps.reduce((n,l)=>n+l.collectibles.length,0);
 let idx=0,state='ready',deaths=0,elapsed=0,time=0,RAF=0,last=0,carry=0,mutedAuto=false;
 let player,checkpoint,checkpointIdx=-1,collected=[],particles=[],ghosts=[],view={w:960,h:540},camera={x:0,y:0},deathLeft=0,flash=0,renderTime=0,frameTick=0;
 let backingScale=1,touchSafeY=0,uiTick=-1,lastSignature='',relayAt=null;
 const plaster=new Map();
 const motion=()=>typeof reducedMotion==='function'?reducedMotion():!!reducedMotion;
 const current=()=>levels[idx];
 const props=()=>levelProps[idx];
 const levelScore=()=>collected[idx]?.size||0;
 const score=()=>collected.reduce((n,set)=>n+set.size,0);
 function snapshot(){
   return {state,level:current().name,levelIndex:idx,levelCount:levels.length,score:score(),total,levelScore:levelScore(),levelTotal:props().collectibles.length,deaths,dashReady:!player.dashUsed,time:elapsed,
    player:{x:player.x,y:player.y,vx:player.vx,vy:player.vy,onGround:player.onGround,face:player.face,dashing:player.dashLeft>0},
    camera:{...camera},view:{...view},checkpoint:{...checkpoint}, checkpointIndex:checkpointIdx};
 }
 function update(force=false){
   const s=snapshot(),sig=[s.state,idx,s.score,deaths,s.dashReady,checkpointIdx].join('|');
   if(force||sig!==lastSignature||Math.floor(elapsed*10)!==uiTick){
     lastSignature=sig;uiTick=Math.floor(elapsed*10);onUpdate(s);
   }
 }
 function emit(type,fields={}){onEvent({type,state,levelIndex:idx,x:player.x,y:player.y,...fields});}
 function field(){
   const l=current(), p=current().palette||{};
   return {...basePalette,...p,sky:p.sky||p.top||basePalette.sky,haze:p.haze||p.bottom||basePalette.haze,accent:p.accent||l.accent||basePalette.accent,floor:p.wall||p.floor||basePalette.floor};
 }
 function syncPrev(){prev.jump=!!input.jump;prev.dash=!!input.dash;}
 function resetHero(spawn=checkpoint){
   const onGround=props().platforms.some(b=>Math.abs(spawn.y-b.y)<1&&spawn.x>=b.x-W/2&&spawn.x<=b.x+b.w+W/2);
   player={x:spawn.x,y:spawn.y,vx:0,vy:0,face:1,onGround,coyote:onGround?TUNING.coyote:0,buffer:0,dashLeft:0,dashUsed:false,land:0,anim:0,dust:0};
   particles=[];ghosts=[];flash=0;deathLeft=0;
   setCamera(true);syncPrev();
 }
 function setCamera(instant=false,dt=0){
   const l=current(), right=clamp(player.face*38,-38,38);
   const targetX=clamp(player.x-view.w*(view.w<580?.38:.42)+right,0,Math.max(0,l.width-view.w));
   const targetY=(view.h>levelHeight(l)?(levelHeight(l)-view.h)*.61:clamp(player.y-view.h*.82,0,levelHeight(l)-view.h))+touchSafeY;
   const t=instant||motion()?1:1-Math.exp(-dt*6.5);
   camera.x=mix(camera.x,targetX,t);camera.y=mix(camera.y,targetY,t);
 }
 function loadLevel(next,asState='playing',notify=true){
   idx=next;state=asState;const sp=current().spawn;
   checkpoint={x:sp?.x??60,y:sp?.y??480};
   checkpointIdx=-1;time=0;relayAt=null;resetHero();if(notify)update(true);
 }
 function burst(x,y,color,count,speed=105,spread=TAU){
   if(motion())return;
   for(let i=0;i<count;i++){
     const salt=(frameTick*29+i*13+x*.5)%1000,ang=(hash(salt)-.5)*spread-Math.PI/2,mag=speed*(.30+hash(salt+11)*.75),life=.26+hash(salt+2)*.26;
     particles.push({x,y,vx:Math.cos(ang)*mag,vy:Math.sin(ang)*mag,life,max:life,r:1.3+hash(salt+6)*2.8,color});
   }
 }
 function effects(dt){
   flash=Math.max(0,flash-dt*3.1);
   for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=118*dt;}
   particles=particles.filter(p=>p.life>0);
   for(const ghost of ghosts)ghost.life-=dt;
   ghosts=ghosts.filter(p=>p.life>0);
 }
 function die(cause){
   state='dead';deaths++;deathLeft=.51;
   const p=field();burst(player.x,player.y-H*.55,p.danger,19,165);
   flash=motion()?0:.32;emit('death',{cause});update(true);
 }
 function respawn(){
   state='playing';resetHero();emit('respawn');update(true);
 }
 function hazardShape(h,t=time){
   const speed=h.speed||50,range=h.range||0,x=h.x+(range?Math.sin(t*speed/Math.max(1,range)+(h.phase||0))*range:0);
   return {...h,x,w:h.w||30,h:h.h||24};
 }
 function solveHorizontal(dx){
   if(!dx)return false;
   const before=player.x;
   player.x=clamp(player.x+dx,W/2,current().width-W/2);
   let hit=player.x!==before+dx;
   for(const b of props().platforms){
     if(b.oneWay||!overlap(rectFor(player),b))continue;
     player.x=dx>0?Math.min(player.x,b.x-W/2):Math.max(player.x,b.x+b.w+W/2);
     hit=true;
   }
   if(hit)player.vx=0;
   return hit;
 }
 function solveVertical(dy){
   const p=player,oldFeet=p.y,oldHead=p.y-H;
   p.y+=dy;p.onGround=false;
   if(dy>=0){
     let floor=Infinity;
     for(const b of props().platforms){
       if(p.x+W/2<=b.x+.1||p.x-W/2>=b.x+b.w-.1)continue;
       if(oldFeet<=b.y+1.05&&p.y>=b.y)floor=Math.min(floor,b.y);
     }
     if(floor<Infinity){p.y=floor;p.vy=0;p.onGround=true;}
   }else{
     let ceil=-Infinity;
     for(const b of props().platforms){
       if(b.oneWay||p.x+W/2<=b.x+.1||p.x-W/2>=b.x+b.w-.1)continue;
       const bottom=b.y+b.h;
       if(oldHead>=bottom-1.05&&p.y-H<=bottom)ceil=Math.max(ceil,bottom);
     }
     if(ceil>-Infinity){p.y=ceil+H;p.vy=0;}
   }
 }
 function targetTouch(p,t,width=21,height=56){
   return overlap(rectFor(p),{x:t.x-width,y:t.y-height,w:width*2,h:height+4});
 }
 function tick(dt){
   frameTick++;renderTime+=dt;
   if(state==='paused'||state==='ready'||state==='won'||state==='level-complete')return;
   elapsed+=dt;time+=dt;
   effects(dt);
   if(state==='dead'){
     deathLeft-=dt;
     if(deathLeft<=0)respawn();
     return;
   }
   const p=player,pal=field(), wasGround=p.onGround;
   const move=(input.right?1:0)-(input.left?1:0);
   const j=!!input.jump&&!prev.jump,d=!!input.dash&&!prev.dash;
   const release=!input.jump&&prev.jump;
   syncPrev();
   p.coyote=wasGround?TUNING.coyote:Math.max(0,p.coyote-dt);
   p.buffer=j?TUNING.jumpBuffer:Math.max(0,p.buffer-dt);
   p.land=Math.max(0,p.land-dt);p.anim+=dt;
   if(move&&p.dashLeft<=0)p.face=move;
   if(p.buffer>0&&p.coyote>0&&p.dashLeft<=0){
     p.buffer=0;p.coyote=0;p.onGround=false;p.vy=-TUNING.jump;
     burst(p.x,p.y-2,pal.edge,7,90,Math.PI);emit('jump');
   }
   if(release&&p.vy<-250&&p.dashLeft<=0)p.vy=-250;
   if(d&&!p.dashUsed){
     p.dashUsed=true;p.dashLeft=TUNING.dashSeconds;p.dashY=p.y;
     burst(p.x-p.face*9,p.y-H*.46,pal.accent,13,160);flash=motion()?0:.12;emit('dash');
   }
   const inDash=p.dashLeft>0;
   if(inDash){
     p.dashLeft=Math.max(0,p.dashLeft-dt);
     p.vx=p.face*TUNING.dash;p.vy=0;
     if(!motion()&&frameTick%4===0)ghosts.push({x:p.x,y:p.y,face:p.face,life:.235});
   }else{
     const accel=wasGround?2570:1850,friction=wasGround?2940:1280;
     p.vx=approach(p.vx,move*TUNING.run,(move?accel:friction)*dt);
     p.vy=Math.min(p.vy+TUNING.gravity*dt,920);
   }
   const wall=solveHorizontal(p.vx*dt);
   if(inDash&&wall)p.dashLeft=0;
   const landingVelocity=p.vy;
   solveVertical(p.vy*dt);
   if(p.onGround){
     if(!wasGround){
       p.land=.115;
       if(landingVelocity>270){burst(p.x,p.y-1,pal.edge,9,100,Math.PI);emit('land',{speed:landingVelocity});}
     }
     if(p.dashLeft<=0||!inDash)p.dashUsed=false;
     if(Math.abs(p.vx)>185){
       p.dust+=dt;
       if(p.dust>.13){p.dust=0;burst(p.x-p.face*8,p.y,pal.edge,2,45,Math.PI);}
     }
   }
   if(p.y>levelHeight(current())+95){die('fall');return;}
   for(const h of props().hazards){
     const a=hazardShape(h);
     const inset=h.kind==='drone'?4:2;
     if(overlap(rectFor(p,4,4),{x:a.x+inset,y:a.y+inset,w:a.w-inset*2,h:a.h-inset})){die(h.kind||'spikes');return;}
   }
   const gained=collected[idx];
   for(const [i,c] of props().collectibles.entries()){
     if(gained.has(i))continue;
     if(overlap(rectFor(p),{x:c.x-13,y:c.y-13,w:26,h:26})){
       gained.add(i);burst(c.x,c.y,pal.warm,12,135);emit('collect',{index:i,levelScore:gained.size});
     }
   }
   for(const [i,cp] of props().checkpoints.entries()){
     if(i<=checkpointIdx||!targetTouch(p,cp))continue;
     checkpointIdx=i;checkpoint={x:cp.x,y:cp.y};burst(cp.x,cp.y-33,pal.accent,17,115);emit('checkpoint',{index:i,label:cp.label});
   }
   const exit=current().exit;
   if(exit&&targetTouch(p,exit,24,65)){
     state=idx===levels.length-1?'won':'level-complete';
     relayAt=renderTime;
     burst(exit.x,exit.y-30,pal.accent,27,185);
     emit(state==='won'?'win':'level',{activeLevel:idx});update(true);
     return;
   }
   setCamera(false,dt);
 }
 function step(dt=1/60){
   if(!Number.isFinite(dt)||dt<0)return snapshot();
   carry+=Math.min(dt,5);
   let runs=0;
   while(carry+1e-9>=TUNING.step&&runs++<605){tick(TUNING.step);carry-=TUNING.step;}
   update();draw();
   return snapshot();
 }
 function frame(t){
   if(mutedAuto)return;
   const dt=last?Math.min(.055,(t-last)/1000):0;
   last=t;step(dt);
   RAF=globalThis.requestAnimationFrame(frame);
 }
 function fit(){
   if(!canvas||!g)return;
   const cssW=canvas.clientWidth||canvas.width||960,cssH=canvas.clientHeight||canvas.height||540;
   if(cssW<2||cssH<2)return;
   const dpr=Math.min(2,globalThis.devicePixelRatio||1),targetW=Math.round(cssW*dpr),targetH=Math.round(cssH*dpr);
   backingScale=Math.min(targetH/540,targetW/490);
   view.h=targetH/backingScale;view.w=targetW/backingScale;
   const touchDevice=(globalThis.navigator?.maxTouchPoints||0)>0||globalThis.matchMedia?.('(pointer: coarse)')?.matches;
   touchSafeY=touchDevice&&cssW/cssH>1.1?clamp(38*view.h/cssH,56,98):0;
   if(canvas.width!==targetW||canvas.height!==targetH){canvas.width=targetW;canvas.height=targetH;}
   if(player)setCamera(true);
 }
 function startAnimation(){
   if(!auto||typeof globalThis.requestAnimationFrame!=='function')return;
   mutedAuto=false;last=0;
   if(!RAF)RAF=globalThis.requestAnimationFrame(frame);
 }
 function stop(){mutedAuto=true;last=0;if(RAF)globalThis.cancelAnimationFrame?.(RAF);RAF=0;}
 function start(){if(state==='ready'){state='playing';emit('start');syncPrev();update(true);draw();}startAnimation();}
 function pause(){if(state==='playing'){state='paused';emit('pause');update(true);draw();}}
 function resume(){if(state==='paused'){state='playing';syncPrev();emit('resume');update(true);draw();}startAnimation();}
 function restart(){
   elapsed=0;deaths=0;carry=0;collected=levels.map(()=>new Set());
   loadLevel(0);emit('start',{restart:true});draw();startAnimation();
 }
 function next(){
   if(state==='level-complete'&&idx<levels.length-1){loadLevel(idx+1);emit('chapter');draw();}
 }
 function retry(){if(state==='won'||state==='level-complete'||state==='ready')return;state='playing';resetHero();emit('respawn');update(true);draw();}
 function clearInput(){input.left=input.right=input.jump=input.dash=false;syncPrev();}
 function destroy(){stop();observer?.disconnect();globalThis.removeEventListener?.('resize',resize);}
 const resize=()=>{fit();draw();};
 const observer=g&&typeof ResizeObserver==='function'?new ResizeObserver(resize):null;

 /* Readable, scene-aware vector overlays. External scenery never determines collision. */
 function path(points,fill,stroke,line=1){
   g.beginPath();
   for(const [i,p] of points.entries())i?g.lineTo(...p):g.moveTo(...p);
   if(fill){g.closePath();g.fillStyle=fill;g.fill();}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke();}
 }
 function box(x,y,w,h,r,fill,stroke,line=1){
   g.beginPath();
   if(g.roundRect)g.roundRect(x,y,w,h,Math.min(r,w/2,h/2));else g.rect(x,y,w,h);
   if(fill){g.fillStyle=fill;g.fill();}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke();}
 }
 function line(x,y,u,v,color,w=1){path([[x,y],[u,v]],null,color,w);}
 function circle(x,y,r,fill,stroke,w=1){
   g.beginPath();g.arc(x,y,r,0,TAU);if(fill){g.fillStyle=fill;g.fill();}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
 }
 function alpha(a,fn){g.save();g.globalAlpha*=a;fn();g.restore();}
 function backplate(pal){
   const {w,h}=view, l=current(), t=motion()?0:renderTime;
   const grad=g.createLinearGradient(0,0,0,h);
   grad.addColorStop(0,pal.sky);grad.addColorStop(.72,pal.haze);grad.addColorStop(1,pal.near);
   g.fillStyle=grad;g.fillRect(0,0,w,h);
   const stack=Array.isArray(l.background)?l.background:[l.background];
   let seenImage=false;
   for(const [i,r] of stack.entries()){
     if(!r)continue;
     const conf=typeof r==='string'?{src:r}:r,im=load(conf.src||conf);
     if(!imageReady(im))continue;
     seenImage=true;const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
     const isRepeat=conf.mode==='repeat'||conf.repeat===true;
     const par=conf.parallax??(i?.22:.10),wy=conf.y??0;
     const scale=Math.max(w/iw,h/ih);
     const dw=iw*scale,dh=ih*scale;
     g.save();g.globalAlpha*=conf.opacity??1;
     if(isRepeat){
       const ox=(((camera.x*par)%dw)+dw)%dw;g.drawImage(im,-ox,wy,dw,dh);g.drawImage(im,dw-ox,wy,dw,dh);
     }else{
       const excess=Math.max(0,dw-w), f=clamp(camera.x/Math.max(l.width-w,1),0,1);
       const offset=excess*mix(.21,.79,f*Math.min(1,Math.max(.12,par*2)));
       g.drawImage(im,-offset,wy,dw,dh);
     }
     g.restore();
   }
   if(!seenImage){
     const sx=w*.73-camera.x*.025,sy=h*.22+presetShift(idx);
     const halo=g.createRadialGradient(sx,sy,9,sx,sy,160);halo.addColorStop(0,'rgba(255,204,142,.23)');halo.addColorStop(1,'rgba(255,204,142,0)');
     g.fillStyle=halo;g.fillRect(0,0,w,h);
     circle(sx,sy,30,pal.warm,null);
     alpha(.35,()=>{for(let i=0;i<58;i++){const x=frac(hash(i+7)-camera.x*.00011)*w,y=34+hash(i*5+13)*178;circle(x,y,hash(i+9)>.8?1.3:.65,pal.warm);}});
     skyline(0,112,.13,h*.83,pal.far,pal,idx*19);
     skyline(1,145,.32,h*.95,pal.middle,pal,idx*51);
     skyline(2,112,.56,h*1.08,pal.near,pal,idx*73);
   }else{
     const wash=g.createLinearGradient(0,h*.56,0,h);wash.addColorStop(0,'rgba(6,16,29,.02)');wash.addColorStop(.48,'rgba(6,16,29,.24)');wash.addColorStop(1,'rgba(6,16,29,.54)');
     g.fillStyle=wash;g.fillRect(0,h*.56,w,h*.44);
     middleBuildings(pal);
   }
   alpha(seenImage?.18:.31,()=>{
     for(let i=0;i<11;i++){
       const x=frac(hash(i*5+idx)+t*.012*(.5+hash(i+2))-.0002*camera.x)*w;
       const y=28+hash(i*7+idx+8)*h*.54;
       line(x,y,x+4+hash(i*2)*13,y-2,pal.warm,1);
     }
   });
 }
 function presetShift(n){return (n%3)*-10;}
 function skyline(layer,unit,par,base,fill,pal,seed){
   const {w,h}=view,shift=camera.x*par,begin=Math.floor(shift/unit)-2;
   const scale=[.74,1,1.19][layer];
   for(let j=begin;j<=begin+Math.ceil(w/unit)+4;j++){
     const id=j+seed+layer*300,x=j*unit-shift,wide=Math.floor(73+hash(id+3)*(unit-43));
     const ht=scale*(48+hash(id+1)*128+hash(id+8)*49),top=base-ht;
     g.fillStyle=fill;g.fillRect(x,top,wide,h-top+1);
     const tower=hash(id+83)>.54;
     if(tower){
       g.fillRect(x+wide*.63,top-13,wide*.25,14);
       line(x+wide*.82,top-11,x+wide*.82,top-34,pal.near,1);
       if(layer===1)circle(x+wide*.82,top-34,1.4,pal.danger);
     }
     alpha(.23,()=>{line(x,top,x+wide,top,pal.edge,1);});
     alpha([.15,.24,.20][layer],()=>{
       for(let yy=top+16,row=0;yy<Math.min(base+7,h);yy+=14,row++){
         for(let xx=x+10,col=0;xx<x+wide-7;xx+=13,col++){
           const v=hash(id*7+row*23+col*2);
           if(v>.65){g.fillStyle=v>.79?pal.warm:pal.accent;g.fillRect(xx,yy,4+(layer===2?3:0),2);}
         }
       }
     });
   }
 }
 function middleBuildings(pal){
   const railY=view.h*.88, wide=view.w, travel=camera.x*.52, step=144;
   const count=Math.ceil(wide/step)+4, start=Math.floor(travel/step)-2;
   // Mid-distance silhouettes are deliberately less contrasty than collision edges.
   g.save();
   for(let i=start;i<start+count;i++){
     const seed=i+idx*47,x=i*step-travel, width=50+hash(seed+8)*72,h=16+hash(seed)*56;
     const y=railY-h-(hash(seed+3)*34);
     g.globalAlpha=.43;
     g.fillStyle=idx===0?'#0b2031':idx===1?'#241626':'#211831';
     g.fillRect(x,y,width,view.h-y);
     const crest=width*(.24+hash(seed+6)*.14);
     g.fillRect(x+width*.57,y-8,crest,8);
     g.globalAlpha=.22;
     line(x,y+.5,x+width,y+.5,pal.edge,.9);
     g.globalAlpha=.22;
     for(let k=0;k<6;k++) {
       const rx=x+9+(k%3)*13, ry=y+10+Math.floor(k/3)*10;
       if(hash(seed*13+k)> .29){g.fillStyle=k%2?pal.warm:pal.edge;g.fillRect(rx,ry,4,2);}
     }
     if(idx===2&&hash(seed+9)>.45){
       g.globalAlpha=.42;line(x+width*.36,y,x+width*.36,y-28,pal.far,1.6);
       line(x+width*.22,y-21,x+width*.49,y-21,pal.far,1);
     }
   }
   g.restore();
 }
 function grain(theme){
   if(plaster.has(theme))return plaster.get(theme);
   if(!globalThis.document?.createElement)return null;
   const C=globalThis.document.createElement('canvas');C.width=C.height=56;
   const cg=C.getContext('2d');if(!cg)return null;
   for(let i=0;i<310;i++){
     const x=hash(i+theme*19)*56,y=hash(i*3+12)*56,len=1+hash(i*3+4)*(theme===1?1:3);
     cg.fillStyle=i%4===0?'rgba(211,222,239,.13)':'rgba(3,7,13,.15)';
     cg.fillRect(x,y,len,1);
   }
   const pat=g.createPattern(C,'repeat');plaster.set(theme,pat);return pat;
 }
 function drawPlatform(b,pal){
   const {x,y,w,h}=b,theme=idx%3;
   const trim=b.kind==='relay'?pal.warm:pal.accent;
   const start=Math.max(x,camera.x-81),end=Math.min(x+w,camera.x+view.w+81);
   const bottom=y+h;
   const roof=theme===0?'#3d5866':theme===1?'#72505b':'#51496d';
   const wall=theme===0?'#1c3242':theme===1?'#583446':'#302945';
   g.fillStyle=wall;g.fillRect(x,y,w,h);
   const grad=g.createLinearGradient(0,y,0,y+Math.min(82,h));
   grad.addColorStop(0,roof);grad.addColorStop(.26,wall);grad.addColorStop(1,pal.floor);
   g.fillStyle=grad;g.fillRect(x+1,y+1,w-2,h-1);
   const material=grain(theme);
   if(material){g.fillStyle=material;g.fillRect(x+1,y+2,w-2,h-2);}
   if(h>15){
     // Metal capping has bevel, dark reveal and a bright top only on the actual plane.
     path([[x,y],[x+w,y],[x+w-4,y+5],[x+4,y+5]],roof);
     path([[x,y+5],[x+w,y+5],[x+w,y+13],[x,y+13]],'#101927');
     alpha(.50,()=>line(x+3,y+13,x+w-3,y+13,pal.edge,.8));
   }
   if(h>26){
     g.save();
     if(theme===0){
       // Wet concrete, contraction joints and occasional narrow reflected strips.
       for(let xx=x+18;xx<end;xx+=44){
         if(xx<start)continue;
         g.globalAlpha=.25;line(xx,y+15,xx,y+Math.min(h-4,52),pal.edge,1);
         if(hash(xx+1)>.42){g.globalAlpha=.24;line(xx+5,y+28,xx+25,y+28,pal.accent,1.35);}
       }
       if(h>52){g.globalAlpha=.18;line(x+6,y+47,x+w-6,y+47,pal.edge,1);}
     }else if(theme===1){
       // Bazaar parapets have corrugated panel rhythm and muted rust/cream trim.
       for(let xx=x+6;xx<end-4;xx+=8){
         if(xx<start)continue;
         g.globalAlpha=.27;line(xx,y+15,xx,y+Math.min(h-5,41),'#d98b7b',1.35);
         g.globalAlpha=.34;line(xx+2,y+15,xx+2,y+Math.min(h-5,41),'#231724',1.8);
       }
       g.globalAlpha=.37;line(x+6,y+Math.min(43,h-4),x+w-6,y+Math.min(43,h-4),'#bba493',1.4);
     }else{
       // Ridge equipment is stamped, vented and interrupted by prefabricated panels.
       for(let xx=x+16;xx<end-29;xx+=59){
         if(xx<start)continue;
         g.globalAlpha=.34;box(xx,y+17,29,Math.min(17,h-19),2,'#131729',pal.second,.8);
         g.globalAlpha=.39;
         for(let v=0;v<4;v++)line(xx+5,y+21+v*2,xx+22,y+21+v*2,pal.edge,.85);
       }
     }
     g.restore();
   }
   alpha(.78,()=>line(x,y+.65,x+w,y+.65,trim,1.35));
   alpha(.44,()=>line(x+5,y+3.5,x+w-5,y+3.5,trim,1));
   if(w>24&&h>10){alpha(.45,()=>{circle(x+7,y+8,1.0,pal.edge);circle(x+w-7,y+8,1.0,pal.edge);});}
   alpha(.25,()=>line(x+1,y+10,x+1,Math.min(bottom,y+62),pal.edge,1));
 }
 function crossingMarks(pal){
   // Derive markings from geometry so art cannot add a false landing surface.
   const main=props().platforms.filter(b=>b.h>32);
   for(let i=0;i<main.length-1;i++){
     const from=main[i],to=main[i+1],lx=from.x+from.w,gap=to.x-lx;
     if(gap<275)continue;
     if(lx<camera.x-50||lx>camera.x+view.w+gap+40)continue;
     alpha(.78,()=>{
       for(let j=0;j<3;j++){
         const u=lx-48+j*10,y=from.y+9;
         path([[u,y-4],[u+4,y],[u,y+4]],null,pal.warm,1.35);
       }
       for(let j=0;j<3;j++){
         const u=to.x+8+j*8,y=to.y+8;
         line(u,y-3,u,y+3,pal.accent,1.5);
       }
     });
   }
 }
 function relayWindows(pal){
   const ex=current().exit;
   if(!ex||Math.abs(ex.x-camera.x-view.w*.55)>view.w*.68+360)return;
   const elapsed=relayAt===null?-1:(motion()?4:renderTime-relayAt);
   const base=ex.y-46;
   // Chosen world-space apartments, drawn behind playable infrastructure.
   for(let block=0;block<7;block++){
     const x=ex.x-319+block*58, ht=35+hash(block+idx*43)*33,y=base-ht;
     g.save();g.globalAlpha=.63;g.fillStyle=idx===0?'#173545':idx===1?'#432a3a':'#322941';
     g.fillRect(x,y,52,ht+44);g.globalAlpha=.24;line(x,y,x+52,y,pal.edge,1);
     for(let row=0;row<3;row++)for(let col=0;col<4;col++){
       const t0=(6-block)*.112+row*.045+hash(row*31+col+block*13)*.17;
       const power=elapsed<0?0:clamp((elapsed-t0)/.19,0,1);
       const rx=x+6+col*11,ry=y+6+row*11;
       g.globalAlpha=power>0?.22+power*.68:.31;g.fillStyle=power>0?pal.warm:'#080e18';
       g.fillRect(rx,ry,6,4);
       if(power>.65){g.globalAlpha=.19*power;g.fillRect(rx-2,ry-1,10,6);}
     }
     g.restore();
   }
 }
 function drawHazard(h,pal){
   const a=hazardShape(h),{x,y,w,h:hh}=a;
   const t=motion()?0:renderTime;
   if(a.kind==='drone'){
     const cy=y+hh*.52;
     const frames=artFiles.drone||[], f=frames[Math.floor(t*8)%frames.length], im=load(f?.src||f);
     if(imageReady(im))g.drawImage(im,x-6,y-5,w+12,hh+10);
     else{
       box(x+4,y+4,w-8,hh-8,5,pal.floor,pal.danger,1.3);
       line(x-3,cy,x+5,cy,pal.danger,2);line(x+w-5,cy,x+w+3,cy,pal.danger,2);
       line(x-1,y+7,x+7,y+7,pal.edge,2);line(x+w-7,y+7,x+w+1,y+7,pal.edge,2);
       circle(x+w/2,cy,3.1,pal.danger);
     }
     alpha(.15+(Math.sin(t*8)+1)*.035,()=>{path([[x+w*.38,cy+4],[x+w*.04,cy+34],[x+w*.96,cy+34],[x+w*.62,cy+4]],pal.danger);});
     return;
   }
   if(a.kind==='laser'||a.kind==='electric'||a.kind==='beam'){
     const im=load(artFiles.laser?.[0]?.src||artFiles.laser?.[0]);
     alpha(.23,()=>box(x-3,y-3,w+6,hh+6,3,pal.danger));
     box(x,y,w,hh,2,pal.floor,pal.danger,1);
     if(imageReady(im)){
       for(let bx=x;bx<x+w-0.5;bx+=24)g.drawImage(im,bx,y,Math.min(24,x+w-bx),hh);
     }else{
       for(let bx=x+3;bx<x+w-3;bx+=8)line(bx,y+hh-3,Math.min(x+w-2,bx+7),y+3,pal.danger,1.4);
     }
     return;
   }
   const im=load(artFiles.spike?.[0]?.src||artFiles.spike?.[0]);
   if(imageReady(im)){g.drawImage(im,3,17,90,61,x,y,w,hh);line(x,y+hh-.6,x+w,y+hh-.6,pal.danger,1);return;}
   const n=Math.max(1,Math.ceil(w/13));
   const part=w/n;
   for(let i=0;i<n;i++){
     path([[x+i*part,y+hh],[x+(i+.52)*part,y+2],[x+(i+1)*part,y+hh]],pal.danger);
     alpha(.56,()=>path([[x+i*part+2,y+hh],[x+(i+.52)*part,y+5],[x+(i+.42)*part,y+hh]],pal.floor));
   }
   line(x,y+hh-.6,x+w,y+hh-.6,pal.danger,1);
 }
 function drawToken(c,i,pal){
   const t=motion()?0:renderTime;
   const yy=c.y+Math.sin(t*3.4+i*.82)*3.5,pulse=1+Math.sin(t*5+i)*.10;
   const frames=artFiles.collectible||artFiles.token||[];
   const f=frames[Math.floor(t*7)%frames.length], im=load(f?.src||f);
   alpha(.13,()=>circle(c.x,yy,13*pulse,pal.warm));
   if(imageReady(im)){g.drawImage(im,c.x-13,yy-13,26,26);return;}
   const diamond=(r)=>[[c.x,yy-r],[c.x+r*.68,yy],[c.x,yy+r],[c.x-r*.68,yy],[c.x,yy-r]];
   path(diamond(8.9),pal.warm,pal.warm,.9);
   path(diamond(4.7),pal.floor);circle(c.x,yy,1.2,pal.warm);
 }
 function drawCheckpoint(c,i,pal){
   const active=i<=checkpointIdx,color=active?pal.accent:pal.edge;
   box(c.x-10,c.y-5,20,5,2,pal.floor,color,1);
   line(c.x,c.y-7,c.x,c.y-38,color,2.5);
   alpha(active?.23:.08,()=>circle(c.x,c.y-39,18,color));
   path([[c.x,c.y-45],[c.x+7,c.y-38],[c.x,c.y-31],[c.x-7,c.y-38],[c.x,c.y-45]],active?color:pal.floor,color,1.5);
   const f=artFiles.checkpoint?.[0],im=load(f?.src||f);
   if(imageReady(im))alpha(active?1:.58,()=>g.drawImage(im,c.x-17,c.y-55,34,34));
   else if(active)circle(c.x,c.y-38,2.5,pal.floor);
 }
 function drawDoor(c,pal,lastLevel){
   const x=c.x-16,y=c.y-67,w=32,h=67,col=lastLevel?pal.warm:pal.accent;
   alpha(.20,()=>box(x-8,y-8,w+16,h+8,8,col));
   box(x,y,w,h,4,pal.floor,col,2);box(x+5,y+7,w-10,h-8,2,null,col,1);
   for(let yy=y+13;yy<y+h-4;yy+=5)alpha(.22,()=>line(x+7,yy,x+w-7,yy,col,.85));
   const mid=y+h*.54;
   path([[c.x-6,mid],[c.x+6,mid],[c.x+1,mid-4]],null,col,1.8);
   line(c.x+6,mid,c.x+1,mid+4,col,1.8);
   g.save();g.fillStyle=col;g.font='700 9px ui-monospace, monospace';g.textAlign='center';g.fillText(lastLevel?'EXTRACT':'RELAY',c.x,y-11);g.restore();
 }
 function sign(s,pal){
   if(!s.text)return;
   const lines=String(s.text).split('\n');
   const size=s.size||10;
   g.save();g.font='700 '+size+'px ui-monospace, monospace';g.textAlign='center';g.textBaseline='middle';
   const w=Math.max(...lines.map(l=>g.measureText(l).width))+17,h=lines.length*(size+3)+8;
   box(s.x-w/2,s.y-h/2,w,h,3,pal.floor,pal.edge,.8);g.fillStyle=pal.warm;
   lines.forEach((l,i)=>g.fillText(l,s.x,s.y+(i-(lines.length-1)/2)*(size+3)));g.restore();
 }
 function heroState(p){
   if(p.dashLeft>0)return 'dash';
   if(!p.onGround)return p.vy<0?'jump':'fall';
   if(p.land>0)return 'land';
   if(Math.abs(p.vx)>36)return 'run';
   return 'idle';
 }
 function drawHero(p,pal,isGhost=false){
   const key=isGhost?'dash':heroState(p);
   const list=artFiles[key]||[];
   const phase=key==='run'?Math.floor((p.anim||0)*16)%list.length:0;
   const f=list[phase]||list[0],im=load(f?.src||f);
   g.save();g.translate(p.x,p.y);g.scale(p.face||1,1);
   if(imageReady(im)){
     const ih=im.naturalHeight||im.height,iw=im.naturalWidth||im.width;
     const offX=f?.pivotX??iw/2,offY=f?.pivotY??ih*218/224, scale=f?.scale??59/ih;
     const frameImage=key==='idle'?idleRigFrame(im,p.anim||0,motion()):im;
     if(!isGhost){
       g.shadowBlur=clamp(backingScale*3,2,5);
       g.shadowColor=['rgba(163,226,255,.78)','rgba(255,192,145,.75)','rgba(224,198,255,.77)'][idx%3];
     }
     g.drawImage(frameImage,-offX*scale,-offY*scale,iw*scale,ih*scale);
   }else{
     const stride=key==='run'?Math.sin((p.anim||0)*26)*6:0;
     const lean=key==='dash'?8:key==='run'?3:0;
     box(-7+lean,-48,22,24,9,pal.floor,pal.edge,1.3);
     circle(7+lean,-33,5.9,pal.warm);
     box(-10+lean,-28,22,17,5,pal.floor,pal.edge,1.3);
     line(-3,-19,-8+stride,-2,pal.edge,4);line(4,-16,6-stride,-2,pal.edge,4);
     line(-11+stride,-2,-4+stride,-2,pal.warm,2);line(2-stride,-2,10-stride,-2,pal.warm,2);
   }
   g.restore();
 }
 function simpleDecor(d,pal){
   const {x,y}=d;if(!Number.isFinite(x)||!Number.isFinite(y))return;
   const color=d.color||pal.near;
   if(d.kind==='antenna'){
     line(x,y,x,y-38,color,2);line(x-8,y-32,x+8,y-32,color,2);line(x-5,y-25,x+5,y-25,color,1);circle(x,y-38,1.7,pal.danger);return;
   }
   if(d.kind==='vent'){
     box(x-13,y-16,26,16,2,color,pal.edge,.7);
     for(let xx=x-7;xx<x+10;xx+=4)line(xx,y-12,xx,y-5,pal.edge,1);
     return;
   }
   const im=load(d.src||artFiles[d.kind]?.[0]?.src||artFiles[d.kind]?.[0]);
   if(imageReady(im)){const w=d.w||40,h=d.h||40;g.drawImage(im,x-w/2,y-h,w,h);}
 }
 function draw(){
   if(!g||!player)return;
   g.setTransform(backingScale,0,0,backingScale,0,0);
   const p=field(),l=current(),visible=(x,w=0)=>x+w>camera.x-140&&x<camera.x+view.w+140;
   backplate(p);
   g.save();g.translate(-camera.x,-camera.y);
   relayWindows(p);
   for(const d of props().decor)if(visible(d.x,d.w))simpleDecor(d,p);
   for(const b of props().platforms)if(visible(b.x,b.w))drawPlatform(b,p);
   crossingMarks(p);
   for(const signObj of props().signs)if(visible(signObj.x))sign(signObj,p);
   for(const h of props().hazards)if(visible(h.x-(h.range||0),h.w+2*(h.range||0)))drawHazard(h,p);
   for(const [i,c] of props().collectibles.entries())if(visible(c.x)&&!collected[idx].has(i))drawToken(c,i,p);
   for(const [i,c] of props().checkpoints.entries())if(visible(c.x))drawCheckpoint(c,i,p);
   if(l.exit&&visible(l.exit.x))drawDoor(l.exit,p,idx===levels.length-1);
   if(state!=='dead'){
     if(player.onGround)alpha(.33,()=>{g.beginPath();g.ellipse(player.x,player.y+1,15,2.6,0,0,TAU);g.fillStyle=p.floor;g.fill();});
     if(!motion())for(const ghost of ghosts)alpha(ghost.life/.235*.24,()=>drawHero(ghost,p,true));
     drawHero(player,p);
   }
   for(const mote of particles)alpha(mote.life/mote.max,()=>circle(mote.x,mote.y,mote.r,mote.color));
   g.restore();
   if(flash>0&&!motion())alpha(flash*.24,()=>{g.fillStyle=state==='dead'?p.danger:p.accent;g.fillRect(0,0,view.w,view.h);});
   g.setTransform(1,0,0,1,0,0);
 }
 collected=levels.map(()=>new Set());
 loadLevel(0,'ready',false);fit();draw();queueMicrotask(()=>update(true));
 if(observer)observer.observe(canvas);else if(g)globalThis.addEventListener?.('resize',resize);
 startAnimation();
 return {input,snapshot,step,draw,start,pause,resume,restart,next,retry,stop,destroy,clearInput,resize};
}
