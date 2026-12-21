import * as THREE from 'three';
import configs from '../data/bathhouses.json';
import {Ground} from '../player/collision';
import {createMaterial} from './materials';

/** Reversible game reconstruction: source outer/pool polygons, user-requested two-level program. */
export function rebuildBathhouses(source:THREE.Mesh[]){
 const terrain=source.find(m=>m.name==='Terrain_v09_single_C2_surface')!,ground=new Ground([terrain]);
 const report=[];
 const material=new Map<string,THREE.Material>();
 for(const c of configs){
  const originals=source.filter(m=>m.name.startsWith('Bathhouse_'+c.id+'_'));
  const ids=originals.map(m=>m.userData.id);for(const m of originals)source.splice(source.indexOf(m),1);
  const add=(name:string,g:THREE.BufferGeometry,kind='wood',flags:Record<string,unknown>={})=>{
   g.deleteAttribute('uv');if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i));
   if(!material.has(kind)){
    const surface=createMaterial(kind);
    // Constant, subtle interior fill replaces four global point lights.
    // It adds no lights to terrain/water shaders and keeps shaded stairs readable.
    surface.emissive.copy(surface.color);surface.emissiveIntensity=.12;
    material.set(kind,surface);
   }
   const mesh=new THREE.Mesh(g,material.get(kind));mesh.name=`Bath_${c.id}_${name}`;
   mesh.userData={id:'derived:'+mesh.name,name:mesh.name,layer:`Two-level bathhouse ${c.id}`,layerIndex:101,derived:true,bathhouse:c.id,materialKind:kind,sourceIds:ids,...flags};source.push(mesh);return mesh;
  };
  const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,flags:Record<string,unknown>={},kind='wood')=>add(name,new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z),kind,flags);
  const segment=(name:string,a:number[],b:number[],y:number,h:number,thickness=.12,solid=true)=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],g=new THREE.BoxGeometry(Math.hypot(dx,dz),h,thickness).rotateY(-Math.atan2(dz,dx)).translate((a[0]+b[0])/2,y+h/2,(a[1]+b[1])/2);
   return add(name,g,'wood',{solid});
  };
  const polygon=(name:string,outer:number[][],holes:number[][][],y:number,depth:number,flags:Record<string,unknown>,kind='wood')=>{
   const shape=new THREE.Shape(outer.map(([x,z])=>new THREE.Vector2(x,-z)));
   shape.holes=holes.map(r=>new THREE.Path(r.map(([x,z])=>new THREE.Vector2(x,-z))));
   return add(name,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1}).rotateX(-Math.PI/2).translate(0,y-depth,0),kind,flags);
  };
  const west=c.outer[0][0],east=c.outer[1][0]+3,north=c.outer[0][1],south=c.outer[2][1],poolWest=c.inner[0][0];
  const stairX=(west+poolWest)/2,stairWidth=1.5;
  const upperOuter=c.outer.map(p=>[...p]);upperOuter[1][0]=east;upperOuter[2][0]=east;
  const stairHole=[[stairX-.86,c.stairTopZ+.05],[stairX+.86,c.stairTopZ+.05],[stairX+.86,c.stairBottomZ-.5],[stairX-.86,c.stairBottomZ-.5]];
  polygon('upper_changing_floor',upperOuter,[c.inner,stairHole],c.upperY,.18,{walkable:true});
  polygon('lower_bathing_deck',c.outer,[c.inner],c.lowerY,.16,{walkable:true});
  polygon('submerged_bathing_floor',c.inner,[],c.waterFloorY,.12,{walkable:true,bathingWater:true},'stone');
  // Lower timber enclosure; upper walls with open window bands and a real entrance gap.
  for(let i=0;i<c.outer.length;i++){
   const a=c.outer[i],b=c.outer[(i+1)%c.outer.length];segment('lower_wall_'+i,a,b,.05,2.65);
  }
  for(let i=0;i<upperOuter.length;i++){
   const a=upperOuter[i],b=upperOuter[(i+1)%upperOuter.length];
   const pieces=i===1?[[a,[east,c.entranceZ+1.05]],[[east,c.entranceZ-1.05],b]]:[[a,b]];
   for(const [j,[u,v]] of pieces.entries()){
    segment(`upper_sill_${i}_${j}`,u,v,c.upperY,.95);segment(`upper_header_${i}_${j}`,u,v,c.upperY+1.95,.65);
    const count=Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/2.2);
    for(let k=0;k<=count;k++){const t=k/count;box(`window_post_${i}_${j}_${k}`,u[0]+(v[0]-u[0])*t,c.upperY+.95,u[1]+(v[1]-u[1])*t,.09,1,.09,{solid:true});}
   }
  }
  segment('entrance_lintel',[east,c.entranceZ-1.05],[east,c.entranceZ+1.05],c.upperY+2.25,.35);
  // Preserve recognizable source roof bands and open rafters, raised with the upper storey.
  for(const roof of originals.filter(m=>/roof_band|open_roof_rafter/.test(m.name)))add('raised_'+roof.name,roof.geometry.clone().translate(0,2.7,0),'roof');
  box('changing_wing_roof',east-1.5,5.85,(north+south)/2,3.15,.15,north-south+.1,{},'roof');
  // Lockers line the bank-side changing wing, leaving a clear middle aisle and entrance.
  const lockerZ=north-1.25,lockerX=east-1.1;
  for(let i=0;i<4;i++){
   const x=east-1.0-i*.85;
   box('locker_cabinet_'+i,x,c.upperY,lockerZ,.76,1.8,.55,{solid:true});
   box('locker_door_'+i,x,c.upperY+.06,lockerZ-.295,.66,1.66,.045,{},'plaster');
   box('locker_handle_'+i,x+.22,c.upperY+.85,lockerZ-.34,.035,.15,.05,{},'roof');
   box('locker_slot_'+i,x,c.upperY+1.5,lockerZ-.325,.28,.035,.015,{},'roof');
  }
  box('changing_bench',east-1.2,c.upperY,c.entranceZ-2.2,1.6,.45,.48,{solid:true});
  segment('changing_partition',[east-2.4,north-.15],[east-2.4,north-1.8],c.upperY,1.85,.08);
  const ramp=(name:string,from:number[],to:number[],width:number)=>{
   const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),d=b.clone().sub(a),side=new THREE.Vector3(-d.z,0,d.x).normalize().multiplyScalar(width/2);
   const g=new THREE.BufferGeometry().setFromPoints([a.clone().add(side),a.clone().sub(side),b.clone().add(side),b.clone().sub(side)]);g.setIndex([0,1,2,1,3,2]);g.computeVertexNormals();
   add(name,g,'wood',{walkable:true,collisionOnly:true});
  };
  const stairs=(name:string,from:number[],to:number[],width:number,count:number)=>{
   ramp(name+'_collision',from,to,width);
   const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),d=b.clone().sub(a),horizontal=Math.hypot(d.x,d.z),angle=-Math.atan2(d.z,d.x);
   for(let i=0;i<count;i++){const t=(i+.5)/count,p=a.clone().lerp(b,t),height=from[1]+(to[1]-from[1])*(i/count);
    add(name+'_tread_'+i,new THREE.BoxGeometry(horizontal/count+.025,.12,width).rotateY(angle).translate(p.x,height-.06,p.z),'wood');
   }
  };
  stairs('internal_stair',[stairX,c.upperY,c.stairTopZ],[stairX,c.lowerY,c.stairBottomZ],stairWidth,18);
  box('stair_top_landing',stairX,c.upperY-.12,c.stairTopZ+.3,1.5,.12,.65,{walkable:true});
  box('stair_lower_landing',stairX,c.lowerY-.12,c.stairBottomZ-.25,1.5,.12,.6,{walkable:true});
  // Handrails follow the flight; avoid broad diagonal AABB collision over the stairs.
  for(const x of [stairX-stairWidth/2-.05,stairX+stairWidth/2+.05]){
   const a=new THREE.Vector3(x,c.upperY+1,c.stairTopZ),b=new THREE.Vector3(x,c.lowerY+1,c.stairBottomZ),d=b.clone().sub(a);
   const rail=new THREE.BoxGeometry(.07,d.length(),.07);rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())).translate(...a.add(b).multiplyScalar(.5).toArray());add('stair_handrail_'+x,rail);
  }
  // Pool-side guards on the upper gallery. The bathing stair has an intentional lower opening.
  for(let i=0;i<c.inner.length;i++){
   const a=c.inner[i],b=c.inner[(i+1)%c.inner.length];
   for(const y of [c.upperY+.5,c.upperY+1])segment(`pool_upper_rail_${i}_${y}`,a,b,y,.07,.07);
   const lowPieces=i===6?[[a,[poolWest,c.stairBottomZ-.85]],[[poolWest,c.stairBottomZ+.85],b]]:[[a,b]];
   for(const [j,[u,v]] of lowPieces.entries())segment(`pool_lower_rail_${i}_${j}`,u,v,c.lowerY+.8,.08,.08);
  }
  stairs('water_steps',[poolWest-.3,c.lowerY,c.stairBottomZ],[poolWest+1.7,c.waterFloorY,c.stairBottomZ],1.45,7);
  // Upper-level entrance bridge: real visible surface plus collision, sampled at the bank end.
  const bankY=ground.height(c.shoreX,c.entranceZ)+.02;
  const from=[east-.2,c.upperY,c.entranceZ],to=[c.shoreX,bankY,c.entranceZ];
  const n=48,vertices:number[]=[],indices:number[]=[];
  for(let i=0;i<=n;i++){const t=i/n;for(const z of [c.entranceZ-1,c.entranceZ+1])vertices.push(from[0]+(to[0]-from[0])*t,c.upperY*(1-t)+(ground.height(c.shoreX,z)+.02)*t,z);}
  for(let i=0;i<n;i++){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  const bridge=new THREE.BufferGeometry();bridge.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));bridge.setIndex(indices);bridge.computeVertexNormals();add('upper_entrance_bridge',bridge,'wood',{walkable:true});
  for(const z of [c.entranceZ-1,c.entranceZ+1])for(const offset of [.45,1]){
   const a=new THREE.Vector3(from[0],c.upperY+offset,z),b=new THREE.Vector3(to[0],ground.height(c.shoreX,z)+.02+offset,z),d=b.clone().sub(a);
   const g=new THREE.BoxGeometry(.07,d.length(),.07).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())).translate(...a.add(b).multiplyScalar(.5).toArray());add('bridge_rail_'+z+'_'+offset,g);
  }
  for(const z of [c.entranceZ-1,c.entranceZ+1])for(let i=0;i<=8;i++){const t=i/8,x=from[0]+(to[0]-from[0])*t,y=c.upperY*(1-t)+(ground.height(c.shoreX,z)+.02)*t;box('bridge_post_'+z+'_'+i,x,y,z,.08,1,.08,{solid:true});}
  report.push({id:c.id,replacedSourceIds:ids,upperY:c.upperY,lowerY:c.lowerY,waterFloorY:c.waterFloorY,entrance:from,shore:to,locker:[lockerX,c.upperY,lockerZ-1.2],stairTop:[stairX,c.upperY,c.stairTopZ],stairBottom:[stairX,c.lowerY,c.stairBottomZ],water:[poolWest+2.5,c.waterFloorY,c.stairBottomZ],footprint:c.outer});
 }
 return report;
}
