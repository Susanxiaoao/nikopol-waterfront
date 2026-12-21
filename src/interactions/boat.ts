import * as THREE from 'three';
import {Walk} from '../player/walk';
import {Ground} from '../player/collision';
import activity from '../data/activities.json';
import island from '../data/island.json';
const setText=(element:HTMLElement,text:string)=>{if(element.textContent!==text)element.textContent=text;};

/** Guided crossing with an optional island visit. All positions are Three metres. */
export interface Crossing {departure:number[];landing:number[];route:number[][];beach:number[];clear:boolean}
export class BoatJourney {
 state:'shore'|'aboard'|'arrived'|'island'='shore';
 leg:'outbound'|'return'='outbound';
 progress=0;
 readonly durationSeconds=activity.durationSeconds;
 readonly departure=new THREE.Vector3().fromArray(activity.departure);
 readonly landing=new THREE.Vector3().fromArray(island.landing);
 readonly route=new THREE.CatmullRomCurve3(activity.route.map(p=>new THREE.Vector3().fromArray(p)),false,'centripetal');
 readonly boat=new THREE.Group();
 readonly routeClear:boolean;
 private panel=document.createElement('section');
 private button=document.createElement('button');
 private label=document.createElement('p');
 private returnButton=document.createElement('button');
 private pauseButton=document.createElement('button');
 private lookButton=document.createElement('button');
 private returnFeet=new THREE.Vector3();
 private returnLook=new THREE.Vector3();
 private paused=false;
 private lookYaw=0;
 private lookPitch=0;
 private dragging=false;
 constructor(private walk:Walk,private camera:THREE.PerspectiveCamera,meshes:THREE.Mesh[],scene:THREE.Scene,private crossing?:Crossing){
  if(crossing){this.departure.fromArray(crossing.departure);this.landing.fromArray(crossing.landing);this.route.points=crossing.route.map(p=>new THREE.Vector3().fromArray(p));}
  this.departure.y=walk.collision.height(this.departure.x,this.departure.z);
  this.landing.y=walk.collision.height(this.landing.x,this.landing.z);
  const source=meshes.filter(m=>m.name.startsWith('Boat_04_'));
  if(!source.length)throw new Error('Boat activity requires source Boat_04 geometry.');
  // Source boat 04 centre: Rhino (-5,38,0). Copy into a local origin; master remains untouched.
  for(const m of source){const copy=m.clone();copy.geometry=m.geometry.clone();copy.geometry.translate(5,0,38);this.boat.add(copy);}
  this.boat.name='Interpretive crossing boat · source Boat_04 copy';this.boat.visible=false;scene.add(this.boat);
  const ground=new Ground(meshes.filter(m=>[13,43].includes(m.userData.layerIndex)));
  const obstacles=meshes.filter(m=>![3,13,43,102].includes(m.userData.layerIndex)).map(m=>new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute));
  this.routeClear=crossing?.clear??Array.from({length:401},(_,i)=>this.route.getPointAt(i/400)).every(p=>
   [[0,0],[3,0],[-3,0],[0,3],[0,-3]].every(([x,z])=>ground.height(p.x+x,p.z+z)<.04)&&
   !obstacles.some(b=>b.max.y>0&&b.min.y<2&&p.x+3>b.min.x&&p.x-3<b.max.x&&p.z+3>b.min.z&&p.z-3<b.max.z));
  this.panel.id='boatPanel';this.panel.setAttribute('aria-label','Boat crossing');
  const title=document.createElement('strong');title.textContent='BOAT · Station ↔ Orlov Island';
  const note=document.createElement('small');note.textContent='Guided route · 24 seconds each way. Rental is documented in photo 02; this crossing and landing are interpretive.';
  if(crossing)note.textContent='Guided route · 24 seconds each way. The crossing passes viewpoint 328401.';
  this.button.id='boatAction';this.button.onclick=()=>this.action();
  this.returnButton.id='boatReturn';this.returnButton.textContent='End trip & return to station · Q';this.returnButton.onclick=()=>this.disembark(true);
  this.pauseButton.id='boatPause';this.pauseButton.onclick=()=>{this.paused=!this.paused;this.update(0);};
  this.lookButton.id='boatLook';this.lookButton.textContent='Look toward town';this.lookButton.onclick=()=>{this.lookYaw=this.lookYaw===0?Math.PI:0;setText(this.lookButton,this.lookYaw===0?'Look behind':'Look ahead');this.update(0);};
  this.panel.append(title,this.label,this.button,this.pauseButton,this.lookButton,this.returnButton,note);document.querySelector('#app')!.append(this.panel);
  addEventListener('keydown',e=>{
   const target=e.target;if(walk.photoOpen||e.repeat||(target instanceof HTMLElement&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))))return;
   if(e.code==='KeyF'&&((walk.acceptsWalkKeys&&(this.state==='shore'||this.state==='island'))||this.state==='arrived')){e.preventDefault();this.action();}
   if(e.code==='Space'&&this.state==='arrived'&&this.leg==='outbound'){e.preventDefault();this.land(true);}
   if(e.code==='KeyQ'&&this.state!=='shore'&&!(this.state==='island'&&walk.suspended)){e.preventDefault();this.disembark(true);}
   if(e.code==='Escape'&&this.state==='aboard')this.paused=true;
  });
  const canvas=document.querySelector<HTMLCanvasElement>('#scene')!;
  canvas.addEventListener('pointerdown',e=>{if((this.state==='aboard'||this.state==='arrived')&&e.button===0)this.dragging=true;});
  addEventListener('pointerup',()=>this.dragging=false);
  addEventListener('pointermove',e=>{if(!this.dragging||!['aboard','arrived'].includes(this.state))return;this.lookYaw-=e.movementX*.004;this.lookPitch=THREE.MathUtils.clamp(this.lookPitch-e.movementY*.003,-.65,.65);});
  addEventListener('pointerlockchange',()=>{if(['aboard','arrived'].includes(this.state)&&walk.locked)walk.pause();});
  addEventListener('blur',()=>{this.dragging=false;if(this.state==='aboard')this.paused=true;});this.update(0);
 }
 lookToward(target:THREE.Vector3){
  const at=this.leg==='outbound'?this.progress:1-this.progress,t=this.route.getTangentAt(at).multiplyScalar(this.leg==='outbound'?1:-1);
  const d=target.clone().sub(this.camera.position);
  this.lookYaw=Math.atan2(d.x,d.z)-Math.atan2(t.x,t.z);this.lookPitch=d.y/Math.max(.01,Math.hypot(d.x,d.z));this.update(0);
 }
 // Menu travel and reset bypass boarding. Keep the boat on the same
 // shore as the player and supply a return point for direct island visits.
 setTravelDestination(island:boolean){
  if(!this.crossing)return;
  // Continuing to a different photo from the boat has already placed the
  // walker at that stop. Disembarking normally would overwrite it.
  if(this.state==='aboard'||this.state==='arrived'){
   this.walk.suspended=false;this.dragging=false;this.paused=false;
   document.querySelector('#app')!.classList.remove('boat-mode');
  }
  if(this.walk.suspended)return;
  this.state=island?'island':'shore';
  this.boat.visible=island;
  if(island){
   this.returnFeet.copy(this.departure);
   this.returnLook.copy(this.route.points[0]);
   this.boat.position.copy(this.route.getPointAt(1));
   const t=this.route.getTangentAt(1);
   this.boat.rotation.y=Math.atan2(-t.z,t.x)-Math.atan2(-.121,.993);
  }
  this.update(0);
 }
 get near(){return this.walk.feet.distanceTo(this.state==='island'?this.landing:this.departure)<6;}
 private action(){if(this.state==='shore'||this.state==='island')this.board();else if(this.state==='arrived'&&this.leg==='outbound')this.land(true);else this.disembark(true);}
 board(){
  if(!this.walk.active||this.walk.suspended||!this.walk.grounded||!this.near||this.walk.photoOpen||!this.routeClear||!['shore','island'].includes(this.state))return;
  this.leg=this.state==='island'?'return':'outbound';
  if(this.leg==='outbound'){this.returnFeet.copy(this.walk.feet);this.returnLook.copy(this.walk.feet).add(this.camera.getWorldDirection(new THREE.Vector3()));}
  this.walk.pause();this.walk.suspended=true;this.state='aboard';this.progress=0;this.paused=false;this.lookYaw=0;this.lookPitch=0;
  this.boat.visible=true;setText(this.lookButton,this.leg==='outbound'?'Look toward town':'Look toward island');document.querySelector('#app')!.classList.add('boat-mode');this.update(0);
 }
 land(resume=false){
  if(this.state!=='arrived'||this.leg!=='outbound')return;
  this.state='island';this.walk.suspended=false;
  const foot=this.landing.clone();if(!this.crossing)foot.x+=3;foot.y=this.walk.collision.height(foot.x,foot.z);
  this.walk.relocate(foot,this.crossing?new THREE.Vector3().fromArray(this.crossing.beach):new THREE.Vector3(-280,foot.y,-22));
  document.querySelector('#app')!.classList.remove('boat-mode');this.update(0);if(resume)void this.walk.lock();
 }
 disembark(resume=false){
  if(this.state==='shore')return;
  this.state='shore';this.boat.visible=false;this.walk.suspended=false;if(this.walk.active)this.walk.relocate(this.returnFeet,this.returnLook);else this.walk.feet.copy(this.returnFeet);
  document.querySelector('#app')!.classList.remove('boat-mode');this.update(0);
  document.querySelector<HTMLButtonElement>('#resumeWalk')?.focus();if(resume)void this.walk.lock();
 }
 update(dt:number){
  if(!this.walk.active&&this.state!=='shore')this.disembark();
  this.panel.hidden=!this.walk.active||this.walk.photoOpen||!!this.crossing&&(this.state==='shore'&&!this.near||this.state==='island'&&this.walk.suspended);
  if(this.walk.photoOpen)return;
  const travelling=this.state==='aboard'||this.state==='arrived';
  this.returnButton.hidden=this.state==='shore'||this.state==='aboard'||(this.state==='arrived'&&this.leg==='return');this.pauseButton.hidden=this.state!=='aboard';this.lookButton.hidden=!travelling;
  if(!travelling){
   const onIsland=this.state==='island';
   setText(this.label,!this.routeClear?'Crossing blocked by source geometry; route needs review.':onIsland?
    `Explore Orlov beach · ${this.crossing?'335723':'Photo 03'} · T to sunbathe in the open beach area. Return to the landing to board (${Math.ceil(this.walk.feet.distanceTo(this.landing))} m).`:
    this.near?'A guided 24-second crossing. Press F to board, or Esc and click.':`Boat rental beside the rotunda station · ${Math.ceil(this.walk.feet.distanceTo(this.departure))} m`);
   setText(this.button,onIsland?'F · Board return boat':'F · Rent boat & board');this.button.disabled=!this.walk.grounded||this.walk.suspended||!this.near||!this.routeClear;return;
  }
  // Check along the curve even when a slow frame spans the entire 3 m
  // trigger. Stop at the first hit so closing the image resumes from there.
  const moving=!this.paused&&!document.hidden&&this.state==='aboard';
  const from=this.progress,to=moving?Math.min(1,from+Math.max(0,dt)/this.durationSeconds):from;
  let photo:string|undefined;
  if(this.crossing&&moving){
   const steps=Math.max(1,Math.ceil((to-from)*this.durationSeconds/.12));
   for(let i=1;i<=steps;i++){
    this.progress=THREE.MathUtils.lerp(from,to,i/steps);
    const at=this.route.getPointAt(this.leg==='outbound'?this.progress:1-this.progress);
    const hit=this.walk.stops.find(stop=>stop.trigger.update(Math.hypot(stop.position.x-at.x,stop.position.z-at.z),dt/steps,true));
    if(hit){photo=hit.config.photoId;break;}
   }
  }else this.progress=to;
  if(this.progress===1)this.state='arrived';
  const at=this.leg==='outbound'?this.progress:1-this.progress,p=this.route.getPointAt(at),t=this.route.getTangentAt(at).multiplyScalar(this.leg==='outbound'?1:-1);
  this.boat.position.copy(p);this.boat.rotation.y=Math.atan2(-t.z,t.x)-Math.atan2(-.121,.993);
  const direction=t.clone().applyAxisAngle(new THREE.Vector3(0,1,0),this.lookYaw);direction.y=this.lookPitch;
  this.camera.position.copy(p).add(new THREE.Vector3(0,1.8,0));this.camera.lookAt(this.camera.position.clone().addScaledVector(direction,12));
  if(photo)this.walk.showBoatPhoto(photo);
  setText(this.label,this.state==='arrived'?(this.leg==='outbound'?'Orlov Island landing · F or Space to step ashore. The boat will wait for you.':'Rescue station landing · F to disembark.'):
   `${this.paused?'Paused':'Crossing to '+(this.leg==='outbound'?'Orlov Island':'the rescue station')} · ${Math.ceil((1-this.progress)*this.durationSeconds)} seconds remaining`);
  this.button.disabled=false;setText(this.button,this.state==='arrived'?(this.leg==='outbound'?'Step ashore · F / Space':'Disembark at station · F'):'End journey & return to station · Q');
  this.pauseButton.hidden=this.state==='arrived';setText(this.pauseButton,this.paused?'Continue journey':'Pause journey');
  document.querySelector('#legend')!.textContent='Guided crossing · DRAG Look around · ESC Pause · Q Return to station';
 }
}
