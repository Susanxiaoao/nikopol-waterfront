import * as THREE from 'three';
import {Ground} from '../player/collision';
import {createMaterial} from './materials';
import layout from '../data/map-layout.json';
import traces from '../data/map-traces.json';
export const mapPoint=(p:number[])=>new THREE.Vector2(layout.transform.rhinoXOffset-p[0]*layout.transform.metresPerPixel, -layout.transform.rhinoYOffset-p[1]*layout.transform.metresPerPixel);
const bounds=(m:THREE.Mesh)=>new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute);
const intersects=(a:THREE.Box3,b:THREE.Box3,pad=0)=>a.max.x+pad>b.min.x&&a.min.x-pad<b.max.x&&a.max.z+pad>b.min.z&&a.min.z-pad<b.max.z;
function geometry(points:number[],indices?:number[]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(indices??Array.from({length:points.length/3},(_,i)=>i));g.computeVertexNormals();return g;}
/** Clip actual terrain triangles to rectangle; retain the exact sampled terrain surface. */
function terrainPatch(terrain:THREE.Mesh,box:THREE.Box3,offset:number,closed=false){
 const p=terrain.geometry.getAttribute('position'),idx=terrain.geometry.index!,vertices:number[]=[];
 const tri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3)=>vertices.push(...a.toArray(),...b.toArray(),...c.toArray());
 for(let i=0;i<idx.count;i+=3){let poly=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,idx.getX(i+j)));
  if(Math.max(...poly.map(v=>v.x))<box.min.x||Math.min(...poly.map(v=>v.x))>box.max.x||Math.max(...poly.map(v=>v.z))<box.min.z||Math.min(...poly.map(v=>v.z))>box.max.z)continue;
  for(const [axis,limit,sign] of [['x',box.min.x,1],['x',box.max.x,-1],['z',box.min.z,1],['z',box.max.z,-1]] as ['x'|'z',number,number][]){
   const result:THREE.Vector3[]=[];
   for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],inside=(a[axis]-limit)*sign>=0,nextInside=(b[axis]-limit)*sign>=0;
    if(inside)result.push(a);if(inside!==nextInside)result.push(a.clone().lerp(b,(limit-a[axis])/(b[axis]-a[axis])));
   }poly=result;
  }
  for(let j=1;j<poly.length-1;j++){
   const base=[poly[0],poly[j],poly[j+1]],top=base.map(v=>v.clone().add(new THREE.Vector3(0,offset,0)));
   tri(top[0],top[1],top[2]);if(closed)tri(base[2],base[1],base[0]);
  }
  if(closed)for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length];
   if(['x','z'].some(axis=>[box.min[axis as 'x'|'z'],box.max[axis as 'x'|'z']].some(edge=>Math.abs(a[axis as 'x'|'z']-edge)<1e-5&&Math.abs(b[axis as 'x'|'z']-edge)<1e-5))){const c=a.clone().add(new THREE.Vector3(0,offset,0)),d=b.clone().add(new THREE.Vector3(0,offset,0));tri(a,b,c);tri(b,d,c);}
  }
 }return geometry(vertices);
}
export function applySiteDerivatives(source:THREE.Mesh[]){
 const terrain=source.find(m=>m.name==='Terrain_v09_single_C2_surface')!,ground=new Ground([terrain]);
 const report={rampThicknessM:.005,foundations:[] as string[],mapHouses:0,traceAccepted:[] as string[],traceSkipped:[] as {id:string;reason:string}[],sourceFootprints:[] as number[][][],roads:0,connectorWidthM:0,connector:[] as number[][]};
 const add=(name:string,g:THREE.BufferGeometry,kind:string,extra:Record<string,unknown>={})=>{
  const m=new THREE.Mesh(g,createMaterial(kind));m.name=name;m.userData={id:'derived:'+name,name,layer:'Interpretive site additions',layerIndex:100,derived:true,...extra};source.push(m);return m;
 };
 const ramp=source.find(m=>m.name==='Khersonska_street_grade_ribbon')!;
 ramp.geometry=terrainPatch(terrain,bounds(ramp),.005,true);ramp.userData={...ramp.userData,derived:true,thicknessM:.005,method:'Source footprint; terrain triangles clipped and extruded vertically by 5 mm'};
 // The station is intentionally raised on posts: never fill its open undercroft.
 const houseBases=source.filter(m=>/^(Town_block_|Crest_house_.*_body|White_house_body|South_landing_house_body|Hospital_main_volume)/.test(m.name));
 for(const m of houseBases){const b=bounds(m),top=b.min.y;const points:number[]=[];let gap=false;
  const corners=[[b.min.x,b.min.z],[b.max.x,b.min.z],[b.max.x,b.max.z],[b.min.x,b.max.z]];
  for(let side=0;side<4;side++){const a=corners[side],c=corners[(side+1)%4],count=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/.5);
   for(let i=0;i<count;i++){const x=a[0]+(c[0]-a[0])*i/count,z=a[1]+(c[1]-a[1])*i/count,xx=a[0]+(c[0]-a[0])*(i+1)/count,zz=a[1]+(c[1]-a[1])*(i+1)/count;
    const h=ground.height(x,z),hh=ground.height(xx,zz);if(!Number.isFinite(h)||!Number.isFinite(hh)||Math.min(h,hh)>=top)continue;
    gap=true;points.push(x,Math.min(top,h-.05),z,xx,Math.min(top,hh-.05),zz,x,top,z,xx,Math.min(top,hh-.05),zz,xx,top,zz,x,top,z);
   }
  }
  if(gap){points.push(b.min.x,top,b.min.z,b.max.x,top,b.min.z,b.min.x,top,b.max.z,b.max.x,top,b.min.z,b.max.x,top,b.max.z,b.min.x,top,b.max.z);add('Stone_foundation_'+m.name,geometry(points),'stone',{solid:true,sourceId:m.userData.id});report.foundations.push(m.name);}
 }
 // Interpretive bank connection through the existing open land-side veranda edge.
 const deck=source.find(m=>m.name==='Station_deck_WRAPAROUND_v02')!;deck.userData.walkable=true;
 // Span the full existing opening between the north railing and land-end railing.
 const x0=bounds(deck).max.x-.3,x1=18,z0=-27.8,z1=-19.035,y0=bounds(deck).max.y;
 const points:number[]=[],indices:number[]=[];const n=24,m=Math.ceil((z1-z0)/.4);
 for(let i=0;i<=n;i++){const t=i/n,x=x0+(x1-x0)*t;
  for(let j=0;j<=m;j++){const z=z0+(z1-z0)*j/m,y=y0*(1-t)+(ground.height(x1,z)+.02)*t;points.push(x,y,z);}
 }
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;indices.push(a,a+1,b,a+1,b+1,b);}
 report.connectorWidthM=z1-z0;
 // Give the new connector a visible 12 cm edge; the original station stays untouched.
 const edge:number[]=[];
 for(const z of [z0,z1]){const h=ground.height(x1,z)+.02;edge.push(x0,y0,z,x1,h,z,x0,y0-.12,z,x1,h,z,x1,h-.12,z,x0,y0-.12,z);}
 add('Station_connector_edge_planks',geometry(edge),'wood');
 add('Station_bank_connector_deck',geometry(points,indices),'wood',{walkable:true});report.connector=[[x0,y0,(z0+z1)/2],[x1,ground.height(x1,(z0+z1)/2)+.02,(z0+z1)/2]];
 // Ground draping and footprint conflicts always use the accepted model, never map elevations.
 const fixed=source.filter(m=>[4,5,6,9,10,11,12,15,19,21,24,26,29,34].includes(m.userData.layerIndex)||m.userData.derived).map(bounds);
 const houses:THREE.Box3[]=[];
 // Use traced polygons (including concavities/courtyards), never their bounding boxes as buildings.
 const toPixels=(b:THREE.Box3)=>[[b.min.x,b.min.z],[b.max.x,b.min.z],[b.max.x,b.max.z],[b.min.x,b.max.z]].map(([x,z])=>[(layout.transform.rhinoXOffset-x)/.8,(-z-layout.transform.rhinoYOffset)/.8]);
 report.sourceFootprints=fixed.map(toPixels);
 for(const trace of traces.buildings){
  const ring=trace.outline.map(mapPoint),holes=trace.holes.map(h=>h.map(mapPoint));
  const box=new THREE.Box3().setFromPoints(ring.map(p=>new THREE.Vector3(p.x,0,p.y)));
  // Conservative exclusion preserves every existing physical assembly; skipped IDs stay reviewable.
  if(fixed.some(b=>intersects(box,b,1))){report.traceSkipped.push({id:trace.id,reason:'Existing model takes precedence'});continue;}
  const heights=ring.map(p=>ground.height(p.x,p.y));
  if(heights.some(h=>!Number.isFinite(h)||h<1)){report.traceSkipped.push({id:trace.id,reason:'Outside supported source terrain / shoreline'});continue;}
  const base=Math.max(...heights),bottom=Math.min(...heights)-.05;
  const shape=new THREE.Shape(ring.map(p=>new THREE.Vector2(p.x,-p.y)));
  shape.holes=holes.map(h=>new THREE.Path(h.map(p=>new THREE.Vector2(p.x,-p.y))));
  const extrude=(depth:number,y:number)=>new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1,curveSegments:1}).rotateX(-Math.PI/2).translate(0,y,0);
  const meta={solid:true,traceId:trace.id,mapOutline:trace.outline,mapHoles:trace.holes};
  // ExtrudeGeometry is non-indexed; all runtime collision/merge consumers expect indices.
  const indexed=(g:THREE.BufferGeometry)=>{g.deleteAttribute('uv');g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i));return g;};
  add('Map_house_'+trace.id,indexed(extrude(4,base)),'plaster',meta);
  if(base>bottom+.1)add('Map_stone_foundation_'+trace.id,indexed(extrude(base-bottom,bottom)),'stone',meta);
  add('Map_roof_'+trace.id,indexed(extrude(.2,base+4)),'roof',{traceId:trace.id});
  houses.push(box);report.mapHouses++;report.traceAccepted.push(trace.id);
 }
 for(const [i,line] of layout.roads.entries()){
  const verts:number[]=[];for(let j=0;j<line.length-1;j++){const a=mapPoint(line[j]),b=mapPoint(line[j+1]),d=b.clone().sub(a),count=Math.ceil(d.length()/1),side=new THREE.Vector2(-d.y,d.x).normalize().multiplyScalar(2.5);
   for(let k=0;k<count;k++){const start=a.clone().addScaledVector(d,k/count),end=a.clone().addScaledVector(d,(k+1)/count),pts=[start.clone().add(side),start.clone().sub(side),end.clone().add(side),end.clone().sub(side)];
    const bb=new THREE.Box3().setFromPoints(pts.map(p=>new THREE.Vector3(p.x,0,p.y)));
    if([...fixed,...houses].some(b=>intersects(bb,b,.3)))continue;
    const ys=pts.map(p=>ground.height(p.x,p.y));if(ys.some(y=>!Number.isFinite(y)||y<.3))continue;
    for(const n of [0,1,2,1,3,2])verts.push(pts[n].x,ys[n]+.035,pts[n].y);
   }
  }if(verts.length){add('Map_road_stone_'+i,geometry(verts),'stone',{road:true});report.roads++;}
 }
 return report;
}
