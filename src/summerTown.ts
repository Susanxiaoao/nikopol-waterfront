import * as T from 'three';
import {summerMorning, type Paint} from './scene/summerLook';
import {pools} from './summerAccess';
import type {Ground} from './player/collision';

// Detail inferred from the rooflines in 268875 and 328409, and the
// whitewashed houses in 331039. Only dress existing footprints. In particular
// the station, hospital, cathedral and adjoining house retain their own joinery.
const paint = summerMorning.paint;
const colours = Object.fromEntries(Object.entries(paint).map(([k,value])=>[k,new T.Color(value)]));
const stoneTints = [.18,.28,.36,.48].map(t=>colours.stone.clone().lerp(colours.rock,t));
const v = (x:number, z:number) => new T.Vector2(x,z);
type Point = T.Vector2;
type Ring = Point[];
const mix = (a:Point,b:Point,t:number) => a.clone().lerp(b,t);
const midpoint = (a:Point,b:Point) => mix(a,b,.5);
const clamp = T.MathUtils.clamp;
const roofs:Paint[] = ['zinc','hearth','iron','zinc','clay','tar','blue'];

// Recover top outlines from the horizontal triangles of v11's map massing.
// Rhino splits vertices at the seams, and some buildings have curved fronts.
// Cancel the internal diagonals, then follow each closed boundary. Floor
// triangles have the same winding as the roofs, so use the wall spans.
function outlines(g:T.BufferGeometry, draw:(ring:Ring,base:number,eaves:number)=>void) {
 const p=g.attributes.position, idx=g.index!;
 const points=new Map<string,number>(), bottom=new Map<number,number>();
 const edges=new Map<number,Set<number>>();
 const id=(i:number)=>{
  const k=[p.getX(i),p.getY(i),p.getZ(i)].join(',');
  if(!points.has(k))points.set(k,i);
  return points.get(k)!;
 };
 for(let i=0;i<idx.count;i+=3){
  const t=[id(idx.getX(i)),id(idx.getX(i+1)),id(idx.getX(i+2))];
  const y=Math.min(...t.map(j=>p.getY(j)));
  if(t.some(j=>p.getY(j)>y)){
   for(const j of t)if(p.getY(j)>y)bottom.set(j, Math.min(y,bottom.get(j)??Infinity));
   continue;
  }
  t.forEach((a,j)=>{
   const b=t[(j+1)%3];
   if(a===b||edges.get(b)?.delete(a))return;
   if(!edges.has(a))edges.set(a,new Set());
   edges.get(a)!.add(b);
  });
 }
 const next=new Map<number,number>();
 for(const [a,bs] of edges)if(bs.size===1)next.set(a,[...bs][0]);
 for(const start of next.keys()){
  const ring:Ring=[];
  let a=start,base=Infinity;
  while(next.has(a)){
   ring.push(v(p.getX(a),p.getZ(a)));
   base=Math.min(base,bottom.get(a)??Infinity);
   const b=next.get(a)!;
   next.delete(a);a=b;
  }
  if(a!==start||!Number.isFinite(base)||ring.length<3)continue;
  // Collect the short chord segments along a facade into one opening run.
  for(let i=ring.length-1;i>=0&&ring.length>3;i--){
   const b=ring[i],a=ring[(i+ring.length-1)%ring.length],c=ring[(i+1)%ring.length];
   if(Math.abs(c.clone().sub(a).cross(b.clone().sub(a)))<.008*c.distanceTo(a))ring.splice(i,1);
  }
  if(T.ShapeUtils.isClockWise(ring))ring.reverse();
  draw(ring,base,p.getY(start));
 }
}

// Batch the extra geometry by neighbourhood, including the vertex paint.
// This avoids one draw call per roof, window or house.
class District {
 positions:number[]=[];
 colours:number[]=[];
 indices:number[]=[];
 face(k:Paint|T.Color,a:Point,ya:number,b:Point,yb:number,c:Point,yc:number,d?:Point,yd?:number){
  const i=this.positions.length/3,colour=typeof k==='string'?colours[k]:k;
  this.positions.push(a.x,ya,a.y,b.x,yb,b.y,c.x,yc,c.y);
  this.indices.push(i,i+1,i+2);
  if(d){this.positions.push(d.x,yd!,d.y);this.indices.push(i,i+2,i+3);}
  for(let j=0;j<(d?4:3);j++)this.colours.push(colour.r,colour.g,colour.b);
 }
 wall(k:Paint|T.Color,a:Point,b:Point,low:number,high:number){
  this.face(k,a,low,a,high,b,high,b,low);
 }
 chimney(center:Point,y:number,near:boolean){
  const box=(k:Paint,r:number,lo:number,hi:number)=>{
   const q=[v(-r,-r),v(r,-r),v(r,r),v(-r,r)].map(a=>a.add(center));
   q.forEach((a,i)=>this.wall(k,a,q[(i+1)%4],lo,hi));
   this.face(k,q[3],hi,q[2],hi,q[1],hi,q[0],hi);
  };
  box('rock',.26,y-1.1,y+.92);
  if(near)box('tar',.335,y+.9,y+1.07);
 }
}

function frontage(batch:District,a:Point,b:Point,floor:number,top:number,near:boolean){
 const width=b.distanceTo(a),along=b.clone().sub(a).normalize();
 const normal=v(along.y,-along.x);
 const strip=(colour:Paint,x:number,w:number,y:number,h:number,depth:number,relief=false)=>{
  const start=a.clone().addScaledVector(along,x-w/2).addScaledVector(normal,depth);
  const end=start.clone().addScaledVector(along,w);
  batch.wall(colour,start,end,y,y+h);
  if(relief){
   const l=start.clone().addScaledVector(normal,-depth),r=end.clone().addScaledVector(normal,-depth);
   batch.face(colour,start,y+h,l,y+h,r,y+h,end,y+h);
   batch.face(colour,start,y,end,y,r,y,l,y);
   batch.wall(colour,l,start,y,y+h);
   batch.wall(colour,end,r,y,y+h);
  }
 };
 const rows=clamp(Math.round((top-floor)/3.65),1,3);
 const bays=Math.max(1,Math.floor(width/2.25));
 if(width<1.9||top-floor<2)return;
 for(let j=0;j<rows;j++){
  const y=top-2.45-j*3.28;
  if(y<floor-.15)break;
  for(let i=0;i<bays;i++){
   const x=(i+.5)*width/bays;
   const door=j===rows-1&&bays>2&&i===1&&normal.x<-.6;
   const bottom=door?Math.min(y-.5,floor+.12):y;
   if(near)strip('ivory',x,1.28,bottom-.09,y+1.65-bottom,.04,true);
   strip(door?'oak':'dark',x,1.02,bottom,y+1.47-bottom,.085);
   if(!near)continue;
   strip(door?'hearth':'glass',x,.9,bottom+.02,y+1.36-bottom,.10);
   if(!door){
    strip('paleSage',x,.055,bottom,1.39,.124);
    strip('paleSage',x,.95,bottom+1.02,.058,.125);
    strip('stone',x,1.4,bottom-.1,.1,.17,true);
   }
   strip('ivory',x,1.45,y+1.56,.114,.15,true);
  }
 }
}

function roof(batch:District,ring:Ring,y:number,seed:number,near:boolean){
 // Place the ridge along the longer axis of a rectangular house. Irregular
 // plots keep the existing parapet if a hip would bridge a reentrant corner.
 const centre=ring.reduce((p,q)=>p.add(q),v(0,0)).divideScalar(ring.length);
 const n=ring.length;
 const colour=roofs[seed%roofs.length];
 const sides=ring.map((a,i)=>a.distanceTo(ring[(i+1)%n]));
 const radial=ring.every((a,i)=>ring[(i+1)%n].clone().sub(a).cross(centre.clone().sub(a))>0);
 const rim=ring.map(a=>a.clone().addScaledVector(a.clone().sub(centre).normalize(),.43));
 const rise=clamp(Math.sqrt(Math.abs(T.ShapeUtils.area(ring)))*.225,1.18,3.4);
 const axis=sides[0]>sides[1]?1:0;
 const end=(i:number)=>midpoint(rim[i],rim[(i+1)%n]);
 const gable=seed%4===0&&n===4;
 const left=n===4?mix(end(axis),centre,gable?0:.55):centre;
 const right=n===4?mix(end(axis+2),centre,gable?0:.55):centre;
 const peak=y+rise;
 rim.forEach((a,i)=>{
  const j=(i+1)%n,b=rim[j];
  batch.wall('tar',a,b,y-.1,y+.09);
  batch.face('hearth',a,y-.1,b,y-.1,ring[j],y-.1,ring[i],y-.1);
  if(!radial)return;
  if(n!==4||i%2===axis){
   batch.face(gable?'plaster':colour,b,y+.09,a,y+.09,i===axis?left:right,peak);
  }else{
   const l=i===axis+1?left:right,r=l===left?right:left;
   batch.face(colour,b,y+.09,a,y+.09,l,peak,r,peak);
   if(near){
    // Standing seams on the longer sides of the roof.
    const count=Math.ceil(l.distanceTo(r)/.79);
    for(let k=1;k<count;k++){
     const t=k/count,step=b.clone().sub(a).normalize().multiplyScalar(.032);
     const p=mix(a,b,t),q=mix(l,r,t);
     batch.face('iron',p,y+.115,p.clone().add(step),y+.115,q.clone().add(step),peak+.025,q,peak+.025);
    }
   }
  }
 });
 if(radial&&(near||seed%3===0))batch.chimney(mix(left,right,.33),peak,near);
}

// The old crest fence crosses the later promenade. Transfer the
// original rails and posts to the inland verge of the actual paving.
function groundCrest(scene:T.Scene,ground:Pick<Ground,'height'>){
 const find=(id:number)=>(scene.children.find(o=>o.userData.summerLayer===id) as T.Mesh|undefined)?.geometry;
 const g=find(215),path=find(186)?.attributes.position;
 if(g&&g.attributes.position.count===8470&&path?.count===4020){
  const p=g.attributes.position;
  const posts:T.Vector3[]=[];
  // Each of the final 70 solids is a six-face post. Save the original
  // centreline so the rails and posts receive the very same displacement.
  for(let i=5950;i<p.count;i+=36){
   const box=new T.Box3();
   for(let j=i;j<i+36;j++)box.expandByPoint(new T.Vector3().fromBufferAttribute(p,j));
   const foot=box.getCenter(new T.Vector3());foot.y=box.min.y;
   posts.push(foot);
  }
  const offsets=posts.map(p=>{
   let i=1;
   while(i+4<path.count&&path.getZ(i+4)<p.z)i+=4;
   const t=(p.z-path.getZ(i))/(path.getZ(i+4)-path.getZ(i));
   const x=Math.min(p.x,T.MathUtils.lerp(path.getX(i),path.getX(i+4),t)-.68);
   const h=ground.height(x,p.z);
   return v(x-p.x,(Number.isFinite(h)?h:p.y)-.11-p.y);
  });
  for(let j=0;j<p.count;j++){
   const station=clamp((p.getZ(j)-posts[0].z)/(posts[1].z-posts[0].z),0,posts.length-1);
   const i=Math.min(Math.floor(station),posts.length-2);
   const d=mix(offsets[i],offsets[i+1],station-i);
   p.setXYZ(j,p.getX(j)+d.x,p.getY(j)+d.y,p.getZ(j));
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
 }
 for(const o of scene.children){
  if(!(o instanceof T.InstancedMesh)||o.userData.summerLayer!==198)continue;
  const m=new T.Matrix4();
  o.geometry.computeBoundingBox();
  const root=o.geometry.boundingBox!.min.y;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);
   const x=m.elements[12],z=m.elements[14];
   if(x< -765||x> -510||z< -685||z> -70)continue;
   const y=ground.height(x,z);
   if(!Number.isFinite(y))continue;
   m.elements[13]=y-root*m.elements[5]-.28;
   o.setMatrixAt(i,m);
  }
 }
}

// In 268875, low scrub clings to the face of the bluff below the houses.
// Scatter clumps in patches along the inland edge, leaving a clear margin
// even at the bend. No planting enters the walker's collision meshes.
function bluffScrub(path:T.BufferGeometry,ground:Pick<Ground,'height'>,batch:District){
 const edge=path.attributes.position;
 if(edge.count!==4020)return;
 let seed=268875;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const shape=new T.IcosahedronGeometry(1);
 const src=shape.attributes.position;
 const tones:Paint[]=['willow','olive','leaf','scrub','olive'];
 function clump(x:number,z:number,r:number,stone=false){
  const y=stone?summerMorning.air.shore-.075:ground.height(x,z);
  if(!Number.isFinite(y))return;
  const col=stone?(random()<.5?'rock':'stone'):tones[Math.floor(random()*tones.length)];
  const angle=random()*Math.PI,s=Math.sin(angle),c=Math.cos(angle),h=r*(stone?.44:.58+random()*.45);
  const point=(i:number)=>{
   const u=r*src.getX(i),w=.86*r*src.getZ(i);
   return v(x+u*c-w*s,z+w*c+u*s);
  };
  const height=(i:number)=>y+h*(src.getY(i)+.12);
  for(let i=0;i<src.count;i+=3)batch.face(col,point(i),height(i),point(i+1),height(i+1),point(i+2),height(i+2));
 }
 for(let i=1;i<edge.count;i+=4){
  const z=edge.getZ(i);
  if(z< -307||z> -212||random()>.22)continue;
  const offset=1.75+random()*4.1;
  const size=.35+.47*random();
  for(let j=0;j<6;j++){
   const dz=(random()-.5)*2.8;
   clump(edge.getX(i)-Math.max(1.65,offset+random()-.5),z+dz,size*(.41+.7*random()));
  }
 }
 for(let i=0;i<33;i++)clump(-645.1+1.15*random(),-230.5-13*random(),.37+.68*random());
 // A few low outcrops in the shallows at the lower right of the print.
 for(const [x,z,r] of [[-622,-296,.47],[-620,-298,.58],[-617,-301,.32],[-613,-299,1.56],[-611,-297,.62]]){
  clump(x,z,r,true);
  for(let i=0;i<5;i++)clump(x+(random()-.5)*4,z+(random()-.5)*3,.19+.31*random(),true);
 }
 shape.dispose();
}

// Low relief beyond the north crop of v11. The distant curve and roof
// clustering are readings of 268875 and 328409, not surveyed parcels.
// Keep the far bank outside the walk mesh and the open channel to the islands.
function distantTown(batch:District){
 const smooth=T.MathUtils.smoothstep;
 const front=(x:number)=>-993-162*smooth(x,-696,-402);
 const level=(x:number,z:number)=>{
  const t=smooth(x,-956,-392),d=front(x)-z;
  const crest=29-20*t+2.2*Math.sin(x*.043)+1.2*Math.cos(x*.097-z*.052);
  const taper=smooth(x,-1180,-1050)*(1-smooth(x,-478,-392));
  return -.52+crest*taper*smooth(d,0,142-74*t)*smooth(z,-1256,-1196);
 };
 const point=(x:number,t:number)=>v(x,T.MathUtils.lerp(front(x),-1256,t/16));
 const y=(a:Point)=>level(a.x,a.y);
 for(let x=-1180;x< -392;x+=8){
  for(let j=0;j<16;j++){
   const a=point(x,j),b=point(x+8,j),c=point(x+8,j+1),d=point(x,j+1);
   batch.face(j<2?'silt':'scrub',a,y(a),b,y(b),c,y(c),d,y(d));
  }
 }
 // A single batched silhouette. Vary plot spacing and leave breaks at gullies.
 let seed=328409;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const crown=new T.IcosahedronGeometry(1);
 const src=crown.attributes.position;
 for(let row=0;row<11;row++){
  for(let x=-1090+random()*11;x< -421;x+=10+random()*10){
   const z=front(x)-18-row*14-random()*6;
   if(z< -1194||level(x,z)<1)continue;
   const density=.35+.17*Math.sin(x*.117)+.17*Math.sin(z*.15);
   if(random()<density){
    if(random()>.64)continue;
    const r=1.75+random()*2.16;
    const col=random()>.55?'willow':'leaf',floor=level(x,z);
    const pt=(i:number)=>v(x+r*src.getX(i),z+r*src.getZ(i));
    const h=(i:number)=>floor+r*(.76+1.23*src.getY(i));
    for(let i=0;i<src.count;i+=3)batch.face(col,pt(i),h(i),pt(i+1),h(i+1),pt(i+2),h(i+2));
    continue;
   }
   const w=2.9+random()*1.9,d=2.6+random()*1.6;
   const ring=[v(x-w,z-d),v(x+w,z-d),v(x+w,z+d),v(x-w,z+d)];
   const top=Math.max(...ring.map(y))+2.55+random()*.84;
   const wall=random()<.65?'plaster':'stone';
   ring.forEach((a,i)=>batch.wall(wall,a,ring[(i+1)%4],top-10,top));
   frontage(batch,ring[2],ring[3],top-2.6,top,false);
   frontage(batch,ring[3],ring[0],top-2.6,top,false);
   roof(batch,ring,top,Math.floor(100*random()),false);
  }
 }
 crown.dispose();
}

// The chimney in 268875 projects above the near ridge. Continue the
// tapered barrel on its existing factory centreline, with a corbelled cap.
function factoryCrown(batch:District){
 const rim=(i:number,r:number)=>v(-699.96+r*Math.cos(i*Math.PI/8),-499.74+r*Math.sin(i*Math.PI/8));
 const profile=[ [23.9,.58],[37.9,.47],[38,.58],[38.24,.58],[38.25,.51],
  [38.96,.51],[39.13,.66],[39.31,.66],[39.31,.35],[38.5,.35] ];
 for(let j=1;j<profile.length;j++){
  const [h,r]=profile[j-1],[k,s]=profile[j];
  for(let i=0;i<16;i++)batch.face(j>6?'tar':'hearth',rim(i,r),h,rim(i,s),k,rim(i+1,s),k,rim(i+1,r),h);
 }
}

// The white end bay in 328409. Follow the measured eave, hip and ridge
// of the last floating bath. Keep the west entrance and water opening clear.
function bathTrim(batch:District){
 const {x,z,angle,level}=pools[pools.length-1];
 const c=Math.cos(angle),s=Math.sin(angle);
 const at=(u:number,w:number)=>v(x+u*c-w*s,z+u*s+w*c);
 const strip=(paint:Paint,u:number,width:number,low:number,high:number)=>{
  const a=at(u-width/2,5.98),b=at(u+width/2,5.98);
  batch.wall(paint,a,b,low,high);
  batch.wall(paint,at(u-width/2,5.89),a,low,high);
  batch.wall(paint,b,at(u+width/2,5.89),low,high);
 };
 for(let i=-6;i<=6;i++)strip('plaster',i*.66,.056,level+.19,2.86);
 for(const side of [-1,1]){
  strip('zinc',side*4.38,.13,level,2.94);
  const a=at(side*5,6.68),b=at(0,1.74);
  batch.face('paleSage',a,3.08,at(side*4.84,6.68),3.08,at(0,1.9),4.067,b,4.067);
 }
 batch.wall('iron',at(0,1.74),at(0,-4.17),3.98,4.12);
 strip('oak',0,8.82,level+.02,level+.19);
 strip('zinc',0,8.82,2.86,2.98);
}

export function addSummerTown(scene:T.Scene,ground:Pick<Ground,'height'>){
 groundCrest(scene,ground);
 const districts=new Map<string,District>();
 const district=(p:Point)=>{
  const key=Math.floor(p.x/220)+','+Math.floor(p.y/220);
  if(!districts.has(key))districts.set(key,new District());
  return districts.get(key)!;
 };
 const layer=(i:number)=>scene.children.find(m=>m.userData.summerLayer===i) as T.Mesh|undefined;
 if(layer(166))bathTrim(district(v(-696,-725)));
 if(layer(175))factoryCrown(district(v(-700,-500)));
 if(layer(197))distantTown(district(v(-795,-1090)));
 const pavement=layer(186);
 if(pavement)bluffScrub(pavement.geometry,ground,district(v(-638,-241)));
 const heights=(ring:Ring)=>ring.map(p=>ground.height(p.x,p.y)).filter(Number.isFinite);
 function foundation(batch:District,ring:Ring,y:number){
  const toe=Math.min(y,...heights(ring))-.8;
  ring.forEach((a,i)=>{
   const b=ring[(i+1)%ring.length];
   batch.wall('stone',a,b,toe,y);
   if(y-toe<1.65||a.x< -745)return;
   // Staggered rubble courses only on the exposed downhill plinths.
   const length=a.distanceTo(b),along=b.clone().sub(a).normalize();
   const normal=v(along.y,-along.x);
   for(let row=0;y-row*.36>toe+.45;row++){
    const top=y-.02-row*.36;
    for(let k=0;k*.83-row%2*.415<length;k++){
     const start=Math.max(0,k*.83-row%2*.415),end=Math.min(length,k*.83-row%2*.415+.8);
     if(end-start<.05)continue;
     const offset=a.clone().addScaledVector(normal,.025+((k+row)%3)*.009);
     batch.wall(stoneTints[(k*k+row*3+k*row)%4],offset.clone().addScaledVector(along,start),
      offset.clone().addScaledVector(along,end),top-.335,top);
    }
   }
  });
 }
 const mass=layer(197);
 if(mass)outlines(mass.geometry,(ring,base,top)=>{
  const batch=district(ring[0]);
  const seed=Math.abs(Math.round(13*ring[0].x+37*ring[0].y));
  const near=ring[0].x>-800;
  const grade=heights(ring);
  const floor=Math.max(base,Math.min(top-2.7,...grade));
  const centre=ring.reduce((p,q)=>p.add(q),v(0,0)).divideScalar(ring.length);
  const rim=ring.map(p=>p.clone().addScaledVector(p.clone().sub(centre).normalize(),.075));
  foundation(batch,rim,base+.35);
  ring.forEach((a,i)=>frontage(batch,a,ring[(i+1)%ring.length],floor,top,near));
  roof(batch,ring,top,seed,near);
 });

 // Restore component finishes where the export grouped the glass, cladding,
 // flashing and flues in one plaster layer. Check each v11 layout first.
 function detail(id:number,count:number){
  const mesh=layer(id),g=mesh?.geometry;
  if(!mesh||!g||g.attributes.position.count!==count)return;
  if(id===212&&!g.attributes.color&&mesh.material instanceof T.MeshStandardMaterial){
   // The landing house previously shared a plain wall material with the
   // hospital. Keep its roof finish local to this geometry.
   const m=mesh.material.clone();
   m.onBeforeCompile=mesh.material.onBeforeCompile;
   m.customProgramCacheKey=mesh.material.customProgramCacheKey;
   m.color.set('#ffffff');m.vertexColors=true;mesh.material=m;
   g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(count*3),3));
  }
  if(!g.attributes.color)return;
  const p=g.attributes.position;
  const tint=(first:number,length:number,k:Paint)=>{
   const c=colours[k];
   for(let i=first;i<first+length;i++)g.attributes.color.setXYZ(i,c.r,c.g,c.b);
  };
  const bounds=(i:number,n:number)=>{
   const b=new T.Box3();
   for(let j=i;j<i+n;j++)b.expandByPoint(new T.Vector3().fromBufferAttribute(p,j));
   return b;
  };
  const footprint=(b:T.Box3)=>{
   const {min:a,max:c}=b;
   return [v(a.x,a.z),v(c.x,a.z),v(c.x,c.z),v(a.x,c.z)];
  };
  if(id===168){
   // The three Nikitin Rog cottages have the same 254-vertex part schedule.
   for(const i of [0,254,508]){
    const b=bounds(i,8),ring=footprint(b),batch=district(ring[0]);
    foundation(batch,footprint(b.clone().expandByScalar(.018)),b.max.y-.04);
    frontage(batch,ring[3],ring[0],b.max.y,b.max.y+3.11,true);
    tint(i,8,'stone');tint(i+8,8,'ivory');tint(i+16,6,i?'hearth':'iron');
    for(let w=i+22;w<i+214;w+=48){
     tint(w,8,'dark');tint(w+8,40,'ivory');
    }
    tint(i+214,8,'rock');tint(i+222,8,'tar');tint(i+230,8,'oak');tint(i+238,16,'hearth');
   }
  }
  if(id===175){
   for(const i of [0,294,588]){
    tint(i,272,'hearth');tint(i+272,8,'ivory');tint(i+288,6,'iron');
   }
  }
  // Both bluff houses and the southern landing house have open gable ends.
  if(id===214||id===212){
   for(const [first,cover] of id===212?[[12,0]]:[[312,156],[348,144]]){
    const b=bounds(first,36),ring=footprint(b),batch=district(ring[0]);
    const y=b.max.y,peak=bounds(cover,12).max.y;
    foundation(batch,ring,b.min.y);
    tint(first,36,id===212?'ivory':'plaster');
    tint(cover,12,id===212?'zinc':'hearth');
    for(const k of [0,2]){
     const a=ring[k],c=ring[k+1];
     batch.face('plaster',a,y,midpoint(a,c),peak,c,y);
    }
    ring.forEach((a,j)=>{
     if(id===212||j!==1)frontage(batch,a,ring[(j+1)%4],Math.min(y-3,Math.max(b.min.y,...heights(ring))),y,true);
    });
    if(id===212)batch.chimney(mix(midpoint(ring[0],ring[1]),midpoint(ring[2],ring[3]),.28),peak,true);
   }
   if(id===214){tint(0,108,'dark');tint(204,108,'dark');tint(108,36,'rock');tint(168,36,'rock');}
  }
 }
 detail(168,1772);detail(175,6270);detail(214,384);detail(212,48);
 const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.89,flatShading:true});
 for(const [key,d] of districts){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(d.colours,3));
  g.setIndex(d.indices);
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);
  mesh.name='Town · interpreted details · '+key;
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);
 }
}
