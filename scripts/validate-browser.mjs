import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 const result=await page.evaluate(()=>{const n=window.nikopol,w=n.walk,c=w.collision;const checks={};
  checks.oneCurrentTerrain=n.manifest.objects.filter(x=>x.name==='Terrain_v09_single_C2_surface').length===1;
  checks.noExcludedLayers=n.manifest.objects.every(x=>![0,1,2,16,17,18,35,36,37,38,39,40,41,42].includes(x.layerIndex));
  checks.safeSpawn=c.canStand(w.feet.x,w.feet.z,w.feet.y);checks.spawnGrounded=Math.abs(w.feet.y-c.height(w.feet.x,w.feet.z))<1e-5;
  // Verify continuous ascent along the actual two source-derived stair collision slopes.
  const flights=[[[.4,.75,-38],[14.4666666667,5.0625,-42.7916666667]],[[16.4,5.25,-43],[28.55,9.3708333333,-47.7916666667]]];
  const traversals=flights.map(([a,b])=>{const v=w.feet.clone().set(...a);for(let i=1;i<=200;i++){const x=a[0]+(b[0]-a[0])*i/200,z=a[2]+(b[2]-a[2])*i/200;v.copy(c.move(v,x-v.x,z-v.z));}return {distanceToEnd:Math.hypot(v.x-b[0],v.z-b[2]),height:v.y,expected:b[1]};});
  checks.stairAscent=traversals.every(t=>t.distanceToEnd<.15&&Math.abs(t.height-t.expected)<.05);
  const down=flights.map(([a,b])=>{const v=w.feet.clone().set(...b);for(let i=1;i<=200;i++){const x=b[0]+(a[0]-b[0])*i/200,z=b[2]+(a[2]-b[2])*i/200;v.copy(c.move(v,x-v.x,z-v.z));}return Math.hypot(v.x-a[0],v.z-a[2]);});checks.stairDescent=down.every(d=>d<.15);
  const ramp=w.feet.clone().set(1,c.height(1,-8.5),-8.5);for(let i=1;i<=740;i++){const x=1+i*.1;ramp.copy(c.move(ramp,x-ramp.x,0));}const rampReachedX=ramp.x;
  const water=c.move(w.feet.clone().set(-1,c.height(-1,-40),-40),-20,0);checks.boundedMovement=water.x>=-2;
  const hospital=n.manifest.objects.find(x=>x.name.includes('Hospital')&&x.name.includes('wall'));checks.photoOutsideSpawn=!w.nearPhoto;
  return {checks,traversals,stairDescentDistances:down,rampReachedX,spawn:w.feet.toArray(),loadMs:n.loadMs,objects:n.manifest.objects.length,drawCalls:n.renderer.info.render.calls,triangles:n.renderer.info.render.triangles,userAgent:navigator.userAgent};
 });
 await page.screenshot({path:'docs/inspection-bank.png'});
 await page.click('[data-view="ramp"]');await page.screenshot({path:'docs/inspection-ramp.png'});
 await page.click('[data-view="plan"]');await page.click('#diagnostics summary');await page.check('#terrainOnly');await page.screenshot({path:'docs/inspection-trims.png'});
 await page.click('[data-view="bank"]');await page.click('#startWalk');await page.waitForFunction(()=>window.nikopol.walk.active);
 await page.screenshot({path:'docs/walk-slice.png'});
 // Native pointer lock is supported in headless Chrome on some hosts; record rather than fabricate it.
 await page.waitForTimeout(250);result.pointerLock=await page.evaluate(()=>window.nikopol.walk.locked);
 // Headless Chrome may refuse pointer capture. Simulate only that gate, while exercising real keyboard input, collision and checkpoint updates.
 result.checkpointInputMode=result.pointerLock?'native pointer lock':'simulated pointer-lock gate; actual keyboard events and movement';
 if(!result.pointerLock)await page.evaluate(()=>Object.defineProperty(window.nikopol.walk,'locked',{configurable:true,get:()=>true}));
 result.noPhotoAtSpawn=await page.locator('dialog').evaluate(d=>!d.open);
 await page.keyboard.down('w');
 result.checkpointApproach=await page.evaluate(()=>{const w=window.nikopol.walk,start=w.feet.clone();for(let i=0;i<300&&!document.querySelector('dialog').open;i++)w.update(1/60);return {opened:document.querySelector('dialog').open,distanceWalked:start.distanceTo(w.feet),distanceToCheckpoint:w.checkpointDistance};});
 await page.keyboard.up('w');
 if(!result.checkpointApproach.opened)throw new Error('Walking toward checkpoint did not automatically open its photograph: '+JSON.stringify(result.checkpointApproach));
 await page.waitForFunction(()=>document.querySelector('dialog').open);result.photoOpens=true;
 result.photoImageLoaded=await page.locator('dialog img').evaluate(i=>i.complete&&i.naturalWidth===1874);
 await page.screenshot({path:'docs/photo-checkpoint.png'});await page.click('#closePhoto');
 result.photoCloses=await page.locator('dialog').evaluate(d=>!d.open);
 result.noImmediateReopen=await page.evaluate(()=>{for(let i=0;i<600;i++)window.nikopol.walk.update(1/60);return !document.querySelector('dialog').open;});
 if(result.pointerLock)await page.click('#resumeWalk');
 await page.keyboard.down('s');
 result.leftCheckpoint=await page.evaluate(()=>{const w=window.nikopol.walk;for(let i=0;i<300&&w.checkpointDistance<6.2;i++)w.update(1/60);return w.checkpointDistance>=6.2&&!document.querySelector('dialog').open;});
 await page.keyboard.up('s');
 await page.keyboard.down('w');
 result.returnOpensPhoto=await page.evaluate(()=>{const w=window.nikopol.walk;for(let i=0;i<300&&!document.querySelector('dialog').open;i++)w.update(1/60);return document.querySelector('dialog').open;});
 await page.keyboard.up('w');
 await page.click('#continuePhoto');result.continueClosesPhoto=await page.locator('dialog').evaluate(d=>!d.open);
 result.proximityGuards=await page.evaluate(async()=>{const {ProximityTrigger}=await import('/src/interactions/proximity.ts');const t=new ProximityTrigger(4,6,.35,2);t.reset(8);let paused=false;for(let i=0;i<60;i++)paused ||=t.update(3,1/60,false);let opens=0;for(let i=0;i<60;i++)opens+=Number(t.update(3,1/60,true));let repeat=false;for(let i=0;i<600;i++)repeat ||=t.update(4.1,1/60,true);for(let i=0;i<60;i++)repeat ||=t.update(3.9,1/60,true);t.update(6.2,.1,true);let returned=false;for(let i=0;i<60;i++)returned ||=t.update(3,1/60,true);return {noOpenWhilePaused:!paused,oneOpeningPerVisit:opens===1,noBoundaryJitterReopen:!repeat,rearmsAfterLeaving:returned};});
 if(!result.pointerLock)await page.evaluate(()=>delete window.nikopol.walk.locked);
 await page.click('#resetWalk');result.resetSafe=await page.evaluate(()=>{const w=window.nikopol.walk;return w.collision.canStand(w.feet.x,w.feet.z,w.feet.y);});
 await page.click('#exitWalk');result.inspectionRestored=await page.evaluate(()=>!window.nikopol.walk.active&&window.nikopol.orbit.enabled);
 const failurePage=await browser.newPage();await failurePage.route('**/assets/models/waterfront.json',r=>r.fulfill({status:404,body:'missing'}));await failurePage.goto('http://127.0.0.1:5173');await failurePage.waitForFunction(()=>document.querySelector('#status')?.textContent?.includes('Import failed:'));result.importErrorFeedback=await failurePage.locator('#status').textContent();await failurePage.close();
 result.frameTiming=await page.evaluate(async()=>{const timings=[];let previous=performance.now();for(let i=0;i<45;i++){await new Promise(r=>requestAnimationFrame(r));const now=performance.now();if(i>4)timings.push(now-previous);previous=now;}timings.sort((a,b)=>a-b);return {medianMs:timings[Math.floor(timings.length/2)],p95Ms:timings[Math.floor(timings.length*.95)],samples:timings.length,scope:'Local headless Chrome; not a presentation-hardware benchmark'};});
 result.errors=errors;console.log(JSON.stringify(result,null,2));await writeFile('docs/browser-validation.json',JSON.stringify(result,null,2));
 if(Object.values(result.checks).some(v=>!v)||Object.values(result.proximityGuards).some(v=>!v)||errors.length||!result.photoImageLoaded||!result.noImmediateReopen||!result.leftCheckpoint||!result.returnOpensPhoto||!result.continueClosesPhoto)process.exitCode=1;
}finally{await browser.close();}
