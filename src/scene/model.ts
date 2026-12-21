import * as THREE from 'three';
import {addIslandLanding} from './island';
import {rebuildBathhouses} from './bathhouses';
import {applySiteDerivatives} from './site';
import {createMaterial,materialKind} from './materials';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export interface Entry { id:string; name:string; layer:string; layerIndex:number; color:number[]; vertices:number; indices:number; positionOffset:number; normalOffset:number; indexOffset:number }
export interface Manifest { sourceSha256:string; transform:string; objects:Entry[]; terrain:{boundaryXY:number[][][]; vertices:number;triangles:number;boundaryRings:number;maxTriangleCentroidSurfaceDeviationM:number}; binaryBytes:number }
export async function loadModel(status:(s:string)=>void) {
  status('Reading model manifest…');
  const response=await fetch('/assets/models/waterfront.json');
  if(!response.ok) throw new Error(`Model manifest: HTTP ${response.status}. Run the mesh export first.`);
  const manifest:Manifest=await response.json();
  const data=await fetch('/assets/models/waterfront.bin');
  if(!data.ok) throw new Error(`Model binary: HTTP ${data.status}`);
  const bytes=await data.arrayBuffer();
  if(bytes.byteLength!==manifest.binaryBytes)throw new Error('Model binary size does not match the manifest. Re-export both files.');
  const group=new THREE.Group();group.name='Nikopol v09 • source render meshes';
  const materials=new Map<string,THREE.MeshStandardMaterial>();
  for(const e of manifest.objects){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bytes,e.positionOffset,e.vertices*3),3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(bytes,e.normalOffset,e.vertices*3),3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes,e.indexOffset,e.indices),1));
    const key=materialKind(e);
    if(!materials.has(key))materials.set(key,createMaterial(key));
    const mesh=new THREE.Mesh(geometry,materials.get(key));mesh.name=e.name;mesh.userData=e;group.add(mesh);
  }
  const sourceMeshes=[...group.children] as THREE.Mesh[];
  const siteReport=applySiteDerivatives(sourceMeshes);
  const bathhouses=rebuildBathhouses(sourceMeshes);
  addIslandLanding(sourceMeshes);
  const batches=new Map<string,THREE.Mesh[]>();
  for(const mesh of sourceMeshes){if(mesh.userData.collisionOnly)continue;const k=mesh.userData.bathhouse?`bath:${mesh.userData.bathhouse}:${mesh.userData.materialKind}`:mesh.name.startsWith('Map_')?`map:${materialKind(mesh.userData as Entry)}`:mesh.userData.derived?mesh.name:`${mesh.userData.layerIndex}:${materialKind(mesh.userData as Entry)}`;const list=batches.get(k)??[];list.push(mesh);batches.set(k,list);}
  group.clear();
  for(const list of batches.values()){
    if(list.length===1){group.add(list[0]);continue;}
    let first=0;const ranges=list.map(m=>{const count=m.geometry.index!.count/3;const range={first,last:first+count,entry:m.userData};first+=count;return range;});
    const mesh=new THREE.Mesh(mergeGeometries(list.map(m=>m.geometry)),list[0].material);mesh.name=list[0].userData.layer;mesh.userData={...list[0].userData,ranges};group.add(mesh);
  }
  if(!group.children.some(x=>x.name==='Terrain_v09_single_C2_surface'))throw new Error('Current terrain absent. Import rejected.');
  group.traverse(o=>{if(o instanceof THREE.Mesh){o.receiveShadow=o.userData.layerIndex!==3;o.castShadow=![3,43].includes(o.userData.layerIndex);}});
  return {group,manifest,sourceMeshes,siteReport,bathhouses};
}
export const fromRhino=(x:number,y:number,z:number)=>new THREE.Vector3(x,z,-y);
