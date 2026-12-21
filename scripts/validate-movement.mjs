import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 const result=await page.evaluate(async()=>{
  const w=window.nikopol.walk;w.enter();w.pause();let capture=false;
  Object.defineProperty(w,'locked',{configurable:true,get:()=>capture});
  const key=(code,type='keydown',repeat=false)=>dispatchEvent(new KeyboardEvent(type,{code,repeat,bubbles:true}));
  const setup=()=>{w.reset();w.feet.set(30,w.collision.height(30,-8.5),-8.5);w.yaw=-Math.PI/2;capture=true;};
  const advance=(seconds)=>{for(let i=0;i<Math.round(seconds*120);i++)w.update(1/120);};
  setup();key('KeyW');advance(.5);const walkDistance=w.feet.x-30;
  setup();key('KeyW');key('ShiftLeft');advance(.5);const runDistance=w.feet.x-30;
  key('ShiftLeft','keyup');const x=w.feet.x;advance(.5);const releasedDistance=w.feet.x-x;
  setup();const base=w.feet.y;key('Space');let peak=base;
  for(let i=0;i<150;i++){if(i===20){key('Space','keyup');key('Space');}key('Space','keydown',true);w.update(1/120);peak=Math.max(peak,w.feet.y);}
  const landed=w.grounded&&Math.abs(w.feet.y-base)<1e-5;
  const noHeldBunnyHop=w.grounded;
  key('Space','keyup');key('Space');advance(.1);const y=w.feet.y;capture=false;w.pause();advance(.5);const pauseFreezes=w.feet.y===y;
  capture=true;advance(1);const resumesLanding=w.grounded;
  key('Space','keyup');key('Space');advance(.1);w.reset();const resetGrounds=w.grounded&&w.feet.y===w.collision.height(w.feet.x,w.feet.z);
  setup();w.feet.copy(window.nikopol.boat.departure);key('Space');window.nikopol.boat.board();const noBoardInAir=window.nikopol.boat.state==='shore';
  setup();w.feet.set(77,w.collision.height(77,-8.5),-8.5);key('ShiftLeft');key('KeyW');key('Space');advance(1);const bounded=w.feet.x<=78&&w.grounded;
  // Synthetic wall/ceiling fixtures test body collision without relying on a particular source building.
  const THREE=await import('/node_modules/three/build/three.module.js');const {Collision}=await import('/src/player/collision.ts');
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20));floor.geometry.rotateX(-Math.PI/2);floor.geometry.translate(5,1,-10);floor.name='Terrain_v09_single_C2_surface';
  const wall=new THREE.Mesh(new THREE.BoxGeometry(.3,5,10));wall.geometry.translate(4,3,-10);wall.userData.layerIndex=4;
  const roof=new THREE.Mesh(new THREE.BoxGeometry(3,1,3));roof.geometry.translate(1,4,-10);roof.userData.layerIndex=4;
  const c=new Collision([floor,wall,roof],[]);let p=new THREE.Vector3(3,1.3,-10);for(let i=0;i<30;i++)p=c.moveAir(p,.05,0,0).position;
  const wallBlocks=p.x<3.6;const ceilingBlocks=c.moveAir(new THREE.Vector3(1,1.8,-10),0,0,.1).hitCeiling;
  capture=false;delete w.locked;w.exit();
  return {walkDistance,runDistance,releasedDistance,jumpHeight:peak-base,landed,noHeldBunnyHop,pauseFreezes,resumesLanding,resetGrounds,noBoardInAir,bounded,wallBlocks,ceilingBlocks};
 });
 assert.ok(Math.abs(result.runDistance/result.walkDistance-2)<.01);assert.ok(Math.abs(result.releasedDistance-result.walkDistance)<.01);
 assert.ok(result.jumpHeight>.75&&result.jumpHeight<.9);
 for(const [k,v]of Object.entries(result))if(typeof v==='boolean')assert.ok(v,k);
 assert.deepEqual(errors,[]);result.capture='Simulated pointer-lock gate; production keyboard handlers, movement and collision';
 await writeFile('docs/movement-validation.json',JSON.stringify(result,null,2));console.log(result);
}finally{await browser.close();}
