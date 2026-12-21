import * as T from 'three';

// v11, in game metres. Ends are the first and last plank centres. The last
// value is the bank elevation across the full width, plus sill clearance.
export const bridges = [
  {layer:165, trim:2.8, bank:[-727.584,-.0674,-821.414], deck:[-717.744,.9761,-821.186], top:2.16},
  {layer:166, bank:[-722.778,.3619,-794.805], deck:[-712.979,1.4055,-795.734], top:2.14},
  {layer:166, bank:[-721.010,.3619,-778.227], deck:[-711.222,1.4055,-779.259], top:2.13},
  {layer:166, bank:[-718.930,.3619,-761.833], deck:[-709.155,1.4055,-762.985], top:2.11},
  {layer:166, bank:[-714.946,-.3553,-752.078], deck:[-705.171,.6883,-753.230], top:1.70},
  {layer:166, bank:[-710.031,.0109,-730.407], deck:[-702.464,.8188,-731.298], top:1.04},
];

// Centres and rotations of the five south timber rims. The north house
// has an unbroken floor, so leave a changing deck on its landward side.
export const pools = [
  {layer:165,x:-708,z:-823,angle:.02324,half:2.4,level:.9761},
  {layer:166,x:-700.84,z:-800.562,angle:-.09458,half:4,level:1.4055},
  {layer:166,x:-699.133,z:-784.213,angle:-.10505,half:4,level:1.4055},
  {layer:166,x:-697.128,z:-768.087,angle:-.11727,half:4,level:1.4055},
  {layer:166,x:-696.559,z:-744.915,angle:-.11727,half:4,level:.7185},
  {layer:166,x:-695.793,z:-724.827,angle:-.11727,half:2.82,level:.8421},
];

// The north and two end bays have continuous siding across their landings.
export const landingDoors = [
  {layer:165,x:-716.4,z:-821.16,y:.9761,angle:.02324},
  {layer:166,x:-703.31,z:-753.45,y:.7185,angle:-.11727},
  {layer:166,x:-701.03,z:-731.47,y:.8421,angle:-.11727},
  // Open the inner partitions and lockers opposite the original entrances.
  // The smallest bay is entered sideways from its changing lobby.
  {layer:166,x:-709.008,z:-802.382,y:1.4055,angle:-.09458},
  {layer:166,x:-707.319,z:-785.941,y:1.4055,angle:-.10505},
  {layer:166,x:-705.335,z:-769.715,y:1.4055,angle:-.11727},
  {layer:166,x:-694.925,z:-753.123,y:.7185,angle:Math.PI/2-.11727},
  {layer:166,x:-696.87,z:-731.95,y:.8421,angle:-.11727},
  {layer:166,x:-694.578,z:-731.183,y:.8421,angle:Math.PI/2-.11727},
];

// Subtract oriented boxes from indexed triangles before building collision.
// Keep each outside fragment, splitting long floats exactly at the rim.
function cutOpenings(g:T.BufferGeometry, layer:number) {
  const positions=Array.from(g.attributes.position.array), normals=Array.from(g.attributes.normal.array);
  const boxes=pools.filter(p=>p.layer===layer).map(p=>({
    x:p.x,z:p.z,cos:Math.cos(p.angle),sin:Math.sin(p.angle),width:p.half,depth:p.half,
    bottom:-2,top:p.level+.35
  }));
  for(const door of landingDoors.filter(d=>d.layer===layer)){
    boxes.push({x:door.x,z:door.z,cos:Math.cos(door.angle),sin:Math.sin(door.angle),
      width:layer===165?1.18:.45,depth:.62,bottom:door.y+.005,top:door.y+2.06});
  }
  const idx=g.index!, keep:number[]=[];
  function split(a:number,b:number,t:number) {
    const v=positions.length/3;
    for(const values of [positions,normals]) for(let j=0;j<3;j++)
      values.push(T.MathUtils.lerp(values[a*3+j],values[b*3+j],t));
    return v;
  }
  // A single board can cross more than one opening. Test the remaining
  // fragments against subsequent boxes before sending them to collision.
  function clip(a:number,b:number,c:number,start:number) {
    const x0=positions[3*a],x1=positions[3*b],x2=positions[3*c];
    const z0=positions[3*a+2],z1=positions[3*b+2],z2=positions[3*c+2];
    const index=boxes.findIndex((q,i)=>i>=start&&Math.min(x0,x1,x2)<=q.x+q.width+.6 && Math.max(x0,x1,x2)>=q.x-q.width-.6 &&
      Math.min(z0,z1,z2)<=q.z+q.depth+.6 && Math.max(z0,z1,z2)>=q.z-q.depth-.6 &&
      Math.min(positions[3*a+1],positions[3*b+1],positions[3*c+1])<=q.top);
    if(index===-1){keep.push(a,b,c);return;}
    const {x,z,cos,sin,width,depth,top,bottom}=boxes[index];
    const distance=(j:number,plane:number)=>{
      const dx=positions[3*j]-x,dz=positions[3*j+2]-z,y=positions[3*j+1];
      switch(plane){
        case 0:return top-y;
        case 1:return y-bottom;
        case 2:return width+dx*cos+dz*sin;
        case 3:return width-dx*cos-dz*sin;
        case 4:return depth+dz*cos-dx*sin;
        default:return depth-dz*cos+dx*sin;
      }
    };
    let poly=[a,b,c];
    for(let plane=0;plane<6 && poly.length>=3;plane++) {
      const inside:number[]=[],outside:number[]=[];
      let prev=poly[poly.length-1],d=distance(prev,plane);
      for(const next of poly) {
        const e=distance(next,plane);
        if((d<0)!==(e<0)){
          const vertex=split(prev,next,d/(d-e));
          inside.push(vertex);outside.push(vertex);
        }
        (e<0?outside:inside).push(next);
        prev=next;d=e;
      }
      for(let j=2;j<outside.length;j++)clip(outside[0],outside[j-1],outside[j],index+1);
      poly=inside;
    }
  }
  for(let i=0;i<idx.count;i+=3)clip(idx.getX(i),idx.getX(i+1),idx.getX(i+2),0);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setIndex(keep);
}

export function fitBathhouses(g:T.BufferGeometry,layer:number){
  const pos=g.attributes.position;
  for(const {layer:id,bank,deck,top,trim=0} of bridges){
    if(id!==layer)continue;
    const dx=deck[0]-bank[0],dz=deck[2]-bank[2],length=Math.hypot(dx,dz);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)-bank[0],z=pos.getZ(i)-bank[2];
      const along=(x*dx+z*dz)/length,side=(z*dx-x*dz)/length;
      if(along<-.19||along>=length||Math.abs(side)>(length<9?1.2:1.55))continue;
      // Lift planks, posts and rails together. The north bank stays flat
      // longer before falling away, so follow its grade with a quadratic.
      const t=Math.max(0,along/length);
      const grade=T.MathUtils.lerp(top,deck[1],trim?t*t:t);
      if(trim){
        const shift=trim*(1-t)/length;
        pos.setX(i,pos.getX(i)+dx*shift);
        pos.setZ(i,pos.getZ(i)+dz*shift);
      }
      pos.setY(i,pos.getY(i)+grade-T.MathUtils.lerp(bank[1],deck[1],t));
    }
  }
  cutOpenings(g,layer);
}

// Layer 71 merges stair scrub and distant trees. Clear only the two
// low willow groups crossing the bank paths, leaving the groves intact.
export function clearStairScrub(g:T.BufferGeometry){
  const p=g.attributes.position,idx=g.index!,keep:number[]=[];
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),x=p.getX(a),z=p.getZ(a);
    if((x>=-733.28&&x<=-723.84&&z>=-835.22&&z<=-822.48)||
       (x>=-720.08&&x<=-714.36&&z>=-697.97&&z<=-692.38))continue;
    keep.push(a,idx.getX(i+1),idx.getX(i+2));
  }
  g.setIndex(keep);
}
