import * as T from 'three';
import {bridges,pools} from './summerAccess';
import {BoatJourney} from './interactions/boat';
import {BeachVisit} from './interactions/beach';
import {Bathing,type BathhouseRoute} from './interactions/bathing';
import {Walk} from './player/walk';
import {readMesh,type MeshBatch} from './story/embankment';

export const rescueLanding=[-707.5,.385,-837.5];

export async function summerVisits(walk:Walk,camera:T.PerspectiveCamera,scene:T.Scene,waterLevel:number){
 const {collision}=walk;
 const beach=[-382,0,-918],departure=rescueLanding;
 // Start just beyond the moored skiffs so the moving hull clears them on both legs.
 const start=new T.Vector3(-697,waterLevel,-838);
 const toward=new T.Vector3().fromArray(beach).sub(start);toward.y=0;toward.normalize();
 // Follow the river to the first exposed sand on the island, then step ashore.
 let boatEnd=start.clone(),landing:number[]|undefined;
 for(let distance=1;distance<350;distance+=.5){
  const p=start.clone().addScaledVector(toward,distance),height=collision.height(p.x,p.z);
  if(height<-.12){boatEnd=p;continue;}
  if(distance>170&&height>=0&&collision.canStand(p.x,p.z,height)){landing=[p.x,height,p.z];break;}
 }
 if(!landing)throw Error('Orlov shoreline landing missing from the summer terrain');
 const [model,bin]=await Promise.all([fetch('/assets/models/waterfront.json').then(r=>r.json()),fetch('/assets/models/waterfront.bin').then(r=>r.arrayBuffer())]);
 const boatParts=model.objects.filter((o:{name:string})=>o.name?.startsWith('Boat_04_')).map((o:MeshBatch&{name:string})=>{
  // In the source file the keel is 0.40 m above the local origin.
  // Set a 12 cm draft and keep the thwarts above the waterline.
  const geometry=readMesh(o,bin).translate(0,-.52,0);
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:'#795942',side:T.DoubleSide}));
  mesh.name=o.name;return mesh;
 });
 // Pass through the saved offshore camera before turning out toward Orlov.
 const viewpoint=walk.stops.find(s=>s.config.photoId==='photo_02')!.position.clone();
 viewpoint.y=start.y;
 const route=[start,viewpoint,new T.Vector3(-676,start.y,-826),boatEnd];
 const curve=new T.CatmullRomCurve3(route,false,'centripetal');
 const clear=curve.getSpacedPoints(500).every(p=>collision.height(p.x,p.z)<.01);
 const boat=new BoatJourney(walk,camera,boatParts,scene,{departure,landing,beach,route:route.map(p=>p.toArray()),clear});
 boat.boat.position.copy(start);
 walk.onReset=id=>boat.setTravelDestination(id==='photo_03');
 const sunbath=new BeachVisit(walk,camera,scene,beach,departure);
 // One visit per pool. Each locker is on the dry deck inside its entrance.
 const changingDecks=[[-712,-823],[-708.43,-796.18],[-706.67,-779.71],
   [-704.61,-763.44],[-701.55,-753.65],[-699.45,-731.65]];
 // The south houses also have enclosed changing rooms behind the second
 // doors. Their pool-side openings let visitors continue straight ahead.
 const rooms=[null,[-710.39,-802.25],[-708.70,-785.80],[-706.72,-769.55],
   [-695.08,-754.44],[-694.70,-732.21]];
 const routes=pools.map(({x,z,level,layer,half,angle},i):BathhouseRoute=>{
  const [lx,lz]=changingDecks[i], locker=[lx,level,lz],water=[x,-.32,z];
  const {bank,deck}=bridges[i];
  return {id:layer===165?'A':'B',locker,room:rooms[i]??undefined,pool:{half,angle},entrance:deck,shore:[bank[0],collision.height(bank[0],bank[2],3),bank[2]],
    water,stairTop:locker,stairBottom:water,upperY:level,lowerY:0,waterFloorY:water[1],footprint:[]};
 });
 const bath=new Bathing(walk,routes,scene,camera);
 return {boat,sunbath,bath,update(dt:number){boat.update(dt);sunbath.update(dt);bath.update(dt);}};
}
