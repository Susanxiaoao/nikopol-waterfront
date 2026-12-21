import * as T from 'three';
import type {Slope} from './player/collision';

// The two shore staircases on v11 layer 175 share the same layout. Distances
// are measured uphill from the centre of each lower platform, in metres.
// Only support the clear width between rails. The flight grades follow the
// tread tops, with a level section across the intermediate landing.
export const bankStairs = [
  {photo:'328416', x:-726, z:-828.21},
  {photo:'328409', x:-713.043, z:-695.59},
];
export const stairSlopes: Slope[] = bankStairs.flatMap(({photo,x,z})=>{
  const point=(s:number,y:number):Slope['from']=>[x-.9952606*s,y,z+.0972438*s];
  const run=(start:number,y:number,end:number,h:number):Slope=>({
    id:photo+' bank stair',sourceIds:['175'],width:1.88,from:point(start,y),to:point(end,h)
  });
  // Collision supplies a 40 cm level pad at either end of each segment.
  return [run(-.25,2.092,.14,2.092),run(.48,2.092,1.61,2.858),
          run(2,2.858,3.37,2.858),run(3.73,2.858,6.78,5.458)];
});

// Layer 79 is a repeated Rhino block. The visible instances and the collision
// mesh must use the same transform. Include the sloped stone face so the lower
// bank reaches the photo radius too. Skip the buried bottom of the wall.
export function addBankPavement(block:T.InstancedMesh,ground:T.Mesh[]){
  const g=block.geometry,p=g.attributes.position,idx=g.index!;
  const paved:number[]=[],wall:number[]=[];
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
    const hi=Math.max(p.getY(a),p.getY(b),p.getY(c));
    if(hi<3.399)continue;
    (hi<3.401?paved:wall).push(a,b,c);
  }
  const transform=new T.Matrix4();
  for(let i=0;i<block.count;i++){
    block.getMatrixAt(i,transform);
    const world=p.clone().applyMatrix4(transform);
    for(const indices of [paved,wall]){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',world);geometry.setIndex(indices);
      const mesh=new T.Mesh(geometry,block.material);
      mesh.userData.walkable=indices===paved;
      mesh.userData.wallSurface=indices===wall;
      ground.push(mesh);
    }
  }
}

// The sand stops short of the offshore 331039 view. Model a shallow bed
// between the spit and that view for wading, below the river at Y = -0.10.
// Ground.height still uses the real sand wherever it rises above this bed.
export function capeShallows([x,,z]:number[]){
  const bed=new T.CircleGeometry(1,32).rotateX(-Math.PI/2)
    .scale(11,1,7).rotateY(-Math.PI/4).translate(x-3.5,-.38,z-3.5);
  const mesh=new T.Mesh(bed);
  mesh.userData.walkable=true;
  return mesh;
}
