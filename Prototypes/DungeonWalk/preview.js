/* Source pixels are never rewritten. The manifest supplies calibrated source rectangles. */
const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d'),strip=document.querySelector('#frames'),fx=strip.getContext('2d');
const wallOverlay=document.createElement('canvas');
wallOverlay.width=canvas.width;
wallOverlay.height=canvas.height;
const wallOverlayContext=wallOverlay.getContext('2d');
function makeRadialSprite(stops){
 const c=document.createElement('canvas');c.width=128;c.height=128;
 const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
 for(const [t,col] of stops)grad.addColorStop(t,col);
 g.fillStyle=grad;g.fillRect(0,0,128,128);return c;
}
const contactShadowImg=makeRadialSprite([[0,'rgba(26,18,12,.72)'],[.52,'rgba(26,18,12,.38)'],[1,'rgba(26,18,12,0)']]);
const torchPoolImg=makeRadialSprite([[0,'rgba(255,214,128,.62)'],[.45,'rgba(255,176,78,.28)'],[1,'rgba(255,150,52,0)']]);
const blueGlowImg=makeRadialSprite([[0,'rgba(92,216,255,.52)'],[.48,'rgba(56,164,255,.22)'],[1,'rgba(40,120,255,0)']]);
const goldGlowImg=makeRadialSprite([[0,'rgba(255,224,120,.54)'],[.50,'rgba(255,186,70,.20)'],[1,'rgba(255,160,40,0)']]);
const dioramaLightImg=makeRadialSprite([[0,'rgba(255,246,218,.18)'],[.55,'rgba(255,238,196,.07)'],[1,'rgba(255,232,180,0)']]);
function drawContactShadow(target,x,y,rx,ry,alpha=.46){
 target.save();target.globalAlpha=alpha;
 target.drawImage(contactShadowImg,x-rx,y-ry,rx*2,ry*2);
 target.restore();
}
const images={},T=64,OX=100,OY=196,IDLE_FRAME=1;
let frame=IDLE_FRAME,playing=false,stepping=false,debug=false,door=false,layout='hall',last=0,acc=0,pushing=null;
let player={x:2,y:5},crate={x:5,y:4},plate={x:7,y:4};const keys=new Set();
let direction='east',plateBlend=0,actualMoving=false;
const roomNames={hall:'战斗大厅',elbow:'L 形回廊',puzzle:'机关房',arena:'史莱姆战斗房'};
const linkedRooms={hall:'elbow',elbow:'hall'};
const roomProgress=new Map();
const nativeMaterials=new Map();
const tintedMaterials=new Map();
let requireNorthRelease=false;
let arrivedInElbow=false;
let questStage='gate';
let questNotice='';
let sceneTime=0;
const effects=[];
const popups=[];
const brokenProps=new Set();
const roomLoot=new Map();
let gems=0;
let bombs=KIT.abilities?.bomb_count??3;
let arrows=KIT.abilities?.arrow_count??5;
let arrowCooldown=0;
const activeArrows=[];
const defeatedBats=new Set();
let comboCount=0,comboTimer=0;
let crystalState='blue',spikeInvuln=0;
let crystalRedImg=null;
let exploreSwing=null;
let spinAttack=null;
let swordHolding=false,swordCharge=0,chargeChimed=false;
const activeBombs=[];
let runStarted=false,runTime=0,bestTime=null;
let elderDialog='';
let dash=null,dashCooldown=0;
let shakeTime=0,shakeDuration=0,shakeMag=0;
let soundEnabled=true,audioCtx=null;
function ensureAudio(){
 if(!soundEnabled)return null;
 try{
  if(!audioCtx){
   const Ctx=window.AudioContext||window.webkitAudioContext;
   if(Ctx)audioCtx=new Ctx();
  }
  if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume();
  return audioCtx;
 }catch{return null;}
}
function tone(ctxA,freq,freqEnd,dur,type='triangle',vol=.12,delay=0){
 const now=ctxA.currentTime+delay;
 const osc=ctxA.createOscillator(),gain=ctxA.createGain();
 osc.type=type;osc.frequency.setValueAtTime(freq,now);
 if(freqEnd!==freq)osc.frequency.exponentialRampToValueAtTime(Math.max(20,freqEnd),now+dur);
 gain.gain.setValueAtTime(.0001,now);
 gain.gain.linearRampToValueAtTime(vol,now+.01);
 gain.gain.exponentialRampToValueAtTime(.0001,now+dur);
 osc.connect(gain);gain.connect(ctxA.destination);
 osc.start(now);osc.stop(now+dur+.02);
}
function playSfx(name){
 const a=ensureAudio();
 if(!a)return;
 try{
  if(name==='slash'){tone(a,520,210,.09,'triangle',.09);tone(a,880,320,.07,'sine',.05,.01);}
  else if(name==='hit'){tone(a,210,75,.11,'square',.10);tone(a,460,160,.08,'triangle',.09);}
  else if(name==='smash'){tone(a,280,95,.12,'sawtooth',.08);tone(a,640,240,.08,'triangle',.08,.02);}
  else if(name==='gem'){tone(a,988,988,.08,'sine',.10,0);tone(a,1319,1319,.16,'triangle',.11,.06);}
  else if(name==='key'){tone(a,880,880,.08,'triangle',.10,0);tone(a,1109,1109,.08,'triangle',.10,.06);tone(a,1319,1319,.18,'sine',.11,.12);}
  else if(name==='chest'){tone(a,523,523,.10,'triangle',.11,0);tone(a,659,659,.10,'triangle',.11,.08);tone(a,784,784,.10,'triangle',.11,.16);tone(a,1047,1047,.26,'sine',.13,.24);}
  else if(name==='heal'){tone(a,784,784,.08,'sine',.09,0);tone(a,988,988,.08,'sine',.10,.06);tone(a,1175,1175,.10,'sine',.10,.12);tone(a,1568,1568,.20,'triangle',.11,.18);}
  else if(name==='door'){tone(a,140,86,.18,'triangle',.13,0);tone(a,320,220,.07,'sine',.06,.11);}
  else if(name==='hurt'){tone(a,240,105,.18,'sawtooth',.10,0);tone(a,170,80,.16,'square',.07,.04);}
  else if(name==='portal'){tone(a,440,880,.20,'sine',.09,0);tone(a,660,1320,.22,'triangle',.08,.05);}
  else if(name==='push'){tone(a,130,90,.09,'triangle',.09,0);}
  else if(name==='dash'){tone(a,340,150,.11,'triangle',.08,0);tone(a,620,240,.08,'sine',.05,.02);}
  else if(name==='talk'){tone(a,587,660,.07,'sine',.08,0);tone(a,784,880,.09,'triangle',.08,.06);}
  else if(name==='chargeReady'){tone(a,1175,1568,.12,'sine',.09,0);tone(a,1568,2093,.14,'triangle',.08,.06);}
  else if(name==='spin'){tone(a,380,920,.14,'triangle',.11,0);tone(a,760,310,.20,'sine',.10,.06);tone(a,1180,520,.16,'triangle',.07,.10);}
  else if(name==='fuse'){tone(a,720,480,.07,'square',.05,0);}
  else if(name==='boom'){tone(a,130,36,.32,'sawtooth',.16,0);tone(a,92,28,.36,'triangle',.16,.02);tone(a,260,55,.18,'square',.09,0);}
  else if(name==='bow'){tone(a,680,1040,.06,'triangle',.09,0);tone(a,420,260,.08,'sine',.07,.03);}
  else if(name==='buy'){tone(a,659,659,.07,'triangle',.10,0);tone(a,880,880,.08,'triangle',.11,.06);tone(a,1319,1319,.16,'sine',.12,.12);}
  else if(name==='crystal'){tone(a,660,990,.11,'sine',.10,0);tone(a,990,1320,.14,'triangle',.09,.06);}
  else if(name==='stairs'){tone(a,440,352,.09,'triangle',.09,0);tone(a,330,250,.14,'triangle',.08,.08);}
  else if(name==='victory'){tone(a,523,523,.10,'triangle',.11,0);tone(a,659,659,.10,'triangle',.11,.09);tone(a,784,784,.10,'triangle',.11,.18);tone(a,1047,1047,.16,'triangle',.12,.27);tone(a,1319,1319,.30,'sine',.13,.38);}
 }catch{}
}
function triggerShake(mag=4,dur=.14){
 shakeMag=Math.max(shakeMag,mag);shakeDuration=dur;shakeTime=dur;
}
function spawnPopup(text,x,y,color='#ffe694'){
 popups.push({text,x,y,color,age:0,duration:.72});
}
const COMBAT=KIT.combat;
const facing={east:[1,0],south:[0,1],west:[-1,0],north:[0,-1]};
const attackHalfAngle=Math.acos(COMBAT.attack_dot);
let battle=newBattle();
function newBattle(){
 const [x,y]=COMBAT.enemy_spawn;
 return {heroHp:COMBAT.hero_hp,enemyHp:COMBAT.enemy_hp,enemy:{x,y},enemyPhase:'chase',
  enemyTimer:0,elapsed:0,attack:null,hurt:0,hurtDirection:'east',invulnerable:0,enemyHurt:0,
  potion:null,potionDropped:false,potionCollected:false,escaped:false};
}
function spawnVfx(id,x,y,size=76,duration=.36,rise=14){
 effects.push({id,x,y,size,age:0,duration,rise});
}
function activeLoot(){
 if(!roomLoot.has(layout))roomLoot.set(layout,[]);
 return roomLoot.get(layout);
}
function spawnLoot(id,fromX,fromY,toX,toY){
 activeLoot().push({id,fromX,fromY,x:toX,y:toY,age:0,value:KIT.loot_values?.[id]||1});
}
function smashPropsInArc(swingDir){
 const props=KIT.room_props?.[layout]||[];
 const [fx,fy]=facing[swingDir];
 for(let i=0;i<props.length;i++){
  const prop=props[i];
  const key=`${layout}:${i}`;
  if(!prop.breakable||brokenProps.has(key))continue;
  const dx=prop.x-player.x,dy=prop.y-player.y;
  const dist=Math.hypot(dx,dy);
  const aimed=dist<.001||(fx*dx+fy*dy)/dist>=COMBAT.attack_dot-.12;
  if(aimed&&dist<=COMBAT.attack_range+.18){
   brokenProps.add(key);
   spawnVfx('vfx_dust',prop.x,prop.y-.12,68,.42,8);
   spawnVfx('vfx_sparks',prop.x,prop.y-.22,64,.36,14);
   playSfx('smash');
   triggerShake(3.2,.12);
   const toX=Math.max(1.1,Math.min(10.9,prop.x+(prop.x<6?.58:-.58)));
   const toY=Math.max(1.1,Math.min(6.9,prop.y+(prop.y<4?.46:-.46)));
   spawnLoot(prop.loot||'loot_gem_green',prop.x,prop.y-.1,toX,toY);
  }
 }
}
function updateLoot(dt){
 const drops=activeLoot();
 for(let i=drops.length-1;i>=0;i--){
  const item=drops[i];
  item.age+=dt;
  if(item.age>=.18&&Math.hypot(player.x-item.x,player.y-item.y)<=.65){
   gems+=item.value;
   spawnVfx('vfx_sparks',item.x,item.y-.22,62,.36,16);
   spawnPopup(`+${item.value}`,item.x,item.y-.42,item.id==='loot_gem_blue'?'#7ee2ff':item.id==='loot_coin'?'#ffe480':'#8cf5a8');
   playSfx('gem');
   drops.splice(i,1);
  }
 }
}
function batPosition(spec,idx){
 const t=sceneTime*(spec.speed||1.7)+idx*2.1;
 return {x:spec.x+Math.sin(t)*(spec.rx||1.0),y:spec.y+Math.sin(t*2)*(spec.ry||.5),vx:Math.cos(t)*(spec.rx||1.0)};
}
function registerCombatHit(dmg,x,y){
 comboCount++;
 comboTimer=2.8;
 spawnPopup(dmg>1?`-${dmg}!`:`-${dmg}`,x,y-.52,dmg>1?'#ffcf5c':'#ff8a7a');
}
function toggleCrystalSwitchesInRadius(cx,cy,radius){
 const switches=KIT.mechanisms_v2?.crystal_switches?.[layout]||[];
 let toggled=0;
 for(const sw of switches){
  if(Math.hypot(sw.x-cx,sw.y-cy)<=radius){
   crystalState=crystalState==='blue'?'red':'blue';
   toggled++;
   spawnVfx('vfx_sparks',sw.x,sw.y-.32,74,.40,16);
   spawnPopup(crystalState==='blue'?'蓝方格!':'红方格!',sw.x,sw.y-.56,crystalState==='blue'?'#7ee2ff':'#ff8a96');
   playSfx('crystal');
   triggerShake(2.8,.11);
  }
 }
 return toggled;
}
function updateSpikeTraps(dt){
 if(spikeInvuln>0)spikeInvuln=Math.max(0,spikeInvuln-dt);
 const traps=KIT.mechanisms_v2?.spike_traps?.[layout]||[];
 if(!traps.length||spikeInvuln>0||dash)return;
 for(const st of traps){
  const active=(sceneTime%(st.period||2.4))<(st.active_window||1.1);
  if(active&&Math.hypot(player.x-st.x,player.y-st.y)<=.44){
   const dmg=st.damage||.5;
   battle.heroHp=Math.max(layout==='arena'?0:.5,Number((battle.heroHp-dmg).toFixed(1)));
   spikeInvuln=.9;
   playSfx('hurt');
   triggerShake(3.8,.14);
   spawnPopup(`-${dmg}`,player.x,player.y-.52,'#ff8a7a');
  }
 }
}
function hitBatsInRadius(cx,cy,radius){
 const specs=KIT.bats?.[layout]||[];
 let hits=0;
 for(let i=0;i<specs.length;i++){
  const key=`${layout}:${i}`;
  if(defeatedBats.has(key))continue;
  const bp=batPosition(specs[i],i);
  if(Math.hypot(bp.x-cx,bp.y-cy)<=radius){
   defeatedBats.add(key);
   hits++;
   spawnVfx('vfx_dust',bp.x,bp.y-.35,64,.40,8);
   spawnVfx('vfx_sparks',bp.x,bp.y-.42,72,.38,14);
   registerCombatHit(1,bp.x,bp.y-.15);
   playSfx('hit');
   triggerShake(3.2,.11);
   spawnLoot(specs[i].loot||'loot_gem_blue',bp.x,bp.y-.2,bp.x,Math.max(1.2,Math.min(6.8,bp.y+.25)));
  }
 }
 return hits;
}
function fireArrow(){
 const abil=KIT.abilities||{};
 if(arrows<=0||arrowCooldown>0||pushing||(layout==='arena'&&(battle.heroHp===0||battle.escaped)))return false;
 runStarted=true;
 const [fx,fy]=facing[direction];
 arrows--;
 arrowCooldown=abil.arrow_cooldown||.22;
 activeArrows.push({room:layout,x:player.x+fx*.35,y:player.y-.1+fy*.35,dx:fx,dy:fy,age:0});
 playSfx('bow');
 return true;
}
function updateArrows(dt){
 if(arrowCooldown>0)arrowCooldown=Math.max(0,arrowCooldown-dt);
 const speed=KIT.abilities?.arrow_speed||9.5;
 const dmg=KIT.abilities?.arrow_damage||1;
 for(let i=activeArrows.length-1;i>=0;i--){
  const a=activeArrows[i];
  a.age+=dt;
  a.x+=a.dx*speed*dt;
  a.y+=a.dy*speed*dt;
  if(a.room!==layout||a.age>1.8||!room(Math.floor(a.x),Math.floor(a.y))){
   if(a.room===layout&&a.age<=1.8)spawnVfx('vfx_sparks',a.x-a.dx*.18,a.y-a.dy*.18,40,.22,6);
   activeArrows.splice(i,1);
   continue;
  }
  if(hitBatsInRadius(a.x,a.y,.74)>0){activeArrows.splice(i,1);continue;}
  if(toggleCrystalSwitchesInRadius(a.x,a.y,.66)>0){activeArrows.splice(i,1);continue;}
  if(layout==='arena'&&battle.enemyHp>0&&Math.hypot(battle.enemy.x-a.x,battle.enemy.y-a.y)<=.68){
   damageSlime(dmg,a.x,a.y,.16);
   activeArrows.splice(i,1);
   continue;
  }
  if(smashPropsInRadius(a.x,a.y,.62,false)>0){
   playSfx('smash');
   activeArrows.splice(i,1);
  }
 }
}
function buyFromElder(choice){
 if(!elderDialog||layout!=='hall')return false;
 const cost=KIT.npc?.shop_cost??5;
 if(gems<cost){
  elderDialog=`宝石还不够 ${cost} 枚呢！去砍碎木桶或射落蝙蝠收集吧。`;
  playSfx('talk');
  return false;
 }
 gems-=cost;
 const [ex,ey]=KIT.npc.elder_pos;
 if(choice===1){
  const add=KIT.npc?.shop_bombs??2;
  bombs+=add;
  spawnVfx('vfx_sparks',ex,ey-.4,72,.42,16);
  spawnPopup(`+${add} 炸弹`,player.x,player.y-.52,'#ffd5b0');
  elderDialog=`交易愉快！已为你补充 ${add} 枚炸弹，快去炸开角落石堆寻宝吧！`;
 }else{
  const add=KIT.npc?.shop_arrows??5;
  arrows+=add;
  spawnVfx('vfx_sparks',ex,ey-.4,72,.42,16);
  spawnPopup(`+${add} 箭矢`,player.x,player.y-.52,'#ffe496');
  elderDialog=`交易愉快！已为你补充 ${add} 支箭矢，按 F 瞄准远处的蝙蝠与史莱姆！`;
 }
 playSfx('buy');
 return true;
}
function smashPropsInRadius(cx,cy,radius,includeBombable=false){
 const props=KIT.room_props?.[layout]||[];
 let count=0;
 for(let i=0;i<props.length;i++){
  const prop=props[i];
  const key=`${layout}:${i}`;
  const valid=prop.breakable||(includeBombable&&prop.bombable);
  if(!valid||brokenProps.has(key))continue;
  if(Math.hypot(prop.x-cx,prop.y-cy)<=radius){
   brokenProps.add(key);
   count++;
   spawnVfx('vfx_dust',prop.x,prop.y-.12,72,.44,8);
   spawnVfx('vfx_sparks',prop.x,prop.y-.22,68,.38,14);
   const toX=Math.max(1.1,Math.min(10.9,prop.x+(prop.x<6?.58:-.58)));
   const toY=Math.max(1.1,Math.min(6.9,prop.y+(prop.y<4?.46:-.46)));
   spawnLoot(prop.loot||'loot_gem_green',prop.x,prop.y-.1,toX,toY);
  }
 }
 return count;
}
function damageSlime(amount,fromX,fromY,knock=.22){
 if(layout!=='arena'||battle.enemyHp<=0)return false;
 const enemy=battle.enemy;
 const dx=enemy.x-fromX,dy=enemy.y-fromY,dist=Math.hypot(dx,dy);
 battle.enemyHp=Math.max(0,battle.enemyHp-amount);
 battle.enemyHurt=.24;
 battle.enemyTimer=battle.enemyPhase==='recover'?Math.max(battle.enemyTimer,.28):.28;
 battle.enemyPhase='recover';
 if(battle.enemyHp>0&&knock>0&&dist>.001){
  const nx=Math.max(1.2,Math.min(10.8,enemy.x+dx/dist*knock));
  const ny=Math.max(1.2,Math.min(6.8,enemy.y+dy/dist*knock));
  if(!solid(nx,ny)){enemy.x=nx;enemy.y=ny;}
 }
 spawnVfx('vfx_sparks',enemy.x,enemy.y-.35,84,.38,14);
 registerCombatHit(amount,enemy.x,enemy.y);
 playSfx('hit');
 triggerShake(amount>1?5.2:3.8,.15);
 if(!battle.potionDropped&&battle.enemyHp>0&&battle.enemyHp<=COMBAT.potion_drop_hp){
  const ux=dist>.001?dx/dist:1,uy=dist>.001?dy/dist:0;
  battle.potion={
   x:Math.max(1.4,Math.min(10.6,enemy.x+ux*.7)),
   y:Math.max(1.4,Math.min(6.6,enemy.y+uy*.7)),
  };
  battle.potionDropped=true;
  spawnVfx('vfx_sparks',battle.potion.x,battle.potion.y-.2,56,.32,10);
 }
 if(battle.enemyHp===0){
  door=true;
  spawnVfx('vfx_dust',enemy.x,enemy.y-.08,94,.48,8);
  playSfx('door');
 }
 return true;
}
function startSpinAttack(){
 const abil=KIT.abilities||{};
 if(pushing||spinAttack||(layout==='arena'&&(battle.heroHp===0||battle.hurt>0||battle.escaped)))return false;
 runStarted=true;
 battle.attack=null;
 exploreSwing=null;
 spinAttack={elapsed:0,hit:false,duration:abil.spin_duration||.36};
 playSfx('spin');
 triggerShake(4.2,.16);
 return true;
}
function updateSpinAttack(dt){
 if(!spinAttack)return;
 const abil=KIT.abilities||{};
 spinAttack.elapsed+=dt;
 if(!spinAttack.hit&&spinAttack.elapsed>=.08){
  spinAttack.hit=true;
  const range=abil.spin_range||1.65;
  if(smashPropsInRadius(player.x,player.y,range,false)>0)playSfx('smash');
  hitBatsInRadius(player.x,player.y,range+.15);
  toggleCrystalSwitchesInRadius(player.x,player.y,range);
  if(layout==='arena'&&battle.enemyHp>0&&Math.hypot(battle.enemy.x-player.x,battle.enemy.y-player.y)<=range){
   damageSlime(abil.spin_damage||2,player.x,player.y,.34);
  }
 }
 if(spinAttack.elapsed>=spinAttack.duration)spinAttack=null;
}
function placeBomb(){
 const abil=KIT.abilities||{};
 if(bombs<=0||pushing||(layout==='arena'&&(battle.heroHp===0||battle.escaped)))return false;
 runStarted=true;
 const [fx,fy]=facing[direction];
 const bx=Math.max(0.8,Math.min(11.2,player.x+fx*.46));
 const by=Math.max(0.8,Math.min(7.3,player.y+fy*.46));
 const targetX=solid(bx,by)?player.x:bx,targetY=solid(bx,by)?player.y:by;
 bombs--;
 activeBombs.push({room:layout,x:targetX,y:targetY,age:0,fuse:abil.bomb_fuse||1.1,tickStep:0});
 playSfx('fuse');
 return true;
}
function detonateBomb(b){
 const abil=KIT.abilities||{};
 spawnVfx('vfx_explosion',b.x,b.y-.2,162,.54,10);
 spawnVfx('vfx_dust',b.x,b.y-.06,112,.48,6);
 spawnVfx('vfx_sparks',b.x,b.y-.25,96,.42,16);
 playSfx('boom');
 triggerShake(6.5,.22);
 if(b.room===layout){
  const radius=abil.bomb_radius||1.95;
  smashPropsInRadius(b.x,b.y,radius,true);
  hitBatsInRadius(b.x,b.y,radius);
  toggleCrystalSwitchesInRadius(b.x,b.y,radius);
  if(layout==='arena'&&battle.enemyHp>0&&Math.hypot(battle.enemy.x-b.x,battle.enemy.y-b.y)<=radius){
   damageSlime(abil.bomb_damage||2,b.x,b.y,.38);
  }
 }
}
function updateBombs(dt){
 for(let i=activeBombs.length-1;i>=0;i--){
  const b=activeBombs[i];
  b.age+=dt;
  const step=Math.floor(b.age/.28);
  if(step>b.tickStep&&b.age<b.fuse){b.tickStep=step;if(b.room===layout)playSfx('fuse');}
  if(b.age>=b.fuse){
   activeBombs.splice(i,1);
   detonateBomb(b);
  }
 }
}
function formatTimer(sec){
 const mins=Math.floor(sec/60);
 const rem=sec%60;
 return `${String(mins).padStart(2,'0')}:${rem<10?'0':''}${rem.toFixed(1)}`;
}
function updateExploreSwing(dt){
 if(!exploreSwing)return;
 exploreSwing.elapsed+=dt;
 if(!exploreSwing.hit&&exploreSwing.elapsed>=COMBAT.attack_impact){
  exploreSwing.hit=true;
  smashPropsInArc(exploreSwing.direction);
  const [fx,fy]=facing[exploreSwing.direction];
  hitBatsInRadius(player.x+fx*.75,player.y+fy*.75,1.05);
  toggleCrystalSwitchesInRadius(player.x+fx*.75,player.y+fy*.75,1.05);
 }
 if(exploreSwing.elapsed>=COMBAT.attack_duration)exploreSwing=null;
}
function checkPotionPickup(){
 if(layout!=='arena'||!battle.potion||battle.heroHp<=0||battle.heroHp>=COMBAT.hero_hp)return false;
 if(Math.hypot(player.x-battle.potion.x,player.y-battle.potion.y)<=COMBAT.potion_pickup_radius){
  battle.heroHp=Math.min(COMBAT.hero_hp,battle.heroHp+COMBAT.potion_heal);
  spawnVfx('vfx_sparks',battle.potion.x,battle.potion.y-.25,76,.42,18);
  spawnPopup('+1 HP',battle.potion.x,battle.potion.y-.45,'#ff8d96');
  playSfx('heal');
  battle.potion=null;
  battle.potionCollected=true;
  return true;
 }
 return false;
}
const walk=()=>KIT.walks[direction];
function clipFor(kind){
 if(kind==='attack'||kind==='hurt')return {kind,frames:COMBAT.hero_actions[direction][kind]};
 return ({walk:KIT.walks,idle:KIT.idles,push:KIT.pushes})[kind][direction];
}
const selectedClip=()=>clipFor(document.querySelector('#action').value);
function pushState(t=performance.now()){if(!pushing)return null;const elapsed=t-pushing.started,moveTime=elapsed-pushing.approach;return{phase:elapsed<pushing.approach?'approach':moveTime<320?'push':'release',approach:Math.min(1,elapsed/pushing.approach),u:Math.max(0,Math.min(1,moveTime/320)),release:Math.max(0,Math.min(1,(moveTime-320)/100))};}
function action(){return pushing?(pushState().phase==='approach'?'walk':'push'):actualMoving?'walk':(playing||stepping)?document.querySelector('#action').value:'idle';}
const sceneClip=()=>clipFor(action());
const plateDown=()=>layout!=='arena'&&!pushing&&crate.x===plate.x&&crate.y===plate.y;
function face(dx,dy){if(dx||dy){const next=Math.abs(dx)>=Math.abs(dy)?(dx>0?'east':'west'):(dy>0?'south':'north');if(direction!==next){direction=next;frame=IDLE_FRAME;acc=0;document.querySelector('#direction').value=direction;}}}
const GATE=KIT.walls.gate;
const QUEST=KIT.quest;
const northWallCells=Array.from({length:12},(_,x)=>x);

const asset=id=>KIT.assets.find(a=>a.id===id);
function sprite(c,id,x,y,w,h,flip=false){const a=asset(id),r=a.rect;c.save();if(flip){c.translate(x+w,y);c.scale(-1,1);x=0;y=0;}c.drawImage(images[id],...r,x,y,w,h);c.restore();}
// Room shape is independent of gate state; the wall gap and collision passage differ.
function room(x,y){return x>=0&&y>=0&&x<12&&y<8&&(layout!=='elbow'||x<6||y<4);}
function floor(x,y){return room(x,y)||(door&&y===-1&&x===GATE.passage);}
function obstacle(x,y){return !floor(x,y)||(layout==='puzzle'&&x===8&&(y<KIT.walls.puzzle_open_rows[0]||y>=KIT.walls.puzzle_open_rows[1]));}
function solid(x,y){
 const ix=Math.floor(x),iy=Math.floor(y);
 if(obstacle(ix,iy)||(layout!=='arena'&&x>crate.x+.08&&x<crate.x+.92&&y>crate.y+.84&&y<crate.y+1)||(pushing&&ix===pushing.from.x&&iy===pushing.from.y))return true;
 const switches=KIT.mechanisms_v2?.crystal_switches?.[layout]||[];
 for(const sw of switches){
  for(const b of (sw.barriers||[])){
   if(b.color===crystalState&&Math.abs(x-b.x)<.44&&Math.abs(y-b.y)<.44)return true;
  }
 }
 return false;
}
function reset({keepInput=false}={}){player={x:2.5,y:5.5};crate={x:5,y:4};plate=layout==='elbow'?{x:4,y:4}:{x:7,y:4};if(layout==='elbow')crate={x:3,y:4};if(layout==='puzzle'){crate={x:5,y:3};plate={x:7,y:3};}door=false;pushing=null;frame=IDLE_FRAME;playing=false;stepping=false;acc=0;direction='east';plateBlend=0;actualMoving=false;document.querySelector('#direction').value=direction;if(!keepInput)keys.clear();document.querySelector('#play').textContent='动作演示';}
function move(dx,dy){
 if(dy>=0)requireNorthRelease=false;
 if(requireNorthRelease&&dy<0)dy=0;
 face(dx,dy);
 const old={...player};
 if(!solid(player.x+dx,player.y))player.x+=dx;
 if(!solid(player.x,player.y+dy))player.y+=dy;
 if(layout==='arena'&&door&&player.y<=-.8){
  if(!battle.escaped){
   playSfx('victory');
   if(bestTime===null||runTime<bestTime)bestTime=runTime;
  }
  battle.escaped=true;
  player.y=-.78;
  return false;
 }
 if(dy<0&&door&&player.y<=-.8&&linkedRooms[layout]){
  enterLinkedRoom();
  return false;
 }
 const moved=Math.hypot(player.x-old.x,player.y-old.y)>0.00001;
 if(moved){
  questNotice='';
  if(layout==='elbow'&&questStage==='key'&&nearQuest(QUEST.key_pos,QUEST.pickup_radius)){
   questStage='chest';
   spawnVfx('vfx_sparks',QUEST.key_pos[0],QUEST.key_pos[1]-.25,68,.4,16);
   spawnPopup('钥匙!',QUEST.key_pos[0],QUEST.key_pos[1]-.48,'#ffe694');
   playSfx('key');
  }
  checkPotionPickup();
 }
 return moved;
}
function nearQuest([x,y],radius){
 return Math.hypot(player.x-x,player.y-y)<=radius;
}
function elderLine(){
 if(battle.escaped)return `精彩极了，勇者！你已通关整座地牢，并收集了 ${gems} 枚宝石！`;
 if(questStage==='complete')return '蓝色传送门已激活！进入战斗房后，可按 Shift 冲刺闪避史莱姆的蓄力扑击。';
 if(questStage==='chest')return '金钥匙到手了！快去右侧打开蓝金宝箱，唤醒通往战斗房的传送门。';
 if(questStage==='key')return '北门已开！沿门洞进入青苔回廊，取回右侧遗落的金钥匙吧。';
 return '勇者，把木箱推上压力板就能打开北门！按空格还能砍碎角落木桶收集宝石。';
}
function startDash(){
 if(pushing||dash||dashCooldown>0||exploreSwing)return false;
 if(layout==='arena'&&(battle.attack||battle.hurt>0||battle.heroHp===0||battle.escaped))return false;
 let dx=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0);
 let dy=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);
 if(!dx&&!dy)[dx,dy]=facing[direction];
 const len=Math.hypot(dx,dy)||1;
 dash={dx:dx/len,dy:dy/len,elapsed:0,duration:KIT.dash?.duration||.18,dust2:false};
 dashCooldown=KIT.dash?.cooldown||.55;
 elderDialog='';
 if(layout==='arena')battle.invulnerable=Math.max(battle.invulnerable,.22);
 spawnVfx('vfx_dust',player.x,player.y-.04,54,.32,4);
 playSfx('dash');
 return true;
}
function interact(){
 if(pushing)return;
 if(elderDialog){elderDialog='';return;}
 if(layout==='arena'){
  if(battle.heroHp===0)retryBattle();
  else if(nearQuest(COMBAT.arena_portal,COMBAT.portal_radius))travelArena(false);
  return;
 }
 if(layout==='hall'&&KIT.npc&&nearQuest(KIT.npc.elder_pos,KIT.npc.talk_radius)){
  elderDialog=elderLine();
  playSfx('talk');
  return;
 }
 if(layout==='hall'&&questStage==='complete'&&nearQuest(COMBAT.hall_portal,COMBAT.portal_radius)){
  travelArena(true);
  return;
 }
 for(const st of (KIT.mechanisms_v2?.stairs?.[layout]||[])){
  if(nearQuest([st.x,st.y],1.05)){
   playSfx('stairs');
   travelArena(true);
   return;
  }
 }
 if(layout==='hall'&&nearQuest(QUEST.chest_pos,QUEST.open_radius)){
  if(questStage==='chest'){
   questStage='complete';
   spawnVfx('vfx_sparks',QUEST.chest_pos[0],QUEST.chest_pos[1]-.35,84,.48,18);
   spawnLoot('loot_coin',QUEST.chest_pos[0],QUEST.chest_pos[1]-.1,QUEST.chest_pos[0],QUEST.chest_pos[1]+.65);
   playSfx('chest');
  }else if(questStage!=='complete')questNotice='宝箱锁着。需要回廊里的钥匙。';
  return;
 }
 push();
}
function drawQuestItem(id,[x,y],width){
 const rect=asset(id).rect;
 const height=width*rect[3]/rect[2];
 sprite(ctx,id,OX+x*T-width/2,OY+y*T-height,width,height);
}
function questObjective(){
 if(questNotice)return questNotice;
 if(layout==='arena'){
  if(battle.escaped)return '地牢通关 · 已穿过战斗房出口';
  if(battle.heroHp===0)return '主角倒下 · 按 R 或 E 重试战斗';
  if(battle.enemyHp===0)return '史莱姆已击败 · 从北门离开';
  const healHint=battle.potion&&battle.heroHp<COMBAT.hero_hp?' · 拾取红药水回复生命':'';
  return `生命 ${battle.heroHp}/${COMBAT.hero_hp} · 史莱姆 ${battle.enemyHp}/${COMBAT.enemy_hp} · 空格挥剑${healHint}`;
 }
 if(questStage==='complete')return '谜题完成 · 宝箱已打开 · 靠近大厅右下的蓝色传送门按 E';
 if(questStage==='chest')return layout==='hall'
  ? '已获得钥匙 · 靠近宝箱按 E 开锁'
  : '已获得钥匙 · 穿过北门，返回大厅';
 if(questStage==='key')return layout==='elbow'
  ? '走近回廊右侧的金钥匙即可拾取'
  : '沿北门进入回廊，寻找钥匙';
 return '大厅谜题 · 按 E 把木箱推上压力板';
}
function travelArena(entering){
 effects.length=0;
 popups.length=0;
 exploreSwing=null;
 elderDialog='';
 dash=null;
 playSfx('portal');
 if(entering)roomProgress.set('hall',{crate:{...crate},door});
 battle.attack=null;
 battle.hurt=0;
 layout=entering?'arena':'hall';
 document.querySelector('#layout').value=layout;
 document.querySelector('#door').disabled=entering;
 reset();
 questNotice='';
 requireNorthRelease=false;
 if(entering){
  door=battle.enemyHp===0;
 }else{
  const hall=roomProgress.get('hall');
  crate={...hall.crate};
  door=hall.door;
  plateBlend=plateDown()?1:0;
  player={x:9.5,y:4.6};
 }
 applyRoomPalette();
}
function retryBattle(){
 battle=newBattle();
 effects.length=0;
 player={x:2.5,y:5.5};
 door=false;
}
function startAttack(){
 if(layout==='arena'){
  if(battle.heroHp>0&&battle.enemyHp>0&&!battle.escaped&&!battle.attack&&battle.hurt===0){
   battle.attack={elapsed:0,hit:false,direction};
   playSfx('slash');
  }
 }else if(!pushing&&!exploreSwing){
  exploreSwing={elapsed:0,hit:false,direction};
  playSfx('slash');
 }
}
function hitHero(dx,dy,distance){
 if(battle.invulnerable>0||battle.heroHp===0)return;
 battle.heroHp--;
 battle.hurtDirection=battle.attack?.direction??direction;
 battle.hurt=COMBAT.hurt_duration;
 battle.invulnerable=COMBAT.invulnerability;
 battle.attack=null;
 playSfx('hurt');
 triggerShake(4.8,.16);
 if(distance>.001){
  const x=player.x+dx/distance*.28;
  const y=player.y+dy/distance*.28;
  if(!solid(x,y))player={x,y};
 }
}
function updateBattle(dt){
 if(layout!=='arena'||battle.escaped)return;
 battle.elapsed+=dt;
 for(const timer of ['hurt','invulnerable','enemyHurt']){
  battle[timer]=Math.max(0,battle[timer]-dt);
 }
 const enemy=battle.enemy;
 const dx=enemy.x-player.x,dy=enemy.y-player.y;
 const distance=Math.hypot(dx,dy);
 const swing=battle.attack;
 if(swing){
  swing.elapsed+=dt;
  if(!swing.hit&&swing.elapsed>=COMBAT.attack_impact){
   swing.hit=true;
   const [fx,fy]=facing[swing.direction];
   const aimed=distance<.00001||(fx*dx+fy*dy)/distance>=COMBAT.attack_dot;
   if(aimed&&distance<=COMBAT.attack_range&&battle.enemyHp>0){
    damageSlime(1,player.x,player.y,.20);
   }
  }
  if(swing.elapsed>=COMBAT.attack_duration)battle.attack=null;
 }
 checkPotionPickup();
 if(battle.heroHp===0||battle.enemyHp===0)return;
 if(battle.enemyPhase==='chase'){
  if(distance<=COMBAT.enemy_range+.002){
   battle.enemyPhase='windup';
   battle.enemyTimer=COMBAT.enemy_windup;
  }else{
   const delta=Math.min(dt*COMBAT.enemy_speed,distance-COMBAT.enemy_range);
   enemy.x+=dx/distance* -delta;
   enemy.y+=dy/distance* -delta;
  }
 }else{
  battle.enemyTimer-=dt;
  if(battle.enemyTimer<=0){
   if(battle.enemyPhase==='windup'){
    if(distance<=COMBAT.enemy_range+.13)hitHero(-dx,-dy,distance);
    battle.enemyPhase='recover';
    battle.enemyTimer=COMBAT.enemy_recovery;
   }else battle.enemyPhase='chase';
  }
 }
}
function applyRoomPalette(){
 for(const [id,color] of Object.entries(KIT.palette[layout])){
  const source=nativeMaterials.get(id);
  const key=id+color;
  if(!tintedMaterials.has(key)){
   const surface=document.createElement('canvas');
   surface.width=source.width;
   surface.height=source.height;
   const target=surface.getContext('2d');
   target.drawImage(source,0,0);
   target.globalCompositeOperation='multiply';
   target.fillStyle=color;
   target.fillRect(0,0,surface.width,surface.height);
   target.globalCompositeOperation='destination-in';
   target.drawImage(source,0,0);
   tintedMaterials.set(key,surface);
  }
  images[id]=tintedMaterials.get(key);
 }
}
function enterLinkedRoom(){
 effects.length=0;
 popups.length=0;
 exploreSwing=null;
 elderDialog='';
 dash=null;
 playSfx('door');
 roomProgress.set(layout,{crate:{...crate},door});
 layout=linkedRooms[layout];
 if(layout==='elbow')arrivedInElbow=true;
 document.querySelector('#layout').value=layout;
 document.querySelector('#door').disabled=layout==='elbow'&&arrivedInElbow;
 reset({keepInput:true});
 questNotice='';
 const saved=roomProgress.get(layout);
 if(saved)crate={...saved.crate};
 door=arrivedInElbow&&layout==='elbow' ? true : (saved?.door ?? true);
 plateBlend=plateDown()?1:0;
 player={x:GATE.passage+.5,y:.58};
 face(0,1);
 requireNorthRelease=true;
 applyRoomPalette();
}
function cratePosition(t=performance.now()){
 if(!pushing)return {...crate};
 const u=pushState(t).u,k=u*u*(3-2*u);
 return {x:pushing.from.x+(pushing.to.x-pushing.from.x)*k,y:pushing.from.y+(pushing.to.y-pushing.from.y)*k};
}
function finishPush(t){
 if(!pushing)return false;
 const state=pushState(t),k=state.u*state.u*(3-2*state.u);
 if(state.phase==='approach'){player.x=pushing.playerFrom.x+(pushing.contactRoot.x-pushing.playerFrom.x)*state.approach;player.y=pushing.playerFrom.y+(pushing.contactRoot.y-pushing.playerFrom.y)*state.approach;}
 else{player.x=pushing.contactRoot.x+(pushing.playerTo.x-pushing.contactRoot.x)*k;player.y=pushing.contactRoot.y+(pushing.playerTo.y-pushing.contactRoot.y)*k;}
 if(state.release===1){
  pushing=null;
  spawnVfx('vfx_dust',crate.x+.5,crate.y+.92,68,.42,4);
  playSfx('push');
  const prevDoor=door;
  door=(layout==='elbow'&&arrivedInElbow)||plateDown();
  if(door!==prevDoor)playSfx('door');
  if(layout==='hall'&&plateDown()&&questStage==='gate')questStage='key';
 }
 return !!pushing;
}
function push(){
 if(pushing||Math.hypot(crate.x+.5-player.x,crate.y+.96-player.y)>1.8)return false;
 const dx=crate.x+.5-player.x,dy=crate.y+.96-player.y;
 if(Math.hypot(dx,dy)<.2)return false;
 const nx=crate.x+(Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):0),ny=crate.y+(Math.abs(dy)>Math.abs(dx)?Math.sign(dy):0);
 if(obstacle(nx,ny))return false;
 face(nx-crate.x,ny-crate.y);
 stepping=false;
 const clip=KIT.pushes[direction],f=clip.frames[0],r=f.rect,contact=boxContact(crate),scale=clip.pixel_scale;
 const contactRoot={x:(contact.x-(f.contact[0]-f.pivot[0])*r[2]*scale-OX)/T,y:(contact.y-(f.contact[1]-f.pivot[1])*r[3]*scale-OY)/T};
 const approachSteps=Math.max(1,Math.ceil(Math.hypot(contactRoot.x-player.x,contactRoot.y-player.y)*16));
 for(let i=1;i<=approachSteps;i++)if(solid(player.x+(contactRoot.x-player.x)*i/approachSteps,player.y+(contactRoot.y-player.y)*i/approachSteps))return false;
 if(obstacle(Math.floor(contactRoot.x+nx-crate.x),Math.floor(contactRoot.y+ny-crate.y)))return false;
 pushing={from:{...crate},to:{x:nx,y:ny},started:performance.now(),approach:Math.max(60,Math.hypot(contactRoot.x-player.x,contactRoot.y-player.y)/2.2*1000),playerFrom:{...player},contactRoot,playerTo:{x:contactRoot.x+nx-crate.x,y:contactRoot.y+ny-crate.y}};crate={x:nx,y:ny};return true;
}
function boxContact(box){const x=OX+box.x*T,y=OY+(box.y+1)*T-72;return direction==='east'?{x:x+2,y:y+32}:direction==='west'?{x:x+62,y:y+32}:direction==='north'?{x:x+32,y:y+58}:{x:x+32,y:y+10};}
function corners(){
 const out=[];
 for(let y=0;y<=8;y++)for(let x=0;x<=12;x++){
  const q=[room(x-1,y-1),room(x,y-1),room(x-1,y),room(x,y)],n=q.filter(Boolean).length;
  if(n===1||n===3||(n===2&&q[0]===q[3]))out.push([x,y]);
 }
 if(layout==='puzzle')out.push([8,0],[8,4],[8,5],[8,8]);
 return out;
}
function hero(c,index,x,y,h=104,clip=sceneClip(),lock=true){
 if(clip.kind==='attack'||clip.kind==='hurt'){
  drawCombatPose(c,clip.frames[index%clip.frames.length],x,y,h/104);
  return;
 }
 const id=clip.kind==='idle'?'idle':clip.kind==='push'?'push_'+direction:direction==='east'?'walk':'walk_'+direction;
 const s=pushing&&c===ctx&&clip.kind==='push'&&lock?pushState():null;
 if(s)index=Math.min(3,Math.floor(s.u*4));
 const f=clip.frames[index%clip.frames.length],r=f.rect,scale=clip.pixel_scale*h/104,w=r[2]*scale,height=r[3]*scale;
 const original={x,y};if(s){const contact=boxContact(cratePosition());x=contact.x-(f.contact[0]-f.pivot[0])*w;y=contact.y-(f.contact[1]-f.pivot[1])*height;}
 c.save();if(s)c.globalAlpha=1-s.release;c.drawImage(images[id],...r,x-w*f.pivot[0],y-height*f.pivot[1],w,height);c.restore();
 if(s?.release){c.save();c.globalAlpha=s.release;hero(c,0,original.x,original.y,h,KIT.idles[direction],false);c.restore();}
}
function drawWalls(foreground,ctx=canvas.getContext('2d')){
 const g=KIT.walls.layouts[layout];ctx.save();ctx.translate(OX,OY);
 const faceMask=new Path2D();faceMask.rect(...g.bounds);const opening=portalPath(2);faceMask.addPath(opening);ctx.save();ctx.clip(faceMask,'evenodd');
 for(const q of g.faces)if(q.foreground===foreground){
  ctx.save();ctx.transform(...q.transform);ctx.drawImage(images[q.asset],...q.src,0,0,1,1);ctx.restore();
  // Diorama cap overhang shadow and plinth contact shadow on each wall face
  const [a,,c,d,e,f]=q.transform;
  const x0=Math.min(e,e+a),w=Math.abs(a),h=Math.abs(d);
  if(w>2&&h>24){
   const topShade=ctx.createLinearGradient(0,f,0,f+22);
   topShade.addColorStop(0,'rgba(26,20,18,.44)');topShade.addColorStop(.55,'rgba(26,20,18,.16)');topShade.addColorStop(1,'rgba(26,20,18,0)');
   ctx.fillStyle=topShade;ctx.fillRect(x0,f,w,22);
   const baseShade=ctx.createLinearGradient(0,f+h-12,0,f+h);
   baseShade.addColorStop(0,'rgba(26,18,12,0)');baseShade.addColorStop(1,'rgba(26,18,12,.26)');
   ctx.fillStyle=baseShade;ctx.fillRect(x0,f+h-12,w,12);
  }
 }
 ctx.restore();
 const cap=new Path2D();for(const p of g.cap_contours){cap.moveTo(...p[0]);for(const v of p.slice(1))cap.lineTo(...v);cap.closePath();}
 ctx.save();ctx.clip(cap,'evenodd');
 const region=new Path2D();
 if(!foreground)region.rect(...g.bounds);
 for(const r of g.foreground_rects)region.rect(...r);
 ctx.clip(region,'evenodd');
 const texture=images.wall_cap,pattern=ctx.createPattern(texture,'repeat');pattern.setTransform(new DOMMatrix().scale(KIT.walls.texture_period/texture.width,KIT.walls.texture_period/texture.height));ctx.fillStyle=pattern;ctx.fill(cap,'evenodd');ctx.restore();
 ctx.lineJoin='round';ctx.lineCap='round';for(const line of g.outlines)if(line.foreground===foreground){ctx.beginPath();ctx.moveTo(...line.points[0]);for(const p of line.points.slice(1))ctx.lineTo(...p);ctx.strokeStyle='rgba(44,38,36,.42)';ctx.lineWidth=2.4;ctx.stroke();ctx.save();ctx.translate(-.6,-.6);ctx.strokeStyle='rgba(255,248,228,.58)';ctx.lineWidth=1.2;ctx.stroke();ctx.restore();}ctx.restore();
}
function portalPath(extend=0){const path=new Path2D(),p=GATE.opening.contour;path.moveTo(p[0][0],p[0][1]+extend);for(let i=1;i<p.length;i++)path.lineTo(p[i][0],p[i][1]+(i===p.length-1?extend:0));path.closePath();return path;}
function drawPortal(shadow=true,ctx=canvas.getContext('2d')){
 ctx.save();ctx.translate(OX,OY);const path=portalPath(),[x,y,w,h]=GATE.opening.rect;
 if(shadow){ctx.save();ctx.clip(path);const shade=ctx.createLinearGradient(0,y,0,y+h);shade.addColorStop(0,'rgba(44,36,28,.48)');shade.addColorStop(1,'rgba(44,36,28,0)');ctx.fillStyle=shade;ctx.fill(path);ctx.restore();}
 if(!door){ctx.save();ctx.clip(path);sprite(ctx,'door_closed',...GATE.opening.leaf_rect);ctx.restore();}
 const p=GATE.opening.contour;ctx.beginPath();ctx.moveTo(...p[0]);for(const q of p.slice(1))ctx.lineTo(...q);ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='rgba(65,49,31,.30)';ctx.stroke();ctx.translate(-.5,-.5);ctx.lineWidth=1;ctx.strokeStyle='rgba(255,239,199,.45)';ctx.stroke();ctx.restore();
}
function drawNorthOcclusion(ctx){
 const [x,y,w,h]=GATE.occlusion_rect;
 ctx.save();
 ctx.beginPath();
 ctx.rect(OX+x,OY+y,w,h);
 ctx.clip();
 drawWalls(false,ctx);
 drawPortal(false,ctx);
 ctx.restore();
}
function smoothstep(from,to,value){
 const t=Math.max(0,Math.min(1,(value-from)/(to-from)));
 return t*t*(3-2*t);
}
function foregroundFadeStrength(x,y){
 let strength=0;
 for(const [left,top,width] of KIT.walls.layouts[layout].foreground_rects){
  const depth=y-top;
  const distance=Math.max(left-x,0,x-left-width);
  const proximity=smoothstep(-12,16,depth)*(1-smoothstep(148,176,depth));
  strength=Math.max(strength,proximity*(1-smoothstep(0,36,distance)));
 }
 return strength;
}
function drawForegroundWalls(fade,cutaway){
 const outside=player.y<0;
 const strength=fade?(outside?1:cutaway?0:foregroundFadeStrength(player.x*T,player.y*T)):0;
 if(strength===0){
  if(outside)drawNorthOcclusion(ctx);
  if(!cutaway)drawWalls(true);
  return;
 }

 const layer=wallOverlayContext;
 layer.clearRect(0,0,wallOverlay.width,wallOverlay.height);
 if(outside)drawNorthOcclusion(layer);
 if(!cutaway)drawWalls(true,layer);

 // Fade the assembled wall as one layer so overlaps don't hide the hero.
 layer.save();
 layer.translate(OX+player.x*T,OY+player.y*T-50);
 layer.scale(82,110);
 layer.globalCompositeOperation='destination-out';
 const mask=layer.createRadialGradient(0,0,.52,0,0,1);
 for(let step=0;step<=8;step++){
  const t=step/8;
  mask.addColorStop(t,`rgba(0,0,0,${.82*strength*(1-smoothstep(0,1,t))})`);
 }
 layer.fillStyle=mask;
 layer.fillRect(-1,-1,2,2);
 layer.restore();
 ctx.drawImage(wallOverlay,0,0);
}
function drawCutawayEnds(){
 const geometry=KIT.walls.layouts[layout];
 ctx.save();
 ctx.translate(OX,OY);
 for(const [left,y,right] of geometry.cutaway_lips){
  ctx.fillStyle='rgba(20,24,28,.76)';
  ctx.fillRect(left,y,right-left,5);
  ctx.fillStyle='rgba(244,210,148,.62)';
  ctx.fillRect(left,y-2,right-left,2);
 }
 const texture=images.wall_cap;
 const pattern=ctx.createPattern(texture,'repeat');
 pattern.setTransform(new DOMMatrix().scale(KIT.walls.texture_period/texture.width,KIT.walls.texture_period/texture.height));
 for(const points of geometry.cutaway_ends){
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for(const p of points.slice(1))ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle=pattern;
  ctx.fill();
  ctx.lineJoin='round';
  ctx.strokeStyle='rgba(37,48,59,.28)';
  ctx.stroke();
 }
 ctx.restore();
}
function currentBattlePose(){
 const swing=battle.attack;
 if(battle.heroHp===0||battle.hurt>0){
  const frame=battle.heroHp>0&&battle.hurt>COMBAT.hurt_duration/2?0:1;
  return COMBAT.hero_actions[battle.hurtDirection].hurt[frame];
 }
 if(swing){
  const frame=swing.elapsed<COMBAT.attack_impact?0:swing.elapsed<COMBAT.attack_recover?1:2;
  return COMBAT.hero_actions[swing.direction].attack[frame];
 }
 return null;
}
function drawCombatPose(c,pose,x,y,zoom=1){
 const {id,rect,pivot,scale}=pose;
 const w=rect[2]*scale*zoom,h=rect[3]*scale*zoom;
 c.drawImage(images[id],...rect,x-w*pivot[0],y-h*pivot[1],w,h);
}
function drawBattleHero(){
 const x=OX+player.x*T,y=OY+player.y*T;
 drawContactShadow(ctx,x,y-2,20,9,.44);
 const pose=currentBattlePose();
 if(pose)drawCombatPose(ctx,pose,x,y);
 else hero(ctx,frame,x,y);
}
function drawAttackCue(){
 const swing=battle.attack;
 if(!swing||swing.elapsed<COMBAT.attack_impact||swing.elapsed>=COMBAT.attack_recover)return;
 const [fx,fy]=facing[swing.direction];
 const angle=Math.atan2(fy,fx);
 const x=OX+player.x*T,y=OY+player.y*T;
 const radius=COMBAT.attack_range*T;
 ctx.save();
 ctx.fillStyle='rgba(255,199,97,.19)';
 ctx.beginPath();
 ctx.moveTo(x,y);
 ctx.arc(x,y,radius,angle-attackHalfAngle,angle+attackHalfAngle);
 ctx.closePath();
 ctx.fill();
 ctx.strokeStyle='rgba(255,226,142,.85)';
 ctx.lineWidth=3;
 ctx.beginPath();
 ctx.arc(x,y,radius,angle-attackHalfAngle,angle+attackHalfAngle);
 ctx.stroke();
 ctx.restore();
}
function drawSlime(){
 const {enemy,enemyHp,enemyPhase,enemyHurt,elapsed}=battle;
 if(!enemyHp&&enemyHurt===0)return;
 const windup=enemyPhase==='windup';
 ctx.save();
 if(!enemyHp)ctx.globalAlpha=enemyHurt/.22;
 if(windup&&enemyHp){
  ctx.fillStyle='rgba(243,146,66,.28)';
  ctx.beginPath();
  ctx.ellipse(OX+enemy.x*T,OY+enemy.y*T-7,38,21,0,0,Math.PI*2);
  ctx.fill();
 }else if(enemyHp===1){
  const pulse=.22+.08*Math.sin(sceneTime*9.5);
  ctx.fillStyle=`rgba(255,96,76,${pulse.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(OX+enemy.x*T,OY+enemy.y*T-6,35,18,0,0,Math.PI*2);
  ctx.fill();
 }
 const id=enemyHurt>0?'slime_3':windup?'slime_2':Math.floor(elapsed*5)%2?'slime_2':'slime_1';
 drawContactShadow(ctx,OX+enemy.x*T,OY+enemy.y*T-3,28,11,.46);
 drawQuestItem(id,[enemy.x,enemy.y],66);
 ctx.restore();
}
function drawFloorProps(){
 const props=KIT.floor_props?.[layout]||[];
 for(const prop of props){
  const rect=asset(prop.id).rect;
  const w=prop.width,h=w*rect[3]/rect[2];
  const x=OX+prop.x*T-w/2,y=OY+prop.y*T-h/2;
  if(prop.id==='floor_rug'){
   ctx.fillStyle='rgba(28,18,10,.22)';
   ctx.fillRect(x+4,y+8,w-6,h-12);
  }
  sprite(ctx,prop.id,x,y,w,h);
 }
 // P0 Descending Dungeon Stairs
 for(const st of (KIT.mechanisms_v2?.stairs?.[layout]||[])){
  const rect=asset('stairs_down').rect;
  const w=st.width||62,h=w*rect[3]/rect[2];
  sprite(ctx,'stairs_down',OX+st.x*T-w/2,OY+st.y*T-h/2,w,h);
 }
 // P0 Retractable Floor Spikes (cycles between recessed plate & extended spikes)
 for(const sp of (KIT.mechanisms_v2?.spike_traps?.[layout]||[])){
  const rect=asset('floor_spikes').rect;
  const w=sp.width||58,h=w*rect[3]/rect[2];
  const x=OX+sp.x*T-w/2,y=OY+sp.y*T-h/2;
  const active=(sceneTime%(sp.period||2.4))<(sp.active_window||1.1);
  if(active){
   sprite(ctx,'floor_spikes',x,y,w,h);
  }else{
   ctx.save();ctx.globalAlpha=.68;
   sprite(ctx,'plate',x+2,y+6,w-4,h-12);
   ctx.restore();
  }
 }
 // P0 Crystal Barrier Blocks toggled by Crystal Switch (fillRect-based so wall isolation stays clean)
 for(const sw of (KIT.mechanisms_v2?.crystal_switches?.[layout]||[])){
  for(const b of (sw.barriers||[])){
   const raised=b.color===crystalState;
   const bx=OX+b.x*T-24,by=OY+b.y*T-24;
   ctx.fillStyle=raised?(b.color==='blue'?'rgba(42,132,232,.92)':'rgba(226,74,94,.92)'):(b.color==='blue'?'rgba(42,132,232,.22)':'rgba(226,74,94,.22)');
   ctx.fillRect(bx,by,48,48);
   ctx.fillStyle=raised?'rgba(255,255,255,.32)':'rgba(255,255,255,.10)';
   ctx.fillRect(bx+4,by+4,40,raised?10:4);
   ctx.fillStyle=raised?'rgba(20,24,32,.36)':'rgba(20,24,32,.14)';
   ctx.fillRect(bx+4,by+38,40,6);
  }
 }
}
function getCrystalRedImage(){
 if(!crystalRedImg&&images.crystal_switch){
  const src=images.crystal_switch;
  const c=document.createElement('canvas');c.width=src.width;c.height=src.height;
  const g=c.getContext('2d');
  g.drawImage(src,0,0);
  g.globalCompositeOperation='multiply';
  g.fillStyle='#ff8a96';
  g.fillRect(0,0,c.width,c.height);
  g.globalCompositeOperation='destination-in';
  g.drawImage(src,0,0);
  crystalRedImg=c;
 }
 return crystalRedImg||images.crystal_switch;
}
function drawCrystalSwitch(sw){
 const rect=asset('crystal_switch').rect;
 const w=sw.width||50,h=w*rect[3]/rect[2];
 const cx=OX+sw.x*T,cy=OY+sw.y*T;
 const glow=crystalState==='blue'?blueGlowImg:goldGlowImg;
 ctx.save();ctx.globalAlpha=.42+.06*Math.sin(sceneTime*5.2);
 ctx.drawImage(glow,cx-44,cy-48,88,62);
 ctx.restore();
 drawContactShadow(ctx,cx,cy-3,24,10,.44);
 const img=crystalState==='red'?getCrystalRedImage():images.crystal_switch;
 ctx.drawImage(img,...rect,cx-w/2,cy-h,w,h);
}
function drawRoomProp(prop){
 const rect=asset(prop.id).rect;
 const w=prop.width,h=w*rect[3]/rect[2];
 const cx=OX+prop.x*T,cy=OY+prop.y*T;
 if(prop.glow){
  const pulse=.36+.04*Math.sin(sceneTime*6.2+prop.x*1.7);
  ctx.save();ctx.globalAlpha=pulse;
  ctx.drawImage(torchPoolImg,cx-68,cy-42,136,78);
  ctx.restore();
 }
 drawContactShadow(ctx,cx,cy-3,w*.48,Math.max(8,w*.19),.44);
 sprite(ctx,prop.id,cx-w/2,cy-h,w,h,!!prop.flip);
 if(prop.glow){
  const lampX=cx+(prop.flip?-w*.24:w*.24),lampY=cy-h*.56;
  const pulse=.42+.05*Math.sin(sceneTime*6.2+prop.x*1.7);
  ctx.save();ctx.globalAlpha=pulse;
  ctx.drawImage(torchPoolImg,lampX-34,lampY-34,68,68);
  ctx.restore();
 }
}
function drawFloorDioramaLighting(){
 // Wall-base ambient occlusion & warm torchlight pools aligned to the 20px wall half-thickness.
 // Drawn with fillRect + cached radial drawImage so wall-isolation tests remain untouched.
 ctx.save();ctx.translate(OX,OY);
 const half=KIT.walls.thickness/2;
 const fillGrad=(x,y,w,h,x1,y1,x2,y2,stops)=>{
  const g=ctx.createLinearGradient(x1,y1,x2,y2);
  for(const [t,col] of stops)g.addColorStop(t,col);
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
 };
 const ao=[[0,'rgba(32,20,12,.44)'],[.42,'rgba(32,20,12,.16)'],[1,'rgba(32,20,12,0)']];
 const aoSide=[[0,'rgba(32,20,12,.34)'],[.48,'rgba(32,20,12,.12)'],[1,'rgba(32,20,12,0)']];
 // North wall plinth sits at y = half (20px); cast shadow onto visible flagstones below it.
 if(door){
  const gx0=GATE.opening.rect[0],gx1=gx0+GATE.opening.rect[2];
  fillGrad(half,half,gx0-half,34,0,half,0,half+34,ao);
  fillGrad(gx1,half,12*T-half-gx1,34,0,half,0,half+34,ao);
 }else{
  fillGrad(half,half,12*T-2*half,34,0,half,0,half+34,ao);
 }
 // West perimeter wall AO (starts at inner wall edge x = half)
 fillGrad(half,half,24,8*T-half,half,0,half+24,0,aoSide);
 // East perimeter wall AO (ends at inner wall edge x = 12*T - half)
 if(layout==='elbow'){
  fillGrad(12*T-half-24,half,24,4*T-half,12*T-half,0,12*T-half-24,0,aoSide);
  fillGrad(6*T-half-24,4*T,24,4*T,6*T-half,0,6*T-half-24,0,aoSide);
  fillGrad(6*T+half,4*T-14,6*T-2*half,14,0,4*T,0,4*T-14,[[0,'rgba(32,20,12,.22)'],[1,'rgba(32,20,12,0)']]);
 }else{
  fillGrad(12*T-half-24,half,24,8*T-half,12*T-half,0,12*T-half-24,0,aoSide);
 }
 // Puzzle internal partition wall (centered on x = 8*T, spanning 8*T - half .. 8*T + half)
 if(layout==='puzzle'){
  const [openStart,openEnd]=KIT.walls.puzzle_open_rows;
  const wx=8*T;
  fillGrad(wx-half-22,half,22,openStart*T-half,wx-half,0,wx-half-22,0,aoSide);
  fillGrad(wx+half,half,22,openStart*T-half,wx+half,0,wx+half+22,0,aoSide);
  fillGrad(wx-half-22,openEnd*T,22,(8-openEnd)*T,wx-half,0,wx-half-22,0,aoSide);
  fillGrad(wx+half,openEnd*T,22,(8-openEnd)*T,wx+half,0,wx+half+22,0,aoSide);
  fillGrad(wx-half,openStart*T,2*half,26,0,openStart*T,0,openStart*T+26,ao);
 }
 // Subtle cutaway bottom rim shadow (stays strictly inside y < 512)
 fillGrad(half,8*T-14,(layout==='elbow'?6*T:12*T)-2*half,14,0,8*T,0,8*T-14,[[0,'rgba(26,18,12,.20)'],[1,'rgba(26,18,12,0)']]);
 // Warm torchlight pools spilling from north wall torches onto the flagstones
 const props=KIT.decor?.[layout]||[];
 for(const prop of props){
  if(!prop.glow)continue;
  const pulse=.38+.04*Math.sin(sceneTime*6.5+prop.cell_x);
  ctx.save();ctx.globalAlpha=pulse;
  ctx.drawImage(torchPoolImg,prop.cell_x*T-96,4,192,120);
  ctx.restore();
 }
 // Subtle overhead miniature-diorama spotlight centering warmth across the room
 ctx.drawImage(dioramaLightImg,1*T,.5*T,10*T,7*T);
 ctx.restore();
}
function drawWallDecor(){
 const props=KIT.decor?.[layout]||[];
 for(const prop of props){
  const cx=OX+prop.cell_x*T,cy=OY+prop.wall_y;
  const rect=asset(prop.id).rect;
  const w=prop.width,h=w*rect[3]/rect[2];
  if(prop.glow){
   const pulse=.24+.035*Math.sin(sceneTime*6.5+prop.cell_x);
   const fy=cy-h*.18;
   const glow=ctx.createRadialGradient(cx,fy,4,cx,fy,36);
   glow.addColorStop(0,`rgba(255,216,118,${(pulse*1.45).toFixed(3)})`);
   glow.addColorStop(.55,`rgba(255,164,66,${(pulse*.68).toFixed(3)})`);
   glow.addColorStop(1,'rgba(255,140,48,0)');
   ctx.save();
   ctx.fillStyle=glow;
   ctx.beginPath();
   ctx.arc(cx,fy,36,0,Math.PI*2);
   ctx.fill();
   ctx.restore();
  }
  drawContactShadow(ctx,cx+2,cy+4,w*.48,h*.44,.32);
  sprite(ctx,prop.id,cx-w/2,cy-h/2,w,h);
 }
}
function drawArrows(){
 const rect=asset('item_arrow').rect;
 const size=44,h=size*rect[3]/rect[2];
 for(const a of activeArrows){
  if(a.room!==layout)continue;
  const cx=OX+a.x*T,cy=OY+a.y*T-22;
  ctx.save();
  ctx.globalAlpha=.36;
  ctx.drawImage(goldGlowImg,cx-22,cy-14,44,28);
  ctx.restore();
  ctx.save();
  ctx.translate(cx,cy);
  ctx.rotate(Math.atan2(a.dy,a.dx)+Math.PI/4);
  ctx.drawImage(images.item_arrow,...rect,-size/2,-h/2,size,h);
  ctx.restore();
 }
}
function drawBats(){
 const specs=KIT.bats?.[layout]||[];
 const rect=asset('enemy_bat').rect;
 for(let i=0;i<specs.length;i++){
  if(defeatedBats.has(`${layout}:${i}`))continue;
  const bp=batPosition(specs[i],i);
  const cx=OX+bp.x*T,cy=OY+bp.y*T;
  const flap=Math.sin(sceneTime*14+i*2.3);
  const hover=36+flap*4.5;
  drawContactShadow(ctx,cx,cy-2,17,7,.30);
  const w=58,h=w*rect[3]/rect[2]*(1+.12*flap);
  ctx.save();
  ctx.translate(cx,cy-hover);
  if(bp.vx<0)ctx.scale(-1,1);
  ctx.drawImage(images.enemy_bat,...rect,-w/2,-h/2,w,h);
  ctx.restore();
 }
}
function drawBombItem(b){
 const cx=OX+b.x*T,cy=OY+b.y*T;
 const progress=Math.min(1,b.age/b.fuse);
 const flash=.30+.35*Math.abs(Math.sin(b.age*(8+progress*20)));
 ctx.save();
 ctx.fillStyle=`rgba(255,108,58,${flash.toFixed(3)})`;
 ctx.beginPath();
 ctx.ellipse(cx,cy-4,20+progress*10,11+progress*5,0,0,Math.PI*2);
 ctx.fill();
 ctx.restore();
 drawContactShadow(ctx,cx,cy-2,15,7,.42);
 const rect=asset('item_bomb').rect;
 const scale=1+.12*Math.sin(b.age*(10+progress*18));
 const w=32*scale,h=w*rect[3]/rect[2];
 sprite(ctx,'item_bomb',cx-w/2,cy-h-2,w,h);
}
function drawSpinAndCharge(){
 const cx=OX+player.x*T,cy=OY+player.y*T;
 const chargeMax=KIT.abilities?.spin_charge||.45;
 if(swordHolding&&swordCharge>=.10&&!spinAttack){
  const ratio=Math.min(1,swordCharge/chargeMax);
  const ready=ratio>=1;
  ctx.save();
  ctx.globalAlpha=ready?(.55+.15*Math.sin(sceneTime*16)):(.22+.25*ratio);
  ctx.drawImage(goldGlowImg,cx-52,cy-40,104,64);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle=ready?'#fff099':'rgba(255,214,104,.82)';
  ctx.lineWidth=ready?3.5:2.5;
  ctx.beginPath();
  ctx.arc(cx,cy-12,30,-Math.PI/2,-Math.PI/2+Math.PI*2*ratio);
  ctx.stroke();
  ctx.restore();
 }
 if(!spinAttack)return;
 const p=Math.min(1,spinAttack.elapsed/spinAttack.duration);
 const ringRect=asset('vfx_spin_ring').rect;
 const ringW=186*(.72+.36*smoothstep(0,1,p)),ringH=ringW*ringRect[3]/ringRect[2];
 ctx.save();
 ctx.globalAlpha=(1-smoothstep(.55,1,p))*.94;
 ctx.drawImage(images.vfx_spin_ring,...ringRect,cx-ringW/2,cy-24-ringH/2,ringW,ringH);
 ctx.restore();
 const slashRect=asset('vfx_slash').rect;
 const size=128,sh=size*slashRect[3]/slashRect[2];
 ctx.save();
 ctx.translate(cx,cy-22);
 ctx.rotate(p*Math.PI*2.4);
 ctx.globalAlpha=(1-smoothstep(.6,1,p))*.92;
 ctx.drawImage(images.vfx_slash,...slashRect,-size/2,-sh/2,size,sh);
 ctx.restore();
}
function drawAttackSlash(){
 const swing=layout==='arena'?battle.attack:exploreSwing;
 if(!swing||swing.elapsed<COMBAT.attack_impact||swing.elapsed>=COMBAT.attack_recover)return;
 const [fx,fy]=facing[swing.direction];
 const angle=Math.atan2(fy,fx);
 const progress=(swing.elapsed-COMBAT.attack_impact)/Math.max(.01,COMBAT.attack_recover-COMBAT.attack_impact);
 const rect=asset('vfx_slash').rect;
 const size=112,h=size*rect[3]/rect[2];
 ctx.save();
 ctx.translate(OX+player.x*T+fx*24,OY+player.y*T-24+fy*20);
 ctx.rotate(angle);
 ctx.globalAlpha=.92*(1-.22*progress);
 ctx.drawImage(images.vfx_slash,...rect,-size/2,-h/2,size,h);
 ctx.restore();
}
function drawLootItem(item){
 const popT=Math.min(1,item.age/.34);
 const px=item.fromX+(item.x-item.fromX)*smoothstep(0,1,popT);
 const py=item.fromY+(item.y-item.fromY)*smoothstep(0,1,popT);
 const arc=popT<1?Math.sin(popT*Math.PI)*22:Math.sin(sceneTime*5.2+item.x*2.1)*2.5;
 const cx=OX+px*T,cy=OY+py*T;
 const glowImg=item.id==='loot_gem_blue'?blueGlowImg:goldGlowImg;
 ctx.save();ctx.globalAlpha=.34+.05*Math.sin(sceneTime*5.5+item.x);
 ctx.drawImage(glowImg,cx-28,cy-22,56,34);
 ctx.restore();
 drawContactShadow(ctx,cx,cy-2,13,6,.36);
 const rect=asset(item.id).rect;
 const w=item.id==='loot_coin'?24:26,h=w*rect[3]/rect[2];
 sprite(ctx,item.id,cx-w/2,cy-h-4-arc,w,h);
}
function drawAmbientMotes(){
 // Subtle deterministic floating sunlit dust motes inside the diorama room
 const seeds=[[2.1,2.2],[4.7,3.1],[8.2,2.4],[9.8,5.1],[3.4,5.8],[6.4,4.8],[5.2,1.9],[7.6,6.1]];
 for(let i=0;i<seeds.length;i++){
  const [bx,by]=seeds[i];
  if(!room(Math.floor(bx),Math.floor(by)))continue;
  const mx=OX+(bx+.22*Math.sin(sceneTime*.75+i*1.9))*T;
  const my=OY+(by+.18*Math.cos(sceneTime*.62+i*2.3))*T;
  const alpha=.22+.14*(.5+.5*Math.sin(sceneTime*2.4+i*1.7));
  ctx.save();ctx.globalAlpha=alpha;
  ctx.drawImage(torchPoolImg,mx-7,my-7,14,14);
  ctx.restore();
 }
}
function drawPotion(){
 const p=battle.potion;
 if(!p)return;
 const cx=OX+p.x*T,cy=OY+p.y*T;
 const bob=Math.sin(battle.elapsed*4.5)*3;
 ctx.save();
 ctx.fillStyle='rgba(255,120,104,.24)';
 ctx.beginPath();
 ctx.ellipse(cx,cy-4,20,10,0,0,Math.PI*2);
 ctx.fill();
 ctx.restore();
 const rect=asset('item_potion').rect;
 const w=32,h=w*rect[3]/rect[2];
 sprite(ctx,'item_potion',cx-w/2,cy-h-4+bob,w,h);
}
function drawVfx(){
 for(const fxItem of effects){
  const p=Math.max(0,Math.min(1,fxItem.age/fxItem.duration));
  const rect=asset(fxItem.id).rect;
  const scale=.68+.46*smoothstep(0,1,p);
  const w=fxItem.size*scale,h=w*rect[3]/rect[2];
  ctx.save();
  ctx.globalAlpha=1-smoothstep(.35,1,p);
  ctx.drawImage(images[fxItem.id],...rect,OX+fxItem.x*T-w/2,OY+fxItem.y*T-fxItem.rise*p-h/2,w,h);
  ctx.restore();
 }
}
function drawRoundedPill(x,y,w,h,r){
 ctx.beginPath();
 ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
 ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);
 ctx.closePath();
 ctx.fillStyle='rgba(15,28,36,.78)';ctx.fill();
 ctx.strokeStyle='rgba(230,191,112,.55)';ctx.lineWidth=1.5;ctx.stroke();
}
function drawElder(){
 if(layout!=='hall'||!KIT.npc)return;
 const [ex,ey]=KIT.npc.elder_pos;
 const cx=OX+ex*T,cy=OY+ey*T;
 const bob=Math.sin(sceneTime*2.4)*1.4;
 drawContactShadow(ctx,cx,cy-2,24,9,.42);
 const rect=asset('npc_elder').rect;
 const w=72,h=w*rect[3]/rect[2];
 sprite(ctx,'npc_elder',cx-w/2,cy-h+bob,w,h);
 // Subtle floating speech bubble cue above the Elder when hero approaches
 if(nearQuest(KIT.npc.elder_pos,KIT.npc.talk_radius+.2)&&!elderDialog){
  const by=cy-h-26+Math.sin(sceneTime*4.8)*2.5;
  drawRoundedPill(cx-24,by,48,22,8);
  ctx.save();
  ctx.fillStyle='#ffe69c';ctx.font='700 12px system-ui';ctx.textAlign='center';
  ctx.fillText('E 对话',cx,by+15);
  ctx.restore();
 }
}
function drawElderDialog(){
 if(!elderDialog)return;
 const x=126,y=584,w=716,h=102;
 drawRoundedPill(x,y,w,h,16);
 ctx.save();
 ctx.strokeStyle='rgba(255,228,150,.35)';ctx.lineWidth=1;
 ctx.strokeRect(x+5,y+5,w-10,h-10);
 // Elder portrait badge
 ctx.fillStyle='rgba(36,58,72,.92)';
 ctx.beginPath();ctx.arc(x+54,y+51,34,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='rgba(230,191,112,.75)';ctx.lineWidth=2;ctx.stroke();
 ctx.restore();
 const er=asset('npc_elder').rect,pw=56,ph=pw*er[3]/er[2];
 sprite(ctx,'npc_elder',x+54-pw/2,y+51-ph/2+4,pw,ph);
 ctx.save();
 ctx.fillStyle='#ffd97d';ctx.font='700 15px system-ui';
 ctx.fillText('地牢长老',x+104,y+34);
 ctx.fillStyle='#f7eed8';ctx.font='500 15px system-ui';
 ctx.fillText(elderDialog,x+104,y+64);
 ctx.fillStyle='rgba(255,226,156,.82)';ctx.font='600 12px system-ui';ctx.textAlign='right';
 ctx.fillText('[1] 5宝石→+2炸弹 · [2] 5宝石→+5箭矢 · [E] 关闭',x+w-18,y+h-14);
 ctx.restore();
}
function drawSidebarHud(){
 // Stylized Link's Awakening Dungeon Minimap & Live Quest Checklist in the open right margin (x = 918..1096)
 const mx=918,my=52,mw=178,mh=158;
 drawRoundedPill(mx,my,mw,mh,14);
 ctx.save();
 ctx.fillStyle='#ffd97d';ctx.font='700 12px system-ui';
 ctx.fillText('地牢地图 · MAP',mx+14,my+21);
 const hallOpen=door||arrivedInElbow||questStage!=='gate';
 const portalOpen=questStage==='complete';
 // Connectors between rooms
 ctx.strokeStyle=hallOpen?'#ffd46c':'rgba(155,175,188,.35)';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(mx+54,my+86);ctx.lineTo(mx+54,my+102);ctx.stroke();
 ctx.strokeStyle=portalOpen?'#5ad4ff':'rgba(155,175,188,.25)';ctx.lineWidth=2.5;ctx.setLineDash([4,3]);
 ctx.beginPath();ctx.moveTo(mx+88,my+122);ctx.lineTo(mx+108,my+122);ctx.stroke();
 ctx.setLineDash([]);
 const drawRoomBox=(id,rx,ry,rw,rh,label,col)=>{
  const active=layout===id;
  ctx.fillStyle=active?'rgba(255,220,130,.28)':col;
  ctx.fillRect(rx,ry,rw,rh);
  ctx.strokeStyle=active?'#ffe082':'rgba(230,210,165,.42)';
  ctx.lineWidth=active?2.2:1.2;
  ctx.strokeRect(rx,ry,rw,rh);
  ctx.fillStyle=active?'#fff4cf':'rgba(232,226,210,.72)';
  ctx.font='600 10px system-ui';ctx.textAlign='center';
  ctx.fillText(label,rx+rw/2,ry+rh/2+3);
  if(active){
   const px=rx+4+Math.max(0,Math.min(1,player.x/12))*(rw-8);
   const py=ry+4+Math.max(0,Math.min(1,player.y/8))*(rh-8);
   const pulse=3.2+.8*Math.sin(sceneTime*7);
   ctx.fillStyle='#ffe878';ctx.beginPath();ctx.arc(px,py,pulse,0,Math.PI*2);ctx.fill();
  }
 };
 drawRoomBox('elbow',mx+18,my+36,70,48,'回廊','rgba(116,176,128,.22)');
 drawRoomBox('hall',mx+18,my+102,70,44,'大厅','rgba(222,174,102,.22)');
 drawRoomBox('arena',mx+108,my+102,54,44,'战斗房',portalOpen?'rgba(208,128,136,.24)':'rgba(90,104,116,.18)');
 if(layout==='puzzle')drawRoomBox('puzzle',mx+108,my+36,54,48,'机关房','rgba(222,174,102,.22)');
 // Milestone indicator dots on map
 if(questStage==='key'){ctx.fillStyle='#ffd95e';ctx.beginPath();ctx.arc(mx+76,my+48,3.5,0,Math.PI*2);ctx.fill();}
 if(battle.enemyHp>0&&portalOpen){ctx.fillStyle='#96e878';ctx.beginPath();ctx.arc(mx+135,my+114,3.5,0,Math.PI*2);ctx.fill();}
 ctx.restore();
 // Live Quest Checklist & Controls Card
 const qy=my+mh+14,qh=234;
 drawRoundedPill(mx,qy,mw,qh,14);
 ctx.save();
 ctx.fillStyle='#ffd97d';ctx.font='700 12px system-ui';
 ctx.fillText('任务进度 · QUEST',mx+14,qy+22);
 const tasks=[
  [questStage!=='gate'||plateDown(),'木箱压住压力板'],
  [questStage==='chest'||questStage==='complete','取得回廊金钥匙'],
  [questStage==='complete','开启大厅蓝金宝箱'],
  [battle.enemyHp===0,'击败史莱姆通关'],
 ];
 ctx.font='500 12px system-ui';
 for(let i=0;i<tasks.length;i++){
  const [done,label]=tasks[i];
  const ty=qy+46+i*24;
  ctx.fillStyle=done?'#8cf5a8':'rgba(232,226,210,.76)';
  ctx.fillText((done?'✓ ':'○ ')+label,mx+14,ty);
 }
 ctx.strokeStyle='rgba(230,191,112,.25)';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(mx+12,qy+142);ctx.lineTo(mx+mw-12,qy+142);ctx.stroke();
 ctx.fillStyle='#ffd97d';ctx.font='700 11px system-ui';
 ctx.fillText('操作 · CONTROLS',mx+14,qy+160);
 ctx.fillStyle='rgba(236,230,214,.84)';ctx.font='500 11px system-ui';
 ctx.fillText('WASD 移动 · Shift 冲刺',mx+14,qy+178);
 ctx.fillText('Space 挥剑 · 长按 回旋斩',mx+14,qy+195);
 ctx.fillText('F 射箭 · B 炸弹 · E 互动',mx+14,qy+212);
 ctx.restore();
 // Speedrun Timer & Ability Cooldown Card
 const sy=qy+qh+14,sh=116;
 drawRoundedPill(mx,sy,mw,sh,14);
 ctx.save();
 ctx.fillStyle='#ffd97d';ctx.font='700 12px system-ui';
 ctx.fillText('计时与技能 · STATUS',mx+14,sy+22);
 ctx.fillStyle='#f7eed8';ctx.font='700 15px monospace';
 ctx.fillText(formatTimer(runTime),mx+14,sy+45);
 if(bestTime!==null){
  ctx.fillStyle='#8cf5a8';ctx.font='600 11px monospace';ctx.textAlign='right';
  ctx.fillText('BEST '+formatTimer(bestTime),mx+mw-14,sy+44);
  ctx.textAlign='left';
 }
 // Dash bar
 const dashMax=KIT.dash?.cooldown||.55;
 const dashReady=dashCooldown<=0?1:1-Math.min(1,dashCooldown/dashMax);
 ctx.fillStyle='rgba(232,226,210,.78)';ctx.font='500 11px system-ui';
 ctx.fillText('冲刺 Shift',mx+14,sy+68);
 ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(mx+76,sy+59,86,10);
 ctx.fillStyle=dashReady>=1?'#62e6ff':'#6a9fb0';ctx.fillRect(mx+76,sy+59,86*dashReady,10);
 // Spin charge bar
 const chargeMax=KIT.abilities?.spin_charge||.45;
 const chargeRatio=Math.min(1,swordCharge/chargeMax);
 ctx.fillStyle='rgba(232,226,210,.78)';
 ctx.fillText('蓄力 Space',mx+14,sy+92);
 ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(mx+76,sy+83,86,10);
 ctx.fillStyle=chargeRatio>=1?'#ffe46b':'#d6a84c';ctx.fillRect(mx+76,sy+83,86*chargeRatio,10);
 ctx.restore();
}
function drawVictoryBanner(){
 if(layout!=='arena'||!battle.escaped)return;
 const bx=206,by=222,bw=556,bh=122;
 drawRoundedPill(bx,by,bw,bh,18);
 ctx.save();
 ctx.strokeStyle='rgba(255,228,150,.55)';ctx.lineWidth=2;
 ctx.strokeRect(bx+6,by+6,bw-12,bh-12);
 const rank=runTime<25?'S':runTime<45?'A':'B';
 ctx.textAlign='center';
 ctx.fillStyle='#ffe27a';ctx.font='800 26px system-ui';
 ctx.fillText('地牢通关 · DUNGEON CLEARED!',bx+bw/2,by+44);
 ctx.fillStyle='#f6eed9';ctx.font='600 15px system-ui';
 ctx.fillText(`用时 ${formatTimer(runTime)} · 评级 ${rank} · 收集宝石 ${gems} 枚`,bx+bw/2,by+74);
 ctx.fillStyle='rgba(255,226,156,.80)';ctx.font='500 12px system-ui';
 ctx.fillText('点击上方「重开谜题」可刷新最佳速通成绩',bx+bw/2,by+100);
 ctx.restore();
}
function drawHud(){
 if(layout==='arena'||layout==='puzzle'){
  drawRoundedPill(82,8,128,34,12);
  for(let i=0;i<COMBAT.hero_hp;i++){
   const diff=battle.heroHp-i;
   const id=diff>=1?'hud_heart_full':diff>=.5?'hud_heart_half':'hud_heart_empty';
   const rect=asset(id).rect,w=28,h=w*rect[3]/rect[2];
   sprite(ctx,id,96+i*36,25-h/2,w,h);
  }
 }else if(questStage==='chest'){
  drawRoundedPill(82,8,98,34,12);
  const rect=asset('quest_key').rect,h=22,w=h*rect[2]/rect[3];
  sprite(ctx,'quest_key',96,25-h/2,w,h);
  ctx.save();
  ctx.fillStyle='#ffe29c';ctx.font='600 14px system-ui';
  ctx.fillText('钥匙',126,30);
  ctx.restore();
 }
 // Top-right Arrow (F) + Bomb (B) + Gem counter pills
 drawRoundedPill(582,8,86,34,12);
 const arrRect=asset('item_arrow').rect,ah=22,aw=ah*arrRect[2]/arrRect[3];
 sprite(ctx,'item_arrow',594,25-ah/2,aw,ah);
 ctx.save();
 ctx.fillStyle='#ffe496';ctx.font='700 15px system-ui';
 ctx.fillText(String(arrows),626,30);
 ctx.restore();
 drawRoundedPill(678,8,86,34,12);
 const bombRect=asset('item_bomb').rect,bh=22,bw=bh*bombRect[2]/bombRect[3];
 sprite(ctx,'item_bomb',692,25-bh/2,bw,bh);
 ctx.save();
 ctx.fillStyle='#ffd5b0';ctx.font='700 15px system-ui';
 ctx.fillText(String(bombs),724,30);
 ctx.restore();
 drawRoundedPill(774,8,94,34,12);
 const gemRect=asset('loot_gem_green').rect,gh=22,gw=gh*gemRect[2]/gemRect[3];
 sprite(ctx,'loot_gem_green',788,25-gh/2,gw,gh);
 ctx.save();
 ctx.fillStyle='#ffe6a3';ctx.font='700 15px system-ui';
 ctx.fillText(String(gems).padStart(2,'0'),820,30);
 ctx.restore();
 drawSidebarHud();
 if(comboCount>=2&&comboTimer>0){
  drawRoundedPill(442,8,98,34,12);
  ctx.save();
  ctx.fillStyle='#ffe066';ctx.font='800 15px system-ui';ctx.textAlign='center';
  ctx.fillText(`${comboCount} HIT!`,491,30);
  ctx.restore();
 }
 drawElderDialog();
 drawVictoryBanner();
}
function drawPopups(){
 for(const p of popups){
  const u=Math.max(0,Math.min(1,p.age/p.duration));
  const x=OX+p.x*T,y=OY+p.y*T-26*smoothstep(0,1,u);
  ctx.save();
  ctx.globalAlpha=1-smoothstep(.45,1,u);
  ctx.font='800 16px system-ui';ctx.textAlign='center';
  ctx.lineWidth=3.5;ctx.strokeStyle='rgba(18,24,30,.85)';
  ctx.strokeText(p.text,x,y);
  ctx.fillStyle=p.color;
  ctx.fillText(p.text,x,y);
  ctx.restore();
 }
}
function draw({wallFade=true,cutaway=true}={}){ctx.clearRect(0,0,canvas.width,canvas.height);const bg=document.querySelector('#background').value;ctx.fillStyle=bg==='light'?'#e8e2d7':'#25343d';ctx.fillRect(0,0,1120,780);if(bg==='checker')for(let y=0;y<780;y+=24)for(let x=0;x<1120;x+=24){ctx.fillStyle=((x+y)/24)%2?'#ddd':'#aab7be';ctx.fillRect(x,y,24,24);}
const shaking=shakeTime>0&&shakeDuration>0;
if(shaking){const k=shakeTime/shakeDuration;ctx.save();ctx.translate(Math.sin(sceneTime*95)*shakeMag*k,Math.cos(sceneTime*113)*shakeMag*.7*k);}
ctx.save();ctx.beginPath();for(let y=-1;y<8;y++)for(let x=0;x<12;x++)if(floor(x,y))ctx.rect(OX+x*T,OY+y*T,T,T);ctx.clip();for(let y=-6;y<8;y+=6)for(let x=0;x<12;x+=6)sprite(ctx,'floor',OX+x*T,OY+y*T,6*T,6*T);drawFloorProps();drawFloorDioramaLighting();ctx.restore();
// A single projected wall volume supplies the cap, facade and orthogonal corners.
drawWalls(false);
if(cutaway)drawCutawayEnds();
if(debug)for(let y=0;y<8;y++)for(let x=0;x<12;x++)if(room(x,y)){ctx.strokeStyle='#de7373';ctx.strokeRect(OX+x*T,OY+y*T,T,T);}
// The doorway is a void in this wall face, under its continuous lintel and cap.
drawPortal();
drawWallDecor();
if(layout!=='arena'){
 ctx.fillStyle='rgba(26,18,12,.28)';
 ctx.fillRect(OX+plate.x*T+2,OY+plate.y*T+3,T-4,T*.7-2);
 sprite(ctx,'plate',OX+plate.x*T,OY+plate.y*T,T,T*.7);
 if(plateBlend>0){ctx.save();ctx.globalAlpha=plateBlend;sprite(ctx,'plate_pressed',OX+plate.x*T,OY+plate.y*T,T,T*.7);ctx.restore();}
}
const box=cratePosition();
if(layout==='elbow'&&questStage==='key'){
 ctx.save();ctx.globalAlpha=.34+.05*Math.sin(sceneTime*5.0);
 ctx.drawImage(goldGlowImg,OX+QUEST.key_pos[0]*T-38,OY+QUEST.key_pos[1]*T-32,76,48);
 ctx.restore();
 drawContactShadow(ctx,OX+QUEST.key_pos[0]*T,OY+QUEST.key_pos[1]*T-2,16,7,.38);
 drawQuestItem('quest_key',QUEST.key_pos,40);
}
const actors=[];
const roomProps=KIT.room_props?.[layout]||[];
for(let i=0;i<roomProps.length;i++){
 if(brokenProps.has(`${layout}:${i}`))continue;
 const rp=roomProps[i];
 actors.push({depth:rp.y,paint:()=>drawRoomProp(rp)});
}
for(const item of activeLoot()){
 actors.push({depth:item.y,paint:()=>drawLootItem(item)});
}
for(const b of activeBombs){
 if(b.room===layout)actors.push({depth:b.y,paint:()=>drawBombItem(b)});
}
for(const sw of (KIT.mechanisms_v2?.crystal_switches?.[layout]||[])){
 actors.push({depth:sw.y,paint:()=>drawCrystalSwitch(sw)});
}
if(layout==='arena'){
 ctx.save();ctx.globalAlpha=.46+.06*Math.sin(sceneTime*4.4);
 ctx.drawImage(blueGlowImg,OX+COMBAT.arena_portal[0]*T-72,OY+COMBAT.arena_portal[1]*T-54,144,86);
 ctx.restore();
 drawContactShadow(ctx,OX+COMBAT.arena_portal[0]*T,OY+COMBAT.arena_portal[1]*T-6,38,14,.32);
 drawQuestItem('arena_portal',COMBAT.arena_portal,86);
 drawAttackCue();
 if(battle.potion)actors.push({depth:battle.potion.y,paint:drawPotion});
 actors.push({depth:battle.enemy.y,paint:drawSlime},{depth:player.y,paint:drawBattleHero});
}else{
 actors.push({depth:box.y+1,paint:()=>{drawContactShadow(ctx,OX+(box.x+.5)*T,OY+(box.y+1)*T-4,31,11,.48);sprite(ctx,'crate',OX+box.x*T,OY+(box.y+1)*T-72,T,72);}},
  {depth:player.y,paint:()=>{
   const px=OX+player.x*T,py=OY+player.y*T;
   drawContactShadow(ctx,px,py-2,20,9,.44);
   if(exploreSwing){
    const idx=exploreSwing.elapsed<COMBAT.attack_impact?0:exploreSwing.elapsed<COMBAT.attack_recover?1:2;
    drawCombatPose(ctx,COMBAT.hero_actions[exploreSwing.direction].attack[idx],px,py);
   }else hero(ctx,frame,px,py,104);
  }});
 if(layout==='hall'&&questStage==='complete'){
  ctx.save();ctx.globalAlpha=.46+.06*Math.sin(sceneTime*4.4);
  ctx.drawImage(blueGlowImg,OX+COMBAT.hall_portal[0]*T-72,OY+COMBAT.hall_portal[1]*T-54,144,86);
  ctx.restore();
  drawContactShadow(ctx,OX+COMBAT.hall_portal[0]*T,OY+COMBAT.hall_portal[1]*T-6,38,14,.32);
  drawQuestItem('arena_portal',COMBAT.hall_portal,86);
 }
}
if(layout==='hall'&&KIT.npc)actors.push({depth:KIT.npc.elder_pos[1],paint:drawElder});
if(layout==='hall')actors.push({
 depth:QUEST.chest_pos[1],
 paint:()=>{
  if(questStage==='complete'){
   ctx.save();ctx.globalAlpha=.42+.05*Math.sin(sceneTime*4.8);
   ctx.drawImage(goldGlowImg,OX+QUEST.chest_pos[0]*T-60,OY+QUEST.chest_pos[1]*T-46,120,76);
   ctx.restore();
  }
  drawContactShadow(ctx,OX+QUEST.chest_pos[0]*T,OY+QUEST.chest_pos[1]*T-3,28,10,.46);
  drawQuestItem(questStage==='complete'?'chest_open':'chest_closed',QUEST.chest_pos,60);
 },
});
actors.sort((a,b)=>a.depth-b.depth).forEach(actor=>actor.paint());
drawBats();
drawArrows();
drawSpinAndCharge();
drawAttackSlash();
drawVfx();
drawAmbientMotes();
drawForegroundWalls(wallFade,cutaway);
drawPopups();
if(shaking)ctx.restore();
drawHud();
if(debug){ctx.strokeStyle='#58e8d8';ctx.beginPath();ctx.moveTo(OX+player.x*T-12,OY+player.y*T);ctx.lineTo(OX+player.x*T+12,OY+player.y*T);ctx.stroke();}
fx.clearRect(0,0,1120,240);fx.fillStyle=bg==='light'?'#e8e2d7':'#25343d';fx.fillRect(0,0,1120,240);if(bg==='checker')for(let y=0;y<240;y+=24)for(let x=0;x<1120;x+=24){fx.fillStyle=((x+y)/24)%2?'#ddd':'#aab7be';fx.fillRect(x,y,24,24);}for(let i=0;i<selectedClip().frames.length;i++){hero(fx,i,90+i*180,195,170,selectedClip(),false);fx.strokeStyle=i===frame%selectedClip().frames.length?'#ffd270':'#677b80';fx.strokeRect(i*180+4,15,172,205);fx.beginPath();fx.moveTo(i*180+8,195);fx.lineTo(i*180+172,195);fx.stroke();fx.fillStyle='#f9d989';fx.fillText(String(i+1),i*180+8,232);}
const mc=document.querySelector('#mechanisms').getContext('2d');mc.clearRect(0,0,480,160);for(const [i,id] of ['plate','plate_pressed'].entries()){sprite(mc,id,20+i*240,12,130,120);mc.fillStyle='#f5e7c7';mc.fillText(i?'按下 / 激活':'松开 / 未激活',20+i*240,150);}
document.querySelector('#status').textContent=`${roomNames[layout]}${door&&linkedRooms[layout]?' → '+roomNames[linkedRooms[layout]]:''} · ${direction} · ${action()} · 第 ${(action()==='idle'?0:action()==='push'&&pushing?Math.min(3,Math.floor(pushState().u*4)):frame)+1}/${sceneClip().frames.length} 帧 · 压力板${plateDown()?'按下':'松开'} · ${door?'门已开启':'门关闭'} · 玩家 ${player.x.toFixed(2)},${player.y.toFixed(2)}`;}
function tick(t){
 const dt=Math.min((t-last)/1000,.05)||0;last=t;sceneTime+=dt;const pushed=finishPush(t);
 if(runStarted&&!battle.escaped)runTime+=dt;
 updateBattle(dt);
 updateExploreSwing(dt);
 updateSpinAttack(dt);
 updateBombs(dt);
 updateArrows(dt);
 updateSpikeTraps(dt);
 updateLoot(dt);
 if(comboTimer>0){comboTimer=Math.max(0,comboTimer-dt);if(comboTimer===0)comboCount=0;}
 if(swordHolding&&!pushing&&!(layout==='arena'&&(battle.heroHp===0||battle.hurt>0||battle.escaped))){
  swordCharge+=dt;
  const chargeMax=KIT.abilities?.spin_charge||.45;
  if(!chargeChimed&&swordCharge>=chargeMax){chargeChimed=true;playSfx('chargeReady');}
 }else if(!swordHolding){swordCharge=0;chargeChimed=false;}
 for(let i=effects.length-1;i>=0;i--){effects[i].age+=dt;if(effects[i].age>=effects[i].duration)effects.splice(i,1);}
 for(let i=popups.length-1;i>=0;i--){popups[i].age+=dt;if(popups[i].age>=popups[i].duration)popups.splice(i,1);}
 if(shakeTime>0){shakeTime=Math.max(0,shakeTime-dt);if(shakeTime===0)shakeMag=0;}
 if(dashCooldown>0)dashCooldown=Math.max(0,dashCooldown-dt);
 const target=plateDown()?1:0;plateBlend+=Math.sign(target-plateBlend)*Math.min(Math.abs(target-plateBlend),dt/.12);
 let dx=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0),dy=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);
 if(dy>=0)requireNorthRelease=false;
 const battleLocks=(layout==='arena'&&(battle.attack||battle.hurt>0||battle.heroHp===0))||!!exploreSwing;
 let moving=pushed;actualMoving=pushed;
 if(dash){
  runStarted=true;
  dash.elapsed+=dt;
  if(!dash.dust2&&dash.elapsed>=dash.duration*.5){dash.dust2=true;spawnVfx('vfx_dust',player.x,player.y-.04,48,.28,3);}
  moving=move(dash.dx*dt*2.2*(KIT.dash?.speed_mult||3.2),dash.dy*dt*2.2*(KIT.dash?.speed_mult||3.2));
  stepping=false;
  if(dash.elapsed>=dash.duration)dash=null;
 }else if(!pushed&&!battleLocks&&(dx||dy)){runStarted=true;const n=Math.hypot(dx,dy);moving=move(dx/n*dt*2.2,dy/n*dt*2.2);stepping=false;}
 if(elderDialog&&(layout!=='hall'||!KIT.npc||!nearQuest(KIT.npc.elder_pos,KIT.npc.talk_radius+.55)))elderDialog='';
 actualMoving=moving;
 if(playing||moving){acc+=dt;const interval=1/Number(document.querySelector('#fps').value);if(acc>=interval){frame=(frame+1)%(playing?selectedClip().frames.length:walk().frames.length);acc%=interval;}}
 else if(!stepping){frame=IDLE_FRAME;acc=0;}
 const objective=document.querySelector('#objective');
 const message=questObjective();
 if(objective.textContent!==message)objective.textContent=message;
 draw();requestAnimationFrame(tick);
}
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();keys.add(e.key);if(elderDialog&&(e.key==='1'||e.key==='2')&&!e.repeat){buyFromElder(Number(e.key));return;}if(e.key.toLowerCase()==='e'&&!e.repeat){runStarted=true;interact();}if(e.code==='Space'&&!e.repeat){runStarted=true;if(elderDialog)elderDialog='';else{swordHolding=true;swordCharge=0;chargeChimed=false;startAttack();}}if(e.key.toLowerCase()==='f'&&!e.repeat)fireArrow();if(e.key.toLowerCase()==='b'&&!e.repeat)placeBomb();if(e.key==='Shift'&&!e.repeat)startDash();if(e.key.toLowerCase()==='r'&&layout==='arena'&&battle.heroHp===0)retryBattle();});window.addEventListener('keyup',e=>{keys.delete(e.key);if(e.code==='Space'){if(swordHolding&&swordCharge>=(KIT.abilities?.spin_charge||.45))startSpinAttack();swordHolding=false;swordCharge=0;chargeChimed=false;}});window.addEventListener('blur',()=>{keys.clear();swordHolding=false;swordCharge=0;chargeChimed=false;});
function startTrial(room){
 layout=room;
 roomProgress.clear();
 brokenProps.clear();
 defeatedBats.clear();
 roomLoot.clear();
 activeBombs.length=0;
 activeArrows.length=0;
 gems=0;
 bombs=KIT.abilities?.bomb_count??3;
 arrows=KIT.abilities?.arrow_count??5;
 arrowCooldown=0;
 comboCount=0;comboTimer=0;
 crystalState='blue';spikeInvuln=0;
 runStarted=false;runTime=0;
 exploreSwing=null;
 spinAttack=null;
 swordHolding=false;swordCharge=0;chargeChimed=false;
 elderDialog='';
 dash=null;dashCooldown=0;
 effects.length=0;
 popups.length=0;
 shakeTime=0;shakeMag=0;
 requireNorthRelease=false;
 arrivedInElbow=false;
 questStage='gate';
 questNotice='';
 battle=newBattle();
 document.querySelector('#layout').value=layout;
 document.querySelector('#door').disabled=false;
 reset();
 applyRoomPalette();
}
document.querySelector('#layout').onchange=e=>startTrial(e.target.value);
document.querySelector('#restart').onclick=()=>startTrial('hall');document.querySelector('#play').onclick=()=>{playing=!playing;document.querySelector('#play').textContent=playing?'停止演示':'动作演示';};document.querySelector('#step').onclick=()=>{playing=false;stepping=true;document.querySelector('#play').textContent='动作演示';frame=(frame+1)%selectedClip().frames.length;};document.querySelector('#door').onclick=()=>{if(layout==='elbow'&&arrivedInElbow)return;door=!door;if(!door&&player.y<0)player.y=.5;};document.querySelector('#collision').onclick=()=>debug=!debug;
const muteBtn=document.querySelector('#mute');if(muteBtn)muteBtn.onclick=()=>{soundEnabled=!soundEnabled;muteBtn.textContent=soundEnabled?'音效: 开':'音效: 关';};
document.querySelector('#action').onchange=()=>{frame=IDLE_FRAME;acc=0;};
document.querySelector('#direction').onchange=e=>{if(layout==='arena'&&(battle.attack||battle.hurt>0||battle.heroHp===0)){e.target.value=direction;return;}direction=e.target.value;frame=IDLE_FRAME;acc=0;};
Promise.all([...KIT.assets.map(a=>[a.id,a.file]),['walk',KIT.walk.file],['idle',KIT.idles.east.file],...Object.entries(KIT.pushes).map(([d,w])=>['push_'+d,w.file]),...Object.entries(KIT.walks).filter(([d])=>d!=='east').map(([d,w])=>['walk_'+d,w.file])].map(([id,path])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[id]=img;resolve();};img.onerror=()=>reject(Error('图片无法加载: '+path));img.src=KIT.embeddedImages?.[id] || '../../Assets/NLI_Prototype_Kit/'+path;}))).then(()=>{for(const id of Object.keys(KIT.palette.hall))nativeMaterials.set(id,images[id]);reset();applyRoomPalette();window.KIT_TEST={get state(){return{frame,playing,direction,action:action(),pushPhase:pushState()?.phase,plateDown:plateDown(),plateBlend,layout,door,questStage,gems,bombs,arrows,activeBombCount:activeBombs.length,activeArrowCount:activeArrows.length,batCount:(KIT.bats?.[layout]||[]).filter((_,i)=>!defeatedBats.has(`${layout}:${i}`)).length,comboCount,crystalState,stairsCount:(KIT.mechanisms_v2?.stairs?.[layout]||[]).length,spikeCount:(KIT.mechanisms_v2?.spike_traps?.[layout]||[]).length,spinning:!!spinAttack,chargeRatio:Math.min(1,swordCharge/(KIT.abilities?.spin_charge||.45)),runTime,elderOpen:!!elderDialog,dashing:!!dash,brokenCount:brokenProps.size,lootCount:activeLoot().length,vfxCount:effects.length,decorCount:(KIT.decor?.[layout]||[]).length,battle:{heroHp:battle.heroHp,enemyHp:battle.enemyHp,enemy:{...battle.enemy},enemyPhase:battle.enemyPhase,attack:battle.attack!==null,swingDirection:battle.attack?.direction??null,hurtDirection:battle.hurtDirection,pose:layout==='arena'?currentBattlePose():null,hurt:battle.hurt,potion:battle.potion?{...battle.potion}:null,potionDropped:battle.potionDropped,potionCollected:battle.potionCollected,escaped:battle.escaped},player:{...player},crate:{...crate},pushing:!!pushing,crateVisual:cratePosition()};},geometry:{northWallCells,gate:GATE,corners},setPlayer:(x,y)=>{player={x,y};},move,push,draw,images};document.querySelector('#qa').textContent='四方向独立待机、行走和推箱；推箱先靠近接触，再同步移动箱子。在朝向和动作中选择攻击或受击，再用下一帧检查。战斗时，出剑方向与脚下高亮的命中范围一致。';requestAnimationFrame(tick);}).catch(e=>document.querySelector('#status').textContent=e.message);
