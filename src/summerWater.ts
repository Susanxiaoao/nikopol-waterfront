import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The first three layers hold the launch, rowboat and tender at the rescue
// station. The others contain the skiffs, island boats and southern moorings.
export const hullLayers=new Set([54,58,62,173,178,211]);

// Project only the submerged part of each hull onto the river. Clipping each
// face independently also works for overlapping planks and batches containing
// multiple boats. The result is computed once, in the hull's local space.
function submergedFootprint(geometry:T.BufferGeometry,level:number,vertices:number[]){
  const positions=geometry.attributes.position,indices=geometry.index!;
  const triangle=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const polygon=Array.from({length:4},()=>new T.Vector3());
  for(let i=0;i<indices.count;i+=3){
    for(let j=0;j<3;j++)triangle[j].fromBufferAttribute(positions,indices.getX(i+j));
    let n=0,previous=triangle[2];
    for(const p of triangle){
      if((p.y<level)!==(previous.y<level)){
        polygon[n++].lerpVectors(previous,p,(level-previous.y)/(p.y-previous.y));
      }
      if(p.y<level)polygon[n++].copy(p);
      previous=p;
    }
    for(let j=2;j<n;j++){
      const a=polygon[0],b=polygon[j-1],c=polygon[j];
      vertices.push(a.x,level,a.z,b.x,level,b.z,c.x,level,c.z);
    }
  }
}

export function excludeBoatInteriors(water:T.Mesh,hulls:T.BufferGeometry[],boat:T.Group){
  const level=water.geometry.attributes.position.getY(0);
  // The stencil is cleared with each frame. Only the river reads it. Both
  // masks lie on the water plane, so the cut follows the hull at any angle.
  const stencil=new T.MeshBasicMaterial({
    side:T.DoubleSide,colorWrite:false,depthTest:false,depthWrite:false,
    stencilWrite:true,stencilRef:1,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
  });
  function addMask(parent:T.Object3D,sources:T.BufferGeometry[],y:number){
    const vertices:number[]=[];
    for(const source of sources)submergedFootprint(source,y,vertices);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    const mask=new T.Mesh(g,stencil);
    mask.renderOrder=-1;
    mask.name='Hull waterline mask';
    parent.add(mask);
  }
  addMask(water,hulls,level);
  const hull=boat.getObjectByName('Boat_04_NURBS_hull') as T.Mesh;
  // The crossing boat's geometry is relative to its route, not world zero.
  addMask(boat,[hull.geometry],level-boat.position.y);
  const river=water.material as T.Material;
  river.stencilWrite=true;
  river.stencilFunc=T.EqualStencilFunc;
  river.stencilRef=0;
}


// Reuse the rescue tender for the little rowing boats visible alongside
// the baths (328409) and beyond the oblique breakwater (268875). The
// published images only constrain the approximate moorings.
export function addMooredSkiffs(scene:T.Scene,hulls:T.BufferGeometry[]){
  const moorings=[[-703.18,-721.9,.06],[-704.15,-726.7,.21],[-705.55,-743,.12],
    [-684.6,-726,-.92],[-665,-657,1.35]];
  for(const id of [61,62,63]){
    const source=scene.children.find(o=>o.userData.summerLayer===id);
    if(!(source instanceof T.Mesh))continue;
    const pieces=moorings.map(([x,z,yaw])=>source.geometry.clone()
      .translate(708.25,0,842.19).rotateY(yaw).translate(x,0,z));
    const g=mergeGeometries(pieces);
    const part=new T.Mesh(g,source.material);
    part.name='Rowing boats · '+source.name;
    part.castShadow=part.receiveShadow=true;
    scene.add(part);
    if(hullLayers.has(id))hulls.push(g);
  }
}
