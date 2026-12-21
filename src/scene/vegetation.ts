import * as THREE from 'three';
import {createIslandVegetation} from './island';
import layout from '../data/map-layout.json';
import {mapPoint} from './site';
import {Ground} from '../player/collision';

function randomGenerator(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function leafGeometry(){const g=new THREE.IcosahedronGeometry(1,1);const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const r=1+Math.sin(x*19+y*31+z*17)*.09+Math.sin(z*27-x*13)*.08;p.setXYZ(i,x*r,y*r,z*r);}g.computeVertexNormals();return g;}
/** Decorative only. Ground samples use the actual trimmed terrain in browser coordinates. */
export function createVegetation(source:THREE.Mesh[]){
  const group=new THREE.Group();group.name='Interpretive bank vegetation';
  const terrain=source.find(m=>m.userData.layerIndex===43)!;
  const ground=new Ground([terrain]);const random=randomGenerator(328401);
  const roads=new Ground(source.filter(m=>m.userData.road));
  const exclusions=source.filter(m=>!m.userData.road&&![3,13,30,31,43].includes(m.userData.layerIndex)).map(m=>new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute));
  const clear=(x:number,z:number,r:number)=>![[0,0],[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dz])=>Number.isFinite(roads.height(x+dx,z+dz)))&&!exclusions.some(b=>x+r>b.min.x&&x-r<b.max.x&&z+r>b.min.z&&z-r<b.max.z);
  const trees:{x:number;y:number;z:number;s:number}[]=[],shrubs:typeof trees=[],grass:typeof trees=[];
  // Explicit circle centres traced from the same map placement used by the Rhino master.
  for(const pixel of layout.treePixels){const p=mapPoint(pixel),x=p.x,z=p.y,y=ground.height(x,z);
    if(Number.isFinite(y)&&y>.5&&clear(x,z,2.2)&&trees.every(t=>Math.hypot(t.x-x,t.z-z)>3))trees.push({x,y,z,s:4+random()*2.5});
  }
  // Trees chiefly above the bank; low vegetation is patchy and access surfaces stay open.
  for(let i=0;i<4200;i++){
    const x=-10+random()*165,z=60-random()*230,y=ground.height(x,z);
    if(!Number.isFinite(y)||y<.65||!clear(x,z,.7))continue;
    const patch=(Math.sin(x*.23+z*.13)+Math.sin(z*.31-x*.07))*.25+.5;
    if(y>5&&patch>.60&&random()<.25&&shrubs.length<220)shrubs.push({x,y,z,s:.35+random()*.75});
    else if(patch>.4&&grass.length<2300)grass.push({x,y,z,s:.15+random()*.35});
  }
  const dummy=new THREE.Object3D();
  const foliage=new THREE.InstancedMesh(leafGeometry(),new THREE.MeshStandardMaterial({color:'#b4ba9c',roughness:1}),trees.length*11+shrubs.length*3);
  let leaf=0;
  function crown(x:number,y:number,z:number,sx:number,sy:number,sz:number){dummy.position.set(x,y,z);dummy.rotation.set(random(),random()*6.28,random());dummy.scale.set(sx,sy,sz);dummy.updateMatrix();foliage.setMatrixAt(leaf,dummy.matrix);foliage.setColorAt(leaf++,new THREE.Color().setHSL(.20+random()*.055,.22+random()*.15,.23+random()*.11));}
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.08,.14,1,7),new THREE.MeshStandardMaterial({color:'#71624c',roughness:1}),trees.length);
  trees.forEach((t,i)=>{dummy.position.set(t.x,t.y+t.s*.36,t.z);dummy.rotation.set(0,random()*6.28,.03);dummy.scale.set(t.s*.6,t.s*.72,t.s*.6);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    for(let j=0;j<11;j++){const angle=j*2.4;const r=j===0?0:t.s*(.12+random()*.20);crown(t.x+Math.cos(angle)*r,t.y+t.s*(.65+random()*.25),t.z+Math.sin(angle)*r,t.s*(.16+random()*.13),t.s*(.18+random()*.15),t.s*(.16+random()*.13));}
  });
  shrubs.forEach(t=>{for(let i=0;i<3;i++)crown(t.x+(random()-.5)*t.s,t.y+t.s*.55,t.z+(random()-.5)*t.s,t.s*.7,t.s*.65,t.s*.65);});
  const blades=new THREE.BufferGeometry();const positions:number[]=[];
  for(let i=0;i<5;i++){const a=i*2.4;const x=Math.cos(a)*.12,z=Math.sin(a)*.12;positions.push(x-.035,0,z,x+.035,0,z,x+Math.cos(a)*.15,.7+(i%3)*.13,z+Math.sin(a)*.15);}
  blades.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));blades.computeVertexNormals();
  const tufts=new THREE.InstancedMesh(blades,new THREE.MeshStandardMaterial({color:'#8b8a52',roughness:1,side:THREE.DoubleSide}),grass.length);
  grass.forEach((t,i)=>{dummy.position.set(t.x,t.y+.01,t.z);dummy.rotation.set(0,random()*6.28,0);dummy.scale.setScalar(t.s);dummy.updateMatrix();tufts.setMatrixAt(i,dummy.matrix);});
  for(const mesh of [foliage,trunks,tufts]){mesh.receiveShadow=true;mesh.castShadow=mesh!==tufts;mesh.computeBoundingSphere();group.add(mesh);}
  group.userData={interpretive:true,referenceIds:['328401','328409','335723'],trees:trees.length,shrubs:shrubs.length,grassTufts:grass.length,seed:328401,treePlacement:'Explicit map circles; no random tree positions',treePositions:trees.map(t=>[t.x,t.y,t.z])};
  const island=createIslandVegetation(source);group.add(island);group.userData.island=island.userData;
  return group;
}
