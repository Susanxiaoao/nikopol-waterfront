import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:90000});
 const result=await page.evaluate(()=>{
  const n=window.nikopol,w=n.walk,b=n.boat,beach=n.beach;
  // Production collision, with controlled pointer-lock gate for headless input.
  w.enter();Object.defineProperty(w,'locked',{configurable:true,get:()=>false});
  const walkTo=(x,z)=>{for(let i=0;i<20000;i++){const dx=x-w.feet.x,dz=z-w.feet.z,d=Math.hypot(dx,dz);if(d<.025)break;const old=w.feet.clone();w.feet.copy(w.collision.move(w.feet,dx/d*Math.min(d,.08),dz/d*Math.min(d,.08)));if(old.distanceTo(w.feet)<1e-8)break;}return Math.hypot(w.feet.x-x,w.feet.z-z);};
  b.board();const farBlocked=b.state==='shore';const stationApproach=walkTo(b.departure.x,b.departure.z),station=w.feet.clone();b.board();const boarded=b.state==='aboard'&&w.suspended;
  b.update(12);const halfTime=b.progress;const halfwayCamera=n.camera.position.toArray();b.update(12);const arrived=b.state==='arrived'&&b.leg==='outbound';
  b.land();const landed=b.state==='island'&&!w.suspended&&w.collision.canStand(w.feet.x,w.feet.z,w.feet.y);
  const landingFeet=w.feet.toArray();const route=[[-245,-22],[-270,-22],[-280,10]].map(([x,z])=>({target:[x,z],error:walkTo(x,z)}));
  Object.defineProperty(w,'locked',{configurable:true,get:()=>true});dispatchEvent(new KeyboardEvent('keydown',{code:'KeyT'}));const sunbathing=beach.resting&&w.suspended;beach.update(5);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyT'}));const stood=!beach.resting&&!w.suspended;
  route.push({target:[-300,-22],error:walkTo(-300,-22)});for(let i=0;i<40;i++)w.update(.02);const islandPhoto=w.photoOpen;
  const image=document.querySelector('dialog[open] img')?.getAttribute('src');document.querySelector('dialog[open]')?.close();
  Object.defineProperty(w,'locked',{configurable:true,get:()=>false});
  route.push({target:[-245,-22],error:walkTo(-245,-22)});b.board();const returnBoarded=b.state==='aboard'&&b.leg==='return';b.update(24);const returnArrived=b.state==='arrived'&&b.leg==='return';b.disembark();const stationRestored=w.feet.distanceTo(station)<1e-6&&!w.suspended;
  b.board();b.update(4);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ'}));const emergencyReturn=b.state==='shore'&&!w.suspended&&w.feet.distanceTo(station)<1e-6;
  const vegetation=n.vegetation.userData.island,c=vegetation.clearBeach;const beachClear=vegetation.positions.every(([x,,z])=>!(x>c.minX-.8&&x<c.maxX+.8&&z>c.minZ-.8&&z<c.maxZ+.8));
  const seaBlocked=!w.collision.canStand(-150,-22,w.collision.height(-150,-22));
  b.board();b.update(12);b.paused=true;
  return {routeClear:b.routeClear,durationSeconds:b.durationSeconds,farBlocked,stationApproach,boarded,halfTime,halfwayCamera,arrived,landed,landingFeet,route,sunbathing,stood,islandPhoto,image,returnBoarded,returnArrived,stationRestored,emergencyReturn,beachClear,vegetationCount:vegetation.positions.length,seaBlocked};
 });
 await page.waitForTimeout(250);result.mapVisible=await page.locator('#journeyMap').isVisible();result.mapPosition=await page.locator('#journeyMap').getAttribute('data-position');
 await page.screenshot({path:'docs/island-crossing-map.png'});
 await page.evaluate(()=>{const n=window.nikopol;n.boat.paused=false;n.boat.update(24);n.boat.land();n.camera.position.set(-265,8,36);n.camera.lookAt(-300,0,-30);});await page.waitForTimeout(200);await page.screenshot({path:'docs/orlov-beach-visit.png'});
 result.errors=errors;await writeFile('docs/island-journey-validation.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
 for(const key of ['routeClear','farBlocked','boarded','arrived','landed','sunbathing','stood','islandPhoto','returnBoarded','returnArrived','stationRestored','emergencyReturn','beachClear','seaBlocked','mapVisible'])assert.equal(result[key],true,key);
 assert.equal(result.durationSeconds,24);assert.equal(result.halfTime,.5);assert.ok(result.stationApproach<.1);assert.ok(result.route.every(r=>r.error<.1));assert.ok(result.vegetationCount>0);assert.equal(result.image,'/assets/photos/335723.jpg');assert.deepEqual(errors,[]);
} finally {await browser.close();}
