import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {loadModel,fromRhino} from './scene/model';
import {setupPresentation} from './scene/presentation';
import {createVegetation} from './scene/vegetation';
import {Bathing} from './interactions/bathing';
import {BoatJourney} from './interactions/boat';
import {BeachVisit} from './interactions/beach';
import {createJourneyMap} from './interactions/journeyMap';
import './style.css';
import {createPhotoGallery} from './interactions/photoGallery';
import {openMapReview} from './interactions/mapReview';
const app=document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML=`<canvas id="scene" aria-label="Nikopol reconstruction: use drag to orbit and scroll to zoom"></canvas>
<header><div class="brand">N / W</div><div><p class="eyebrow">AN INTERPRETIVE RECONSTRUCTION</p><h1>Nikopol <span>Everyday Water</span></h1></div><span class="badge">LOCAL STUDY · v09</span></header>
<aside><p class="eyebrow">01 / THE WATERFRONT</p><h2>A bank shared<br>with the water.</h2><p>Explore the terrain, stairs and structures of the reconstructed waterfront. Historical photographs offer a second way of seeing the site.</p><div class="rule"></div><p class="eyebrow">INSPECTION VIEWS</p><nav id="views"><button data-view="bank" class="active">01 <span>Station & bank stairs</span> ↗</button><button data-view="ramp">02 <span>Street ramp</span> ↗</button><button data-view="plan">03 <span>Shoreline & lake opening</span> ↗</button><button data-view="overview">04 <span>Full reconstruction</span> ↗</button></nav><button id="stationAccessView">View station access →</button><button id="bathhouseView">View bathhouses →</button><button id="compareMap">Compare map traces →</button><div id="walkSlot"></div><p class="quiet">Photo reference range: 1907–1914. Composite reconstruction; photo viewpoints are approximate.</p></aside>
<footer><span id="status" role="status">Loading the source reconstruction…</span><span id="legend">DRAG Orbit &nbsp; · &nbsp; SCROLL Zoom &nbsp; · &nbsp; RIGHT DRAG Pan</span></footer>
<details id="diagnostics"><summary>Model inspection</summary><div id="stats"></div><label><input id="wireframe" type="checkbox"> Wireframe</label><label><input id="water" type="checkbox" checked> Source water</label><label><input id="terrainOnly" type="checkbox"> Isolate current terrain</label><label><input id="vegetation" type="checkbox" checked> Map trees & bank vegetation</label><p>Tree positions follow traced map circles; source buildings take priority. Species, heights and road materials are interpretive.</p><button id="saveView">Save scene PNG</button><p id="selection">Click geometry to inspect its source ID.</p></details><div id="interaction"></div>`;
const canvas=document.querySelector<HTMLCanvasElement>('#scene')!;
const status=(s:string)=>{document.querySelector('#status')!.textContent=s;};
// Bound Retina/large-window fragment cost; CSS and photo overlays remain full resolution.
function renderScale(){return Math.min(devicePixelRatio,1.25,Math.sqrt(2_000_000/(innerWidth*innerHeight)));}
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(renderScale());renderer.setSize(innerWidth,innerHeight);renderer.setClearColor('#cbd7da');renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.08,6000);
const orbit=new OrbitControls(camera,canvas);orbit.enableDamping=true;
const presentation=setupPresentation(scene,renderer);
const views:Record<string,{eye:number[];target:number[]}>= {bank:{eye:[-70,10,42],target:[20,43,6]},ramp:{eye:[-110,-60,65],target:[27,20,6]},overview:{eye:[-700,1300,650],target:[-90,540,1]},plan:{eye:[95,426,1700],target:[50,430,0]}};
function view(name:string){const v=views[name];camera.position.copy(fromRhino(v.eye[0],v.eye[1],v.eye[2]));orbit.target.copy(fromRhino(v.target[0],v.target[1],v.target[2]));orbit.update();document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',(b as HTMLElement).dataset.view===name));}
view('bank');
document.querySelector('#stationAccessView')!.addEventListener('click',()=>{viewHook?.();camera.position.set(-18,13,-40);orbit.target.set(9,4,-25);orbit.update();});
document.querySelector('#bathhouseView')!.addEventListener('click',()=>{viewHook?.();camera.position.set(-42,15,-16);orbit.target.set(-17,2,-34);orbit.update();});
let vegetation:THREE.Group|undefined;let model:THREE.Group|undefined;let frameHook:((dt:number,wallDt:number)=>void)|undefined;let viewHook:(()=>void)|undefined;
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{viewHook?.();view(b.dataset.view!);});
let last=performance.now();function animate(now:number){const wallDt=Math.min((now-last)/1000,1),dt=Math.min(wallDt,.05);last=now;if(document.hidden){requestAnimationFrame(animate);return;}presentation.update(now/1000);frameHook?.(dt,wallDt);if(orbit.enabled)orbit.update();renderer.render(scene,camera);requestAnimationFrame(animate);}requestAnimationFrame(animate);
addEventListener('visibilitychange',()=>{last=performance.now();});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(renderScale());renderer.setSize(innerWidth,innerHeight);});
const start=performance.now();
loadModel(status).then(async loaded=>{
 model=loaded.group;scene.add(model);vegetation=createVegetation(loaded.sourceMeshes);scene.add(vegetation);presentation.refreshShadows();const ms=performance.now()-start;
 status(`Source geometry loaded · ${loaded.manifest.objects.length.toLocaleString()} objects`);
 document.querySelector('#stats')!.textContent=`${(ms/1000).toFixed(2)} s to construct scene · ${loaded.manifest.terrain.triangles.toLocaleString()} terrain triangles · two trim boundaries. Metres; (x,y,z) → (x,z,−y).`;
 function visibility(){const only=(document.querySelector('#terrainOnly') as HTMLInputElement).checked;const water=(document.querySelector('#water') as HTMLInputElement).checked;model!.children.forEach(m=>m.visible=only?m.name==='Terrain_v09_single_C2_surface':m.userData.layerIndex!==3||water);if(vegetation)vegetation.visible=!only&&(document.querySelector('#vegetation') as HTMLInputElement).checked;presentation.refreshShadows();}
 document.querySelector('#saveView')!.addEventListener('click',()=>{renderer.render(scene,camera);canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='nikopol-waterfront-study.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});});
 document.querySelector('#vegetation')!.addEventListener('change',visibility);
 document.querySelector('#terrainOnly')!.addEventListener('change',visibility);document.querySelector('#water')!.addEventListener('change',visibility);
 document.querySelector('#wireframe')!.addEventListener('change',e=>model!.traverse(o=>{if(o instanceof THREE.Mesh)(o.material as THREE.MeshStandardMaterial).wireframe=(e.target as HTMLInputElement).checked;}));
 const ray=new THREE.Raycaster();let down=new THREE.Vector2();canvas.addEventListener('pointerdown',e=>down.set(e.clientX,e.clientY));canvas.addEventListener('pointerup',e=>{if(!orbit.enabled||down.distanceTo(new THREE.Vector2(e.clientX,e.clientY))>4)return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1),camera);const hit=ray.intersectObjects(model!.children).find(h=>h.object.visible);if(hit){const entry=hit.object.userData.ranges?.find((r:{first:number;last:number})=>hit.faceIndex!>=r.first&&hit.faceIndex!<r.last)?.entry??hit.object.userData;document.querySelector('#selection')!.textContent=`${entry.name}\n${entry.layer}\n${entry.id}\nRhino XYZ: ${hit.point.x.toFixed(2)}, ${(-hit.point.z).toFixed(2)}, ${hit.point.y.toFixed(2)} m`;}});
 const {Walk}=await import('./player/walk');
 const walk=new Walk(camera,orbit,canvas,app,loaded.sourceMeshes,scene);const boat=new BoatJourney(walk,camera,loaded.sourceMeshes,scene);frameHook=dt=>{walk.update(dt);boat.update(dt);};viewHook=()=>{boat.disembark();if(walk.active)walk.exit();};
 document.querySelector('#walkSlot')!.innerHTML='<button class="primary" id="startWalk">Walk the lower bank →</button>';
 document.querySelector('#startWalk')!.addEventListener('click',()=>{(document.querySelector('#terrainOnly') as HTMLInputElement).checked=false;visibility();walk.enter();});
 document.querySelector('#compareMap')!.addEventListener('click',()=>openMapReview(loaded.siteReport,vegetation!.userData.treePositions,()=>{boat.disembark();walk.pause();}));
 const beach=new BeachVisit(walk,camera,scene);
 const journeyMap=createJourneyMap(loaded.sourceMeshes,walk,boat,camera);
 const bathing=new Bathing(walk,loaded.bathhouses,scene);
 const photoGallery=createPhotoGallery(walk.stops,camera,id=>walk.inspectPhoto(id));app.append(photoGallery.element);
 frameHook=(dt,wallDt)=>{walk.update(dt);boat.update(wallDt);bathing.update(dt);beach.update(wallDt);journeyMap.update(wallDt);photoGallery.update(!walk.active&&!walk.photoOpen);};
 // Exposed read-only diagnostics for reproducible browser validation.
 Object.assign(window,{nikopol:{scene,camera,orbit,manifest:loaded.manifest,loadMs:ms,renderer,walk,boat,vegetation,siteReport:loaded.siteReport,bathhouses:loaded.bathhouses,bathing,beach}});
}).catch(error=>{status(`Import failed: ${error.message}`);document.querySelector('#stats')!.textContent=String(error);app.classList.add('failed');console.error(error);});
