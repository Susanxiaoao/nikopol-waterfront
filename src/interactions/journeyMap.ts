import * as THREE from 'three';
import {Walk} from '../player/walk';
import {BoatJourney} from './boat';
import island from '../data/island.json';

/** Static source-mesh plan plus a lightweight 10 Hz position/heading overlay. No second 3D renderer. */
export function createJourneyMap(meshes:THREE.Mesh[],walk:Walk,boat:BoatJourney,camera:THREE.Camera){
 const panel=document.createElement('section');panel.id='journeyMap';panel.setAttribute('aria-label','Local crossing map');
 const title=document.createElement('strong');title.textContent='YOU ARE HERE · N ↑';
 const canvas=document.createElement('canvas');canvas.width=600;canvas.height=380;canvas.setAttribute('aria-label','Scene map: Orlov Island west of the rescue station, with crossing route, landing, beach and Photo 03');
 const caption=document.createElement('small');caption.textContent='Scene plan · dashed line: guided crossing · arrow: your view';panel.append(title,canvas,caption);document.querySelector('#app')!.append(panel);
 const base=document.createElement('canvas');base.width=600;base.height=380;const ctx=base.getContext('2d')!,live=canvas.getContext('2d')!;
 const bounds={minX:-410,maxX:75,minZ:-130,maxZ:140};
 const project=(x:number,z:number)=>[(x-bounds.minX)/(bounds.maxX-bounds.minX)*600,(z-bounds.minZ)/(bounds.maxZ-bounds.minZ)*380];
 ctx.fillStyle='#799ca0';ctx.fillRect(0,0,600,380);
 // Draw the original land and building triangles; no invented island outline or map registration.
 for(const mesh of [...meshes].sort((a,b)=>([13,43].includes(a.userData.layerIndex)?-1:1)-([13,43].includes(b.userData.layerIndex)?-1:1))){
  const land=[13,43].includes(mesh.userData.layerIndex);if(!land&&![4,5,6,9,10,11,101].includes(mesh.userData.layerIndex))continue;
  const positions=mesh.geometry.getAttribute('position'),indices=mesh.geometry.index!;
  ctx.fillStyle=mesh.userData.layerIndex===13?'#d5c795':land?'#aeb891':'#53695f';ctx.beginPath();
  for(let i=0;i<indices.count;i+=3){const points=[0,1,2].map(j=>[positions.getX(indices.getX(i+j)),positions.getZ(indices.getX(i+j))]);
   if(points.every(p=>p[0]<bounds.minX)||points.every(p=>p[0]>bounds.maxX)||points.every(p=>p[1]<bounds.minZ)||points.every(p=>p[1]>bounds.maxZ))continue;
   points.forEach((p,j)=>{const [x,y]=project(...p as [number,number]);if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.closePath();
  }ctx.fill();
 }
 ctx.strokeStyle='#fff5da';ctx.lineWidth=3;ctx.setLineDash([7,6]);ctx.beginPath();for(let i=0;i<=100;i++){const p=boat.route.getPointAt(i/100),[x,y]=project(p.x,p.z);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();ctx.setLineDash([]);
 const mark=(x:number,z:number,label:string,dx=8,dy=-9)=>{const [u,v]=project(x,z);ctx.fillStyle='#244b40';ctx.beginPath();ctx.arc(u,v,5,0,Math.PI*2);ctx.fill();ctx.font='bold 23px Arial';ctx.lineWidth=4;ctx.strokeStyle='#f6f2df';ctx.strokeText(label,u+dx,v+dy);ctx.fillText(label,u+dx,v+dy);};
 mark(2,-30,'Station',-38,-30);mark(-15,-51,'Bathhouses',-134,-34);mark(-242,-22,'Landing',8,-12);mark(-280,10,'Beach',8,20);mark(-300,-22,'Photo 03',-100,-13);
 ctx.font='bold 23px Arial';ctx.fillStyle='#334f47';ctx.fillText('ORLOV ISLAND',28,335);ctx.fillText('NIKOPOL',475,335);ctx.fillStyle='#f8f3df';ctx.font='18px Arial';ctx.fillText('Dnipro',325,260);
 let elapsed=1;const direction=new THREE.Vector3();
 return {element:panel,update(dt:number){panel.hidden=!walk.active||walk.photoOpen||!['aboard','arrived'].includes(boat.state);if(panel.hidden)return;elapsed+=dt;if(elapsed<.1)return;elapsed=0;
  live.clearRect(0,0,600,380);live.drawImage(base,0,0);
  const p=['aboard','arrived'].includes(boat.state)?boat.boat.position:walk.feet;const [x,y]=project(p.x,p.z);camera.getWorldDirection(direction);
  const clampedX=THREE.MathUtils.clamp(x,8,592),clampedY=THREE.MathUtils.clamp(y,8,372);
  live.save();live.translate(clampedX,clampedY);live.rotate(Math.atan2(direction.z,direction.x)+Math.PI/2);live.beginPath();live.moveTo(0,-13);live.lineTo(9,9);live.lineTo(0,5);live.lineTo(-9,9);live.closePath();live.fillStyle='#e29b38';live.strokeStyle='#fff';live.lineWidth=2;live.fill();live.stroke();live.restore();
  const rest=project(island.sunbath[0],island.sunbath[2]);live.strokeStyle='#e29b38';live.lineWidth=2;live.beginPath();live.arc(rest[0],rest[1],10,0,Math.PI*2);live.stroke();
  panel.dataset.position=`${p.x.toFixed(2)},${p.z.toFixed(2)}`;caption.textContent=x<0||x>600||y<0||y>380?'You are outside this local map · arrow is at the map edge':'Scene plan · dashed: crossing · arrow: your view';
 }};
}
