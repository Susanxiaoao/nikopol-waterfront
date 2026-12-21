import './style.css';
import {summerComparison} from './summerComparison';
import {addSummerCape} from './summerCape';
import {smoothSummerTerrain} from './summerTerrain';
import {addSummerTown} from './summerTown';
import {createPhotoGallery} from './interactions/photoGallery';
import {addBankPavement,capeShallows,stairSlopes} from './summerWalkways';
import {addMooredSkiffs,excludeBoatInteriors,hullLayers} from './summerWater';
import {summerAtlas} from './summerAtlas';
import {openBathDoors,bathThresholds} from './summerDoors';
import {rescueLanding,summerVisits} from './summerVisits';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {readMesh,type MeshBatch} from './story/embankment';
import {setupSummerPresentation} from './scene/presentation';
import {summerMorning} from './scene/summerLook';
import {summerMaterials} from './scene/summerMaterials';
import {prepareSummerNormals} from './scene/summerNormals';
import {addSummerVerge} from './scene/summerVerge';
import {bakeSummerContact} from './scene/summerContact';
import {tileSummerGeometry} from './scene/summerTiles';
import {Collision,type Slope} from './player/collision';
import {Walk} from './player/walk';
import {contact} from './story/contact';
import {createActivities} from './story/activities';
import photos from './data/photos.json';
import capePhotos from './data/summer-photos.json';
import checkpoints from './data/checkpoints.json';
import {clearStairScrub,fitBathhouses} from './summerAccess';
import {extendRyazh,extendRyazhMasonry} from './summerRyazh';

type Batch=MeshBatch & {index:number;name:string;layer:string;instances?:number[][]};
type View=[number[],number[]];
const canvas=document.querySelector('canvas')!;
const app=document.querySelector<HTMLElement>('#app')!;
async function start(){
 const assets=canvas.dataset.model || '/assets/models/summer1912/world';
 const [manifest,bytes]=await Promise.all([fetch(assets+'.json').then(r=>r.json()),fetch(assets+'.bin').then(r=>r.arrayBuffer())]);
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.06,6500);
 const renderer=new T.WebGLRenderer({canvas,stencil:true});
 const light=setupSummerPresentation(scene,renderer,camera,summerMorning);
 const materialFor=summerMaterials(summerMorning);
 let river!:T.Mesh;
 const hulls:T.BufferGeometry[]=[];
 const ground:T.Mesh[]=[];
 const basis=new T.Matrix4().makeRotationX(-Math.PI/2),inverse=basis.clone().invert();
 for(const batch of manifest.groups as Batch[]){
  const i=batch.index,n=batch.layer.toLowerCase(),g=readMesh(batch,bytes);
  if(i===71)clearStairScrub(g);
  if(i===166)openBathDoors(g,scene);
  if(i===165||i===166)fitBathhouses(g,i);
  if(i===203)extendRyazh(g);
  if(i===171)extendRyazhMasonry(g);
  const land=[120,123,124,2,3,4,5,73,74,75,76,79,81,186,188,192,193,299,300,301,305].includes(i)||/stair_treads|stair_landings|deck_planks|deck and framing/.test(n);
  prepareSummerNormals(g,batch);
  const mat=materialFor(batch,g);
  let mesh:T.Mesh;
  if(batch.instances){const inst=new T.InstancedMesh(g,mat,batch.instances.length);batch.instances.forEach((a,j)=>inst.setMatrixAt(j,new T.Matrix4().fromArray(a).transpose().premultiply(basis).multiply(inverse)));mesh=inst;
   if(i===79)addBankPavement(inst,ground);
  }
  else mesh=new T.Mesh(g,mat);
  if(i===1)river=mesh;
  if(i===1||mat.metalness>=.15){
   mat.envMap=light.reflections;
   mat.envMapIntensity=i===1?summerMorning.sky.reflection:summerMorning.sky.specular;
  }
  if(hullLayers.has(i))hulls.push(g);
  mesh.userData.summerLayer=i;mesh.userData.plankedPlatform=[12,165,166].includes(i);scene.add(mesh);mesh.name=batch.name;mesh.receiveShadow=true;mesh.castShadow=!([1,2,3,4,5,74,75,76,81,186,299,300,305,306,24,97,112,132].includes(i));
  if(!batch.instances && (i===175||/wall_framing|handrails|boundary ironwork|exterior masonry|outer masonry|deck_rail_bars|bathhouse|fencing/i.test(batch.layer))){
    mesh.userData.wallSurface=true;ground.push(mesh);
  }
  // Upper sidewalks and the crowns of both ryazhs.
  if(((land&&i!==301)||[80,82,181,203,204].includes(i))&&!batch.instances){mesh.userData.walkable=true;ground.push(mesh);}
  // Bathhouse batches contain decks as well as roofs. The collision ceiling selects the deck underfoot.
  if([165,166].includes(i)&&!batch.instances){mesh.userData.walkable=true;ground.push(mesh);}
 }
 smoothSummerTerrain(scene);
 ground.push(capeShallows(manifest.views['331039'][0]));
 const collision=new Collision([...new Set(ground)],[...stairSlopes,...bathThresholds.map<Slope>(t=>({
  id:'bathhouse threshold',sourceIds:[],width:t.width,
  from:[t.x-t.length*t.direction.x,t.y,t.z-t.length*t.direction.y],
  to:[t.x+t.length*t.direction.x,t.y,t.z+t.length*t.direction.y]
 }))],true);
 addSummerTown(scene,collision.ground);
 addSummerCape(scene,collision.ground);
 addMooredSkiffs(scene,hulls);
 bakeSummerContact(scene,renderer,summerMorning);
 addSummerVerge(scene);
 tileSummerGeometry(scene);
 const frame=new T.Group();frame.position.set(-730.63557,73.350479,-861.85625);
 frame.rotation.y=Math.atan2(.98116846,-.19315454);scene.add(frame);
 const activity=createActivities(frame),boat=new T.Vector3(-26.25,-73.4,21.35);
 // Ground the stationary figure on the sloping bank. Keep moving and
 // swimming figures out of the cached shadow map.
 activity.update(28,boat);
 frame.updateMatrixWorld(true);
 for(const figure of frame.children){
  if(!(figure instanceof T.Group))continue;
  const point=figure.getWorldPosition(new T.Vector3());
  const floor=collision.height(point.x,point.z);
  if(floor<0||Math.abs(floor-point.y)>.12)continue;
  contact(figure,0,0,.86,.72,floor-point.y+.025);
  for(const part of figure.children)if(part instanceof T.Mesh)part.castShadow=true;
 }
 const startAt=[-727,2.06,-848];
 const direction=[1,-.06,.19];
 function nearby(p:number[],allowWading=false){
  for(let radius=0;radius<=250;radius+=2)for(let j=0;j<Math.max(1,Math.ceil(radius*2));j++){
   const angle=j*2*Math.PI/Math.max(1,Math.ceil(radius*2)),x=p[0]+radius*Math.cos(angle),z=p[2]+radius*Math.sin(angle);
   const y=collision.height(x,z,p[1]+2);
   if((y>=0||allowWading)&&collision.canStand(x,z,y)&&Math.abs(collision.height(x,z)-y)<.4&&[[.6,0],[-.6,0],[0,.6],[0,-.6]].every(([dx,dz])=>{const h=collision.height(x+dx,z+dz,y+.4);return Math.abs(h-y)<.38&&collision.canStand(x+dx,z+dz,h)}))return [x,y,z];
  }
  throw Error('No walkable ground near '+p.join(','));
 }
 const dirs:Record<string,number[]>={},views:Record<string,View>={};
 const catalog=[...photos,...capePhotos];
 const points=catalog.map(photo=>{
  const view=manifest.views[photo.lead+'-1']??manifest.views[photo.lead];
  const pin=manifest.pins.find(([name]:[string])=>name.includes(photo.lead));
  const marker=view?.[0]??pin?.[1];
  // The river view has no ground. Leave the player at its boat landing.
  const point=photo.id==='photo_02'?rescueLanding:nearby([marker[0], marker[1]+20, marker[2]],photo.id==='photo_10');
  if(view){dirs[photo.id]=view[1];views[photo.id]=view;}
  const hint=photo.id==='photo_02'?'Continue at the rescue station landing or resume your crossing.':'Continue walking at this stop.';
  return {...(checkpoints.find(c=>c.photoId===photo.id)??checkpoints[0]),photoId:photo.id,activationRadius:3,exitRadius:4.5,dwellSeconds:0,label:checkpoints.find(c=>c.photoId===photo.id)?.label??photo.translation??photo.filenameLabel,localPosition:marker,walkSpawn:point,notes:'v11 historical viewpoint '+photo.lead+'. The marker and camera use the Rhino position. The lens and angle are estimated from the photograph. '+hint+' Close to return to your previous view.'};
 });
 const spawn=nearby(startAt);
 const orbit=new OrbitControls(camera,canvas);
 camera.position.fromArray(spawn);camera.position.y+=1.65;
 orbit.target.copy(camera.position).addScaledVector(new T.Vector3(...direction).normalize(),65);orbit.update();
 const walk=new Walk(camera,orbit,canvas,app,ground,scene,{photos:catalog,checkpoints:points,spawn,direction,collision,directions:dirs,views});
 const visits=await summerVisits(walk,camera,scene,river.geometry.attributes.position.getY(0));
 excludeBoatInteriors(river,hulls,visits.boat.boat);
 const dialog=document.querySelector('dialog')!;
 summerComparison(canvas,camera,light.resize,catalog);
 const atlas=summerAtlas(walk,camera,orbit,visits,nearby);
 const shootingPositions=walk.stops;
 const cards=createPhotoGallery(shootingPositions,camera,id=>walk.inspectPhoto(id),catalog);app.append(cards.element);
 const riverCard=createPhotoGallery(shootingPositions.filter(s=>s.config.photoId==='photo_02'),camera,()=>walk.showBoatPhoto('photo_02'),catalog);app.append(riverCard.element);
 canvas.addEventListener('dblclick',()=>{if(!walk.active)walk.enter()});canvas.addEventListener('click',()=>void walk.lock());
 // Start river ambience with a player gesture and attenuate it uphill.
 let wash:GainNode|undefined;
 function enableSound(){
  if(wash)return;
  const audio=new AudioContext(),buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);
  const samples=buffer.getChannelData(0);let smooth=0;
  for(let i=0;i<samples.length;i++){smooth=.97*smooth+.03*(Math.random()*2-1);samples[i]=smooth*Math.sin(Math.PI*i/samples.length)**2;}
  const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;
  wash=audio.createGain();wash.gain.value=0;source.connect(wash).connect(audio.destination);source.start();void audio.resume();
  addEventListener('pagehide',()=>void audio.close(),{once:true});
 }
 document.addEventListener('pointerdown',enableSound,{once:true});
 document.addEventListener('keydown',enableSound,{once:true});
 const shore=new T.Vector3(-709,0,-838);
 const clock=new T.Clock();
 function render(){const dt=clock.getDelta();if(wash)wash.gain.value=.6*Math.max(0,1-walk.feet.distanceTo(shore)/85);activity.update(28+clock.elapsedTime%65,boat);if(!walk.active&&!dialog.open)orbit.update();walk.update(dt);visits.update(dt);light.render(clock.elapsedTime);atlas.update();cards.update(!walk.active&&!dialog.open);riverCard.update(!dialog.open&&['aboard','arrived'].includes(visits.boat.state));requestAnimationFrame(render);}
 Object.assign(window,{summer1912:{visits,walk,views,scene,camera,spawn}});render();
}
start().catch(error=>{document.querySelector('#legend')!.textContent='Summer scene could not load. '+error.message;console.error(error);});
