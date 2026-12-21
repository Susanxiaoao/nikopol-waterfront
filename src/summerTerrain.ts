import * as T from 'three';

const {lerp, smoothstep, clamp} = T.MathUtils;

// The v11 mainland and the street ribbons were trimmed separately from a
// 10 m grid. Sample one cubic B-spline surface for both to avoid triangular
// notches where the two triangulations happen to use opposite diagonals.
function surveySurface(ground:T.BufferGeometry) {
  const p=ground.attributes.position;
  const grid=new Map<number,number>();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/10, z=p.getZ(i)/10;
    if(Number.isInteger(x)&&Number.isInteger(z)) grid.set(x+1024*z,p.getY(i));
  }
  const cubic=(a:number,b:number,c:number,d:number,t:number)=>
    (a*(1-t)**3 + b*(4-6*t*t+3*t**3) + c*(1+3*t+3*t*t-3*t**3) + d*t**3)/6;
  return (x:number,z:number)=>{
    const ix=Math.floor(x/10),iz=Math.floor(z/10);
    const row=(j:number)=>{
      const k=ix+1024*j;
      // Continue through the trim at the elevation of the submerged bed.
      return cubic(grid.get(k-1)??-.32,grid.get(k)??-.32,grid.get(k+1)??-.32,grid.get(k+2)??-.32,x/10-ix);
    };
    return cubic(row(iz-1),row(iz),row(iz+1),row(iz+2),z/10-iz);
  };
}

// Station the earthwork on the actual outer edge of the promenade. Each
// four-point section is ordered river top, town top, town base, river base.
function promenade(path:T.BufferGeometry) {
  const p=path.attributes.position;
  const edge:T.Vector3[]=[];
  for(let i=0;i<p.count;i+=4)edge.push(new T.Vector3().fromBufferAttribute(p,i));
  const last=edge.length-1;
  return (x:number,z:number)=>{
    let lo=0,hi=last;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(edge[mid].z<z)lo=mid;else hi=mid;
    }
    // Project to the nearest stretch, including the tight bend at the stair.
    let distance=Infinity, level=0, across=0;
    for(let i=Math.max(0,lo-40);i<Math.min(last,hi+40);i++){
      const a=edge[i],b=edge[i+1],dx=b.x-a.x,dz=b.z-a.z;
      const length2=dx*dx+dz*dz;
      if(length2<.001)continue;
      const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/length2,0,1);
      const r=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
      if(r>=distance)continue;
      distance=r;
      level=lerp(a.y,b.y,t);
      across=((x-a.x)*dz-(z-a.z)*dx)/Math.sqrt(length2);
    }
    return {level,across,distance:Math.sqrt(distance)};
  };
}

// Cross sections of the foot of the bluff (Z, X). Between the two ryazhs
// the 10 m triangles at low water otherwise expose entire rectangular cells.
// The oblique ryazh and the straight stair keep their own surveyed landings.
const toe=[
  [-670,-703],[-650,-700.15],[-595,-689.9],[-560,-675.3],[-510,-664],
  [-450,-655.4],[-395,-650.5],[-350,-642.5],[-320,-635.5],[-290,-624],
  [-250,-613],[-225,-606],[-213,-600],[-206,-592.7],[-195,-590],
  [-170,-577],[-140,-558],[-110,-545],[-80,-535]
];
function shoreline(z:number){
  let i=1;
  while(i<toe.length-1&&toe[i][0]<z)i++;
  const [a,x]=toe[i-1],[b,y]=toe[i];
  return lerp(x,y,clamp((z-a)/(b-a),0,1));
}

// At the end of the baths the beach trim is over a metre above water.
// Continue its open edges at a 1:2.8 grade, reusing corner vertices. The
// adjoining sand sheet already overlaps the thin Rhino transition strip.
function beachEdge(points:number[], triangles:number[]){
  const boundary=new Map<number,number>(), stride=points.length/3;
  const exposed=(i:number)=>points[3*i]>-705 && points[3*i+1]<1.1 &&
    points[3*i+2]>-685 && points[3*i+2]<-550;
  for(let i=0;i<triangles.length;i+=3)for(let j=0;j<3;j++){
    const a=triangles[i+j],b=triangles[i+(j+1)%3];
    if(exposed(a)&&exposed(b)&&!boundary.delete(b*stride+a))boundary.set(a*stride+b,b);
  }
  const foot=new Map<number,number>();
  function extend(i:number){
    const n=foot.get(i);
    if(n!==undefined)return n;
    const index=points.length/3;
    points.push(points[3*i]+2.8*(points[3*i+1]+.32),-.32,points[3*i+2]);
    foot.set(i,index);
    return index;
  }
  for(const [key,b] of boundary){
    const a=(key-b)/stride;
    if(Math.max(points[a*3+1],points[b*3+1])<=-.1)continue;
    triangles.push(b,a,extend(a),b,extend(a),extend(b));
  }
}

// Split a shared edge only once and handle the adjacent triangle with the
// same midpoint. Keep all source XZ coordinates and irregular trim polygons.
function refine(g:T.BufferGeometry, grade:(x:number,z:number,y:number,lift:number)=>number,lift:number) {
  const points=Array.from(g.attributes.position.array);
  let triangles=Array.from(g.index!.array);
  for(let pass=0;pass<3;pass++){
    const next:number[]=[], split=new Map<number,number>(),stride=points.length/3;
    function mid(a:number,b:number){
      const ax=points[a*3],az=points[a*3+2],bx=points[b*3],bz=points[b*3+2];
      const x=(ax+bx)/2,z=(az+bz)/2;
      if(z< -685||z> -70||x< -765||x> -510)return -1;
      const inland=shoreline(z)-x;
      if(inland>70||inland< -10)return -1;
      const limit=inland>5&&inland<36?1.25:2.5;
      if(Math.max(Math.abs(ax-bx),Math.abs(az-bz))<=limit)return -1;
      const key=Math.min(a,b)*stride+Math.max(a,b);
      const old=split.get(key);
      if(old!==undefined)return old;
      const i=points.length/3;
      split.set(key,i);
      points.push(x,(points[a*3+1]+points[b*3+1])/2,z);
      return i;
    }
    for(let j=0;j<triangles.length;j+=3){
      const a=triangles[j],b=triangles[j+1],c=triangles[j+2];
      const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
      if(ab>=0&&bc>=0&&ca>=0)next.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca);
      else if(ab>=0&&bc>=0)next.push(ab,b,bc, a,ab,c, ab,bc,c);
      else if(bc>=0&&ca>=0)next.push(bc,c,ca, b,bc,a, bc,ca,a);
      else if(ca>=0&&ab>=0)next.push(ca,a,ab, c,ca,b, ca,ab,b);
      else if(ab>=0)next.push(a,ab,c, ab,b,c);
      else if(bc>=0)next.push(b,bc,a, bc,c,a);
      else if(ca>=0)next.push(c,ca,b, ca,a,b);
      else next.push(a,b,c);
    }
    triangles=next;
  }
  for(let i=0;i<points.length;i+=3)points[i+1]=grade(points[i],points[i+2],points[i+1],lift);
  if(!lift)beachEdge(points,triangles);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(triangles);
  g.deleteAttribute('normal');
  g.computeVertexNormals();
}

/** Refine the exposed v11 bluff before the walking surface is indexed. */
export function smoothSummerTerrain(scene:T.Scene) {
  const layer=(id:number)=>(scene.children.find(o=>o.userData.summerLayer===id) as T.Mesh|undefined)?.geometry;
  const land=layer(3),road=layer(4),path=layer(186);
  if(!land||!road||!path||path.attributes.position.count!==4020)return;
  const level=surveySurface(land),paving=promenade(path);
  function height(x:number,z:number,original:number,lift:number){
    const inland=shoreline(z)-x;
    const weight=(1-smoothstep(z,-120,-80))*
      (1-smoothstep(inland,47,65))*smoothstep(inland,-10,-4);
    if(!weight||z< -682)return original;
    let y=level(x,z);
    // Feather a shallow toe under the low-water plane, easing into the
    // measured slope. Keep the straight ryazh approach clear of the fill.
    const apron=Math.max(-.32,-.1+.13*inland+.03*Math.max(0,inland)**2);
    y=lerp(original-lift,lerp(apron,y,smoothstep(inland,1.5,8)),smoothstep(z,-674,-650));
    if(z< -160&&inland>4&&inland<42){
      const {level:top,across:d,distance}=paving(x,z);
      const edge=Math.max(0,d,-4.61-d);
      const beyond=Math.sqrt(Math.max(0,distance*distance-d*d));
      // Tuck soil 18 cm under the 43 cm paving. On the river side, drop
      // alongside the stone revetment. Ease back into the original grade.
      const contact=top-.18-1.06*Math.max(0,d-.22);
      const shoulder=1-smoothstep(edge,.1,d>0?4:7);
      y=lerp(y,contact,shoulder*(1-smoothstep(beyond,.1,7))*smoothstep(z,-682,-680.85));
    }
    // Axis of the 80 treads connecting the promenade to the straight pier.
    // The central landing divides two equal runs separated by two metres.
    const along=-.78736*(x+596.12)+.61649*(z+206.332);
    const lateral=Math.abs(.61649*(x+596.12)+.78736*(z+206.332));
    if(along> -4&&along<32&&lateral<6){
      const grade=.9+6.675*(clamp((along-.6)/13.6,0,1)+clamp((along-16.2)/13.6,0,1));
      y=lerp(y,grade-.4,smoothstep(along,-4,.15)*(1-smoothstep(along,30,32))*(1-smoothstep(lateral,1.8,6)));
    }
    return lerp(original,y+lift,weight);
  }
  refine(land,height,0);
  refine(road,height,.08);
  // Keep the narrow construction seam below the overlapping foreshore.
  const join=layer(5)?.attributes.position;
  if(join)for(let i=0;i<join.count;i++){
    if(join.getZ(i)<-682 && join.getZ(i)>-685 && join.getX(i)>-714.5)join.setY(i,join.getY(i)-.14);
  }
}
