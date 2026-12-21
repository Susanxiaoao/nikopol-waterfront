import {landingDoors} from './summerAccess';
import * as T from 'three';
// Centres and sill heights of the eight closed Rhino door leaves on layer 166.
export const bathDoors=[
 [-695.25,.74,-755.88],[-701.46,.74,-755.17],[-707.38,1.43,-763.19],
 [-708.09,1.43,-769.39],[-709.44,1.43,-779.44],[-710.08,1.43,-785.65],
 [-711.2,1.43,-795.9],[-711.77,1.43,-802.12],
];
export function openBathDoors(g:T.BufferGeometry,scene:T.Scene){
 const pos=g.attributes.position,idx=g.index!,keep:number[]=[];
 const bounds=bathDoors.map(([x,y,z],i)=>new T.Box3(new T.Vector3(x-(i<2?.46:.07),y-.02,z-(i<2?.07:.46)),new T.Vector3(x+(i<2?.46:.07),y+1.98,z+(i<2?.07:.46))));
 const pt=new T.Vector3();
 for(let i=0;i<idx.count;i+=3){const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
  if(!bounds.some(box=>[a,b,c].every(j=>box.containsPoint(pt.fromBufferAttribute(pos,j)))))keep.push(a,b,c);
 }
 g.setIndex(keep);
 const trim=new T.MeshStandardMaterial({color:'#f2dbac',emissive:'#564329'});
 for(const [i,[x,y,z]] of bathDoors.entries()){
  const frame=new T.Group();frame.position.set(x,y,z);frame.rotation.y=i<2?-.115:Math.PI/2-.115;
  for(const side of [-1,1]){const jamb=new T.Mesh(new T.BoxGeometry(.07,2,.18),trim);jamb.position.set(side*.48,1,0);frame.add(jamb);}
  const lintel=new T.Mesh(new T.BoxGeometry(1.04,.12,.18),trim);lintel.position.y=2;frame.add(lintel);scene.add(frame);
 }
}

// Continuous walking surfaces span the spaces between the modeled deck boards.
export const bathThresholds=[
 ...bathDoors.map(([x,sill,z],i)=>({
   x,y:sill-.025,z,direction:new T.Vector2(i<2?.115:1,i<2?1:-.115).normalize(),length:2.35,width:.95
 })),
 ...landingDoors.map(({x,y,z,angle})=>({
   x,y,z,direction:new T.Vector2(Math.cos(angle),Math.sin(angle)),length:1.25,width:1.15
 })),
];
export function inBathPassage(x:number,y:number,z:number){
 return bathThresholds.some(t=>{
  const dx=x-t.x,dz=z-t.z;
  return Math.abs(y-t.y)<1.65&&Math.abs(dx*t.direction.x+dz*t.direction.y)<t.length&&Math.abs(dx*t.direction.y-dz*t.direction.x)<.29;
 });
}
