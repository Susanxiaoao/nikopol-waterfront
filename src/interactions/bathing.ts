import * as THREE from 'three';
import {Walk} from '../player/walk';
import configs from '../data/bathhouses.json';
export interface BathhouseRoute {
 // Optional v11 second changing area (x,z) and the open water's footprint.
 room?:number[]; pool?:{half:number;angle:number};
 id:string;locker:number[];entrance:number[];shore:number[];stairTop:number[];stairBottom:number[];water:number[];upperY:number;lowerY:number;waterFloorY:number;footprint:number[][]}
type Phase='ready'|'stored'|'bathed'|'complete';
const inside=(x:number,z:number,ring:number[][])=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const text=(e:HTMLElement,s:string)=>{if(e.textContent!==s)e.textContent=s;};

/** A local bathing sequence; room layout/lockers are interpretation requested by the user. */
export class Bathing {
 readonly sessions: {route:BathhouseRoute;phase:Phase;waterSeconds:number}[];
 readonly signs=new THREE.Group();
 private panel=document.createElement('section');private title=document.createElement('strong');private status=document.createElement('p');private button=document.createElement('button');
 private inBath=false;
 private bathFeet=new THREE.Vector3();
 private bathLook=new THREE.Vector3();
 constructor(private walk:Walk,routes:BathhouseRoute[],scene:THREE.Scene,private visitCamera?:THREE.Camera){
  this.sessions=routes.map(route=>({route,phase:'ready',waterSeconds:0}));
  this.panel.id='bathingPanel';this.panel.setAttribute('aria-label','Bathing activity');this.button.id='lockerAction';
  const note=document.createElement('small');note.textContent=visitCamera?'The changing decks and bathing sequence are interpretive.':'Photo 05 documents the bathing houses. The two-level interior and lockers are an interpretive reconstruction.';
  this.button.onclick=()=>{this.useLocker();void walk.lock();};this.panel.append(this.title,this.status,this.button,note);document.querySelector('#app')!.append(this.panel);
  addEventListener('keydown',e=>{if(e.code!=='KeyB'||e.repeat||!walk.acceptsWalkKeys||walk.photoOpen||(walk.suspended&&!this.inBath)||!walk.active)return;const t=e.target;if(t instanceof HTMLElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))return;e.preventDefault();this.useLocker();});
  for(const route of routes){
   for(const [label,p] of (visitCamera?[['CHANGING DECK · B',route.locker]]:[['UPPER ENTRY',route.shore],['LOCKERS · B',route.locker],['STAIRS ↓',route.stairTop],['WATER →',route.stairBottom]]) as [string,number[]][]){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#f5f0dc';ctx.fillRect(0,0,512,128);ctx.fillStyle='#244b40';ctx.font='bold 48px Arial';ctx.textAlign='center';ctx.fillText(label,256,82);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false,toneMapped:false}));sign.position.fromArray(p).add(new THREE.Vector3(0,1.1,0));sign.scale.set(1.5,.375,1);this.signs.add(sign);
   }

  }
  scene.add(this.signs);this.update(0);
 }
 private distance(route:BathhouseRoute){
  const {x,y,z}=this.walk.feet,[lx,ly,lz]=route.locker;
  let distance=Math.hypot(x-lx,y-ly,z-lz);
  if(route.room)distance=Math.min(distance,Math.hypot(x-route.room[0],y-ly,z-route.room[1]));
  return distance;
 }
 get nearest(){return this.sessions.reduce((a,b)=>this.distance(a.route)<=this.distance(b.route)?a:b);}
 get nearLocker(){const s=this.nearest;return this.distance(s.route)<1.8&&Math.abs(this.walk.feet.y-s.route.upperY)<.3;}
 private get canUseBath(){
  if(this.nearLocker)return true;
  const {route,phase}=this.nearest;
  if(!route.pool||phase==='ready'||phase==='complete')return false;
  const {x,y,z}=this.walk.feet,{angle,half}=route.pool;
  const dx=x-route.water[0],dz=z-route.water[2],cs=Math.cos(angle),sn=Math.sin(angle);
  const edge=Math.max(Math.abs(dx*cs+dz*sn),Math.abs(dz*cs-dx*sn))-half;
  return Math.abs(y-route.upperY)<.3&&edge>=0&&edge<1.8;
 }
 useLocker(){
  if(this.inBath){
   this.inBath=false;this.walk.suspended=false;this.walk.relocate(this.bathFeet,this.bathLook);this.update(0);return;
  }
  if(!this.walk.active||this.walk.suspended||this.walk.photoOpen||!this.walk.grounded||!this.canUseBath)return;
  const s=this.nearest;
  if(this.visitCamera&&s.phase==='stored'){
   this.bathFeet.copy(this.walk.feet);this.bathLook.copy(this.bathFeet).add(this.visitCamera.getWorldDirection(new THREE.Vector3()));
   this.walk.pause();this.walk.suspended=true;this.inBath=true;s.waterSeconds=0;
   this.visitCamera.position.fromArray(s.route.water).y+=1.05;
   this.visitCamera.lookAt(new THREE.Vector3().fromArray(s.route.locker));this.update(0);return;
  }
  if(s.phase==='ready'||s.phase==='complete'){s.phase='stored';s.waterSeconds=0;}else if(s.phase==='bathed'){s.phase='complete';}else{s.phase='ready';s.waterSeconds=0;}this.update(0);
 }
 update(dt:number){
  const w=this.walk,s=this.nearest,c=configs.find(c=>c.id===s.route.id)!;
  if(this.visitCamera&&this.inBath){
   if(!document.hidden)s.waterSeconds+=dt;
   if(s.waterSeconds>=3)s.phase='bathed';
   this.panel.hidden=false;this.button.disabled=false;
   text(this.title,c.name);text(this.status,s.phase==='bathed'?'Bath complete. Return to the changing deck.':'Bathing in the pool…');text(this.button,'B · Return to deck');return;
  }
  const available=w.active&&!w.suspended&&!w.photoOpen;
  const inWater=!this.visitCamera&&w.active&&!w.suspended&&w.feet.y<.05&&inside(w.feet.x,w.feet.z,c.inner);
  w.wading=this.visitCamera?w.feet.y<-.1:inWater;
  this.signs.visible=w.active&&!w.suspended&&!w.photoOpen;
  this.panel.hidden=!available||!this.canUseBath;
  if(inWater&&s.phase==='stored'&&w.locked&&w.grounded&&!w.photoOpen&&!document.hidden){s.waterSeconds+=Math.min(Math.max(dt,0),.1);if(s.waterSeconds>=3)s.phase='bathed';}
  text(this.title,`BATHING · ${c.name}`);
  let message='';
  if(s.phase==='ready'||s.phase==='complete')message=inWater?'You are in the shallow bathing enclosure. Visit an upstairs locker to begin.':this.nearLocker?(s.phase==='complete'?'Belongings collected. Bathing visit complete. You can begin another visit.':'Use a locker to store your belongings before bathing.'):'Enter by the upper bridge. Find the lockers on the changing floor.';
  else if(s.phase==='stored')message=inWater?'Bathing in the enclosed water…':w.feet.y<1?'Follow the short water steps into the bathing enclosure.':'Belongings stored. Follow the upper gallery to STAIRS ↓, then descend to the water.';
  else message=this.nearLocker?'Return to your locker to collect your belongings.':'Bathing visit complete. Walk up the stairs and return to your locker.';
  text(this.status,message);this.button.disabled=!this.canUseBath;
  if(this.visitCamera&&s.phase==='stored')text(this.status,'Belongings stored. Press B here or at the pool edge to bathe.');
  if(this.visitCamera&&s.phase==='bathed')text(this.status,'Bath complete. Press B to collect your belongings.');
  const action=s.phase==='stored'?(this.visitCamera?'Enter the bath':'Collect belongings / cancel'):s.phase==='bathed'?'Collect belongings':'Use locker';
  text(this.button,(w.locked?'B · ':'')+action);
 }
}
