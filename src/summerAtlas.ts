import * as T from 'three';
import type {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {Walk} from './player/walk';
import type {summerVisits} from './summerVisits';
import {bathThresholds} from './summerDoors';


export function summerAtlas(w:Walk,camera:T.PerspectiveCamera,orbit:OrbitControls,visits:Awaited<ReturnType<typeof summerVisits>>,nearby:(p:number[])=>number[]){
 const panel=document.createElement('nav');panel.id='summerAtlas';panel.setAttribute('aria-label','Explore Summer 1912');
 const select=document.createElement('select');select.setAttribute('aria-label','Travel destination');
 const places=['Rescue station · boat rental','North bathhouse · changing deck','South bathhouse · entrance','Orlov Island · beach','Shipmill · machinery floor','Mykytyn Sich · promenade'];
 const coords=[visits.boat.departure.toArray(),visits.bath.sessions[0].route.locker,visits.bath.sessions[1].route.entrance,visits.sunbath.position.toArray(),[-322.6,3.5814,-242],[-609,14,-185]];
 const targets=[[-702,0,-837],[-706,1,-823],visits.bath.sessions[1].route.locker,[-710,0,-837],[-322.65,4,-239.5],[-596,1,-207]];
 for(const name of places)select.add(new Option(name));
 panel.append(select);
 function button(label:string,action:()=>void){const el=document.createElement('button');el.textContent=label;el.onclick=action;panel.append(el);return el;}
 function overview(){
  if(w.active)w.exit();camera.position.set(-773,45,-859);orbit.target.set(-711,0,-830);orbit.update();
  document.querySelector('#legend')!.textContent='Double-click to walk · Drag to orbit · Scroll to zoom · Select a photograph or travel to a destination';
 }
 button('Travel',()=>{const i=select.selectedIndex;if(!w.active)w.enter();const p=coords[i];const feet=new T.Vector3().fromArray(p);feet.y=w.collision.height(p[0],p[2],p[1]+.45);
  if(!w.collision.canStand(feet.x,feet.z,feet.y))feet.fromArray(nearby(p));
  w.relocate(feet,new T.Vector3().fromArray(targets[i]));
  visits.boat.setTravelDestination(i===3);void w.lock();
 });
 button('Aerial map',overview);
 button('Full waterfront',()=>{overview();camera.position.set(-1060,780,-490);orbit.target.set(-585,0,-500);orbit.update();});
 const doorButton=button('Use bathhouse door · G',throughDoor);
 const doors=bathThresholds.map(t=>new T.Vector3(t.x,t.y,t.z));
 function nearestDoor(){return doors.reduce((a,b)=>w.feet.distanceTo(a)<w.feet.distanceTo(b)?a:b);}
 function throughDoor(){
  if(!w.active||w.suspended||w.photoOpen)return;
  // Inside a changing room the outer door can be slightly closer than
  // the pool door. Prefer the opening the player is facing.
  const facing=camera.getWorldDirection(new T.Vector3()).setY(0).normalize();
  const ahead=doors.filter(d=>d.distanceTo(w.feet)<=3.5&&d.clone().sub(w.feet).setY(0).normalize().dot(facing)>.65);
  const center=ahead.sort((a,b)=>a.distanceToSquared(w.feet)-b.distanceToSquared(w.feet))[0]??nearestDoor();
  if(center.distanceTo(w.feet)>3.5)return;
  const {direction}=bathThresholds[doors.indexOf(center)];
  const normal=new T.Vector3(direction.x,0,direction.y);
  const sign=w.feet.clone().sub(center).dot(normal)>0?-1:1;
  for(const distance of [1.15,1.45,.85,1.8,2.1])for(const side of [0,.35,-.35]){
   const p=center.clone().addScaledVector(normal,sign*distance);p.x-=side*normal.z;p.z+=side*normal.x;
   p.y=w.collision.height(p.x,p.z,center.y+.45);
   if(Math.abs(p.y-center.y)>.5||!w.collision.canStand(p.x,p.z,p.y))continue;
   w.relocate(p,p.clone().addScaledVector(normal,sign*3));void w.lock();return;
  }
 }
 addEventListener('keydown',e=>{if(e.code==='KeyG'&&!e.repeat)throughDoor();});

 const speed=button('Speed ×1',()=>{w.fastTravel=!w.fastTravel;speed.textContent=w.fastTravel?'Speed ×6':'Speed ×1';speed.setAttribute('aria-pressed',String(w.fastTravel));});

 const marker=w.stops.find(s=>s.config.photoId==='photo_02')!.marker;
 const riverButton=document.createElement('button');riverButton.textContent='Locate photo 328401';document.querySelector('#boatPanel')!.append(riverButton);
 riverButton.onclick=()=>{const target=marker.position.clone().add(new T.Vector3(0,2,0));visits.boat.lookToward(target);};
 document.querySelector('#app')!.append(panel);overview();
 return {update(){
  const atDoor=w.active&&w.feet.distanceTo(nearestDoor())<=3.5;
  if(atDoor&&!doorButton.isConnected)panel.insertBefore(doorButton,speed);
  if(!atDoor&&doorButton.isConnected)doorButton.remove();
  panel.hidden=w.suspended||w.photoOpen;
  marker.visible=w.active&&!w.photoOpen;
  riverButton.hidden=!['aboard','arrived'].includes(visits.boat.state);
 }};
}
