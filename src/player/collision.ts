import {inBathPassage} from '../summerDoors';
import * as THREE from 'three';
import checkpoints from '../data/checkpoints.json';
import bathhouses from '../data/bathhouses.json';
import island from '../data/island.json';
interface Triangle{a:THREE.Vector3;b:THREE.Vector3;c:THREE.Vector3}
/** Spatial index of actual source triangles, in the single documented Y-up basis. */
export class Ground {
 private cells=new Map<string,Triangle[]>();
 constructor(meshes:THREE.Mesh[]){
  for(const mesh of meshes){const p=mesh.geometry.getAttribute('position');const idx=mesh.geometry.index!;
   for(let i=0;i<idx.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,idx.getX(i)),b=new THREE.Vector3().fromBufferAttribute(p,idx.getX(i+1)),c=new THREE.Vector3().fromBufferAttribute(p,idx.getX(i+2));
    const cross=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a));if(Math.abs(cross.y)/cross.length()<.55)continue;
    const t={a,b,c};for(let x=Math.floor(Math.min(a.x,b.x,c.x)/8);x<=Math.floor(Math.max(a.x,b.x,c.x)/8);x++)for(let z=Math.floor(Math.min(a.z,b.z,c.z)/8);z<=Math.floor(Math.max(a.z,b.z,c.z)/8);z++){const key=`${x},${z}`;const list=this.cells.get(key)??[];list.push(t);this.cells.set(key,list);}
   }
  }
 }
 height(x:number,z:number,ceiling=Infinity){let height=-Infinity;
  for(const {a,b,c} of this.cells.get(`${Math.floor(x/8)},${Math.floor(z/8)}`)??[]){const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-10)continue;
   const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den;const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;const w=1-u-v;
   if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6){const y=u*a.y+v*b.y+w*c.y;if(y<=ceiling)height=Math.max(height,y);}
  }return height;
 }
}
export interface Slope { id:string;from:[number,number,number];to:[number,number,number];width:number;sourceIds:string[] }
export class Collision {
 private walls=new Map<string,{a:THREE.Vector3;b:THREE.Vector3;c:THREE.Vector3}[]>();
 private wallAt(x:number,y:number,z:number){
  if(this.masterplan&&inBathPassage(x,y,z))return false;
  const p=new THREE.Vector3(x,y+1,z),nearest=new THREE.Vector3();
  return this.walls.get(Math.floor(x/4)+','+Math.floor(z/4))?.some(t=>{
    if(Math.max(t.a.y,t.b.y,t.c.y)<y+.4||Math.min(t.a.y,t.b.y,t.c.y)>y+1.6)return false;
    new THREE.Triangle(t.a,t.b,t.c).closestPointToPoint(p,nearest);
    return nearest.distanceToSquared(p)<.055;
  });
 }
 private deck:Ground;
 readonly ground:Ground;readonly proxies:Ground;readonly islandGround:Ground;private blockers:THREE.Box3[]=[];
 constructor(meshes:THREE.Mesh[],slopes:Slope[],private masterplan=false){
  for(const mesh of meshes.filter(m=>m.userData.wallSurface)){
   const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index!;
   for(let i=0;i<idx.count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,idx.getX(i+j)));
    if(Math.abs(new THREE.Triangle(a,b,c).getNormal(new THREE.Vector3()).y)>.45)continue;
    const tri={a,b,c};
    for(let x=Math.floor(Math.min(a.x,b.x,c.x)/4);x<=Math.floor(Math.max(a.x,b.x,c.x)/4);x++)
     for(let z=Math.floor(Math.min(a.z,b.z,c.z)/4);z<=Math.floor(Math.max(a.z,b.z,c.z)/4);z++){
      const key=x+','+z;if(!this.walls.has(key))this.walls.set(key,[]);this.walls.get(key)!.push(tri);
     }
   }
  }
  this.deck=new Ground(meshes.filter(m=>m.userData.plankedPlatform));
  this.islandGround=new Ground(meshes.filter(m=>m.userData.layerIndex===13));
  this.ground=new Ground(meshes.filter(m=>m.name==='Terrain_v09_single_C2_surface'||m.name==='Khersonska_street_grade_ribbon'||m.name.includes('intermediate_landing')||[13,23,27].includes(m.userData.layerIndex)||m.userData.walkable));
  const proxyMeshes=slopes.map(s=>{const a=new THREE.Vector3(...s.from),b=new THREE.Vector3(...s.to);const d=new THREE.Vector3(b.x-a.x,0,b.z-a.z).normalize();const side=new THREE.Vector3(-d.z,0,d.x).multiplyScalar(s.width/2);const points=[a.clone().add(side),a.clone().sub(side),b.clone().add(side),b.clone().sub(side)];const g=new THREE.BufferGeometry().setFromPoints(points);g.setIndex([0,1,2,1,3,2]);return new THREE.Mesh(g);});
  // Flat 0.4 m end pads support the player's radius at the first/last tread.
  for(const s of slopes){const a=new THREE.Vector3(...s.from),b=new THREE.Vector3(...s.to),d=new THREE.Vector3(b.x-a.x,0,b.z-a.z).normalize(),side=new THREE.Vector3(-d.z,0,d.x).multiplyScalar(s.width/2);for(const [end,sign] of [[a,-1],[b,1]] as [THREE.Vector3,number][]){const outside=end.clone().addScaledVector(d,.4*sign);const g=new THREE.BufferGeometry().setFromPoints([end.clone().add(side),end.clone().sub(side),outside.clone().add(side),outside.clone().sub(side)]);g.setIndex([0,1,2,1,3,2]);proxyMeshes.push(new THREE.Mesh(g));}}
  this.proxies=new Ground(proxyMeshes);
  for(const m of meshes){const layer=m.userData.layerIndex;if(![4,5,6,9,10,11,15,24,26,34].includes(layer)&&!m.userData.solid)continue;
   if(m.name.startsWith('Station_brace_'))continue;const b=new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute);
   // Small trim is not a wall. Whole source solids remain unmoved.
   if(m.userData.solid||b.max.y-b.min.y>.5||m.name.startsWith('Veranda_')||m.name==='Station_deck_WRAPAROUND_v02')this.blockers.push(b);
  }
 }
 height(x:number,z:number,ceiling=Infinity){const proxy=this.proxies.height(x,z,ceiling);if(Number.isFinite(proxy))return proxy;
  const ground=this.ground.height(x,z,ceiling);
  // Bridge narrow seams only when two opposing planks support the same elevation.
  const stationSeam=x>=-724&&x<=-713&&z>=-844&&z<=-833&&ground<4.64&&ceiling>=4.65;
  const bathSeam=x>=-729&&x<=-685&&z>=-830&&z<=-716&&Number.isFinite(ceiling)&&ground<ceiling-.52;
  if(this.masterplan&&(stationSeam||bathSeam)){
   for(const [dx,dz] of [[.09,0],[0,.09]]){
    const a=this.deck.height(x-dx,z-dz,ceiling),b=this.deck.height(x+dx,z+dz,ceiling);
    if(Number.isFinite(a)&&Math.abs(a-b)<.08&&(a+b)/2>ground)return (a+b)/2;
   }
  }
  return ground;}
 canStand(x:number,z:number,y:number){// Only the source station stair corridor may extend beyond the bank's x=-2 limit.
  if(this.masterplan)return Number.isFinite(y)&&y>=-.65&&!this.wallAt(x,y,z)&&!this.blockers.some(b=>x+.22>b.min.x&&x-.22<b.max.x&&z+.22>b.min.z&&z-.22<b.max.z&&y+1.6>b.min.y&&y+.42<b.max.y);
  const stationStair=x>=-6.1&&x< -2&&z>=-25.625&&z<=-24.025&&Math.abs(y-this.proxies.height(x,z,y+.45))<.5;
  const photoArea=checkpoints.slice(2).some(c=>Math.hypot(x-c.localPosition[0],z-c.localPosition[2])<22);
  const bathArea=bathhouses.some(b=>{const west=b.outer[0][0],east=b.outer[1][0]+3,north=b.outer[0][1],south=Math.min(...b.outer.map(p=>p[1]));return (x>=west-.1&&x<=east+.4&&z>=south-.1&&z<=north+.1)||(x>=east-.5&&x<=b.shoreX+.3&&Math.abs(z-b.entranceZ)<=1.05);});
  const islandHeight=this.islandGround.height(x,z);
  const islandArea=Number.isFinite(islandHeight)&&islandHeight>=.045;
  const landingArea=x>=island.landing[0]-.5&&x<=island.boatLanding[0]+.5&&Math.abs(z-island.landing[2])<=.65;
  if((!photoArea&&!bathArea&&!islandArea&&!landingArea&&((x< -2&&!stationStair)||x>78||z> -2||z< -65))||!Number.isFinite(y)||(bathArea?y<-.7:islandArea||landingArea?y<.045:y<.18))return false;
  return !this.blockers.some(b=>x+.28>b.min.x&&x-.28<b.max.x&&z+.28>b.min.z&&z-.28<b.max.z&&y+1.6>b.min.y&&y+.42<b.max.y);
 }
 /** Air travel remains above supported, playable ground; roofs and water are not destinations. */
 moveAir(from:THREE.Vector3,dx:number,dz:number,dy:number){
  const next=from.clone();
  const clear=(x:number,z:number,y:number)=>this.canStand(x,z,y)&&!this.blockers.some(b=>
   x+.28>b.min.x&&x-.28<b.max.x&&z+.28>b.min.z&&z-.28<b.max.z&&y+1.65>b.min.y&&y<b.max.y);
  for(const [sx,sz] of [[dx,0],[0,dz]]){
   const x=next.x+sx,z=next.z+sz,h=this.height(x,z,next.y+.02);
   const supported=[[.24,0],[-.24,0],[0,.24],[0,-.24]].every(([a,b])=>{
    const sample=this.height(x+a,z+b,next.y+.02);return Number.isFinite(sample)&&Math.abs(sample-h)<.5;
   });
   if(supported&&this.canStand(x,z,h)&&h<=next.y+.02&&clear(x,z,next.y))next.set(x,next.y,z);
  }
  const floor=this.height(next.x,next.z,next.y+.02);
  const y=Math.max(floor,next.y+dy);
  const hitCeiling=dy>0&&!clear(next.x,next.z,y);
  if(!hitCeiling)next.y=y;
  return {position:next,landed:dy<=0&&next.y<=floor+.0001,hitCeiling};
 }
 move(from:THREE.Vector3,dx:number,dz:number){const next=from.clone();const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
  for(let i=0;i<n;i++){for(const [sx,sz] of [[dx/n,0],[0,dz/n]]){const x=next.x+sx,z=next.z+sz;const y=this.height(x,z,next.y+.45);if(Math.abs(y-next.y)>.45||!this.canStand(x,z,y))continue;
    const supported=[[.24,0],[-.24,0],[0,.24],[0,-.24]].every(([a,b])=>{const h=this.height(x+a,z+b,y+.45);return Number.isFinite(h)&&Math.abs(h-y)<.5;});if(supported)next.set(x,y,z);
  }}return next;
 }
}
