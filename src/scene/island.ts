import * as THREE from 'three';
import island from '../data/island.json';
import {Ground} from '../player/collision';
import {createMaterial} from './materials';

/** A removable landing plank; source beach geometry is never reshaped. */
export function addIslandLanding(source:THREE.Mesh[]){
 const ground=new Ground(source.filter(m=>m.userData.layerIndex===13));
 const [x,,z]=island.landing,shoreY=ground.height(x-1,z)+.015;
 if(!Number.isFinite(shoreY))throw new Error('Orlov landing has no source beach surface.');
 const a=island.boatLanding[0]+1,b=x-1;
 const geometry=new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(a,.22,z-.9),new THREE.Vector3(a,.22,z+.9),
  new THREE.Vector3(b,shoreY,z-.9),new THREE.Vector3(b,shoreY,z+.9),
 ]);geometry.setIndex([0,1,2,1,3,2]);geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,createMaterial('wood'));mesh.name='Orlov_interpretive_landing_plank';
 mesh.userData={id:'derived:orlov-landing',name:mesh.name,layer:'Interpretive Orlov landing',layerIndex:102,derived:true,walkable:true};source.push(mesh);
}

/** Sparse, low instanced cover on source island triangles, with a protected open beach. */
export function createIslandVegetation(source:THREE.Mesh[]){
 const ground=new Ground(source.filter(m=>m.userData.layerIndex===13));
 let seed=island.vegetationSeed;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const points:number[][]=[],clear=island.clearBeach;
 for(let i=0;i<16000&&points.length<700;i++){
  // More density around the visitable crossing, then sparse cover along the long source strip.
  const local=i<5000,x=local?-395+random()*165:-1000+random()*780,z=local?-170+random()*340:-1500+random()*2240;
  if(local&&points.length>=320)continue;
  const y=ground.height(x,z),r=.8;
  if(!Number.isFinite(y)||y<.3||y>1.1)continue;
  if(x>clear.minX-r&&x<clear.maxX+r&&z>clear.minZ-r&&z<clear.maxZ+r)continue;
  if(![[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dz])=>Number.isFinite(ground.height(x+dx,z+dz))))continue;
  if(points.some(p=>Math.hypot(p[0]-x,p[2]-z)<2.5))continue;
  points.push([x,y,z,.2+random()*.4]);
 }
 const mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#8a9465',roughness:1}),points.length);
 const dummy=new THREE.Object3D();points.forEach(([x,y,z,h],i)=>{dummy.position.set(x,y+h*.4,z);dummy.scale.set(.4+h,h*.65,.4+h);dummy.rotation.set(0,random()*Math.PI*2,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new THREE.Color().setHSL(.18+random()*.07,.2,.25+random()*.12));});
 mesh.name='Interpretive low Orlov vegetation';mesh.receiveShadow=true;mesh.computeBoundingSphere();
 mesh.userData={interpretive:true,positions:points,clearBeach:clear,source:'Orlov_1943_beach_segment meshes',seed:island.vegetationSeed};
 return mesh;
}
