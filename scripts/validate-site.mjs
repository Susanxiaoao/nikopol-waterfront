import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 const report=await page.evaluate(async()=>{
  const n=window.nikopol,w=n.walk,c=w.collision;
  const travel=(v,target)=>{const start=v.clone();for(let i=1;i<=400;i++){const x=start.x+(target[0]-start.x)*i/400,z=start.z+(target[1]-start.z)*i/400;v.copy(c.move(v,x-v.x,z-v.z));}return Math.hypot(v.x-target[0],v.z-target[1]);};
  const p=w.feet.clone().set(18,c.height(18,-26.4),-26.4);const access=[travel(p,[9.6,-26.4]),travel(p,[1.5,-26.4])];const deckHeight=p.y;
  const returnDistances=[travel(p,[9.6,-26.4]),travel(p,[18,-26.4])];
  const fromSpawn=w.feet.clone();const hillApproach=[travel(fromSpawn,[18,-41.27]),travel(fromSpawn,[18,-26.4])];
  const below=w.feet.clone().set(2,c.height(2,-26,3),-26);const underDeck=c.moveAir(below,0,0,-.01).position.y;
  const ramp=n.scene.getObjectByName('Khersonska_street_grade_ribbon');
  const {Ground}=await import('/src/player/collision.ts');
  const terrainGround=new Ground([n.scene.getObjectByName('Terrain_v09_single_C2_surface')]),rampGround=new Ground([ramp]);
  const offsets=[];for(let x=1;x<=75;x+=2)for(const z of [-6,-8.5,-11.5])offsets.push(rampGround.height(x,z)-terrainGround.height(x,z));
  const rampOffset={min:Math.min(...offsets),max:Math.max(...offsets)};
  return {rampOffset,site:n.siteReport,trees:n.vegetation.userData.trees,access,deckHeight,returnDistances,hillApproach,underDeck,underDeckStart:below.y,rampVertices:ramp.geometry.getAttribute('position').count,boatRouteClear:n.boat.routeClear};
 });
 await page.click('#startWalk');await page.evaluate(()=>{const w=window.nikopol.walk;w.pause();w.feet.copy(window.nikopol.boat.departure);window.nikopol.boat.update(0);});
 await page.click('#boatAction');await page.waitForFunction(()=>window.nikopol.boat.state==='aboard');
 const box=await page.locator('#boatAction').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(500);await page.mouse.up();
 report.delayedClickReturns=await page.evaluate(()=>window.nikopol.boat.state==='shore'&&!window.nikopol.walk.suspended);
 await page.click('#boatAction');await page.keyboard.press('q');report.keyboardReturns=await page.evaluate(()=>window.nikopol.boat.state==='shore');
 await page.click('#exitWalk');await page.click('[data-view="plan"]');await page.screenshot({path:'docs/site-plan.png'});
 await page.evaluate(()=>{const n=window.nikopol;n.camera.position.set(-18,13,-40);n.orbit.target.set(9,4,-25);n.orbit.update();});await page.waitForTimeout(200);await page.screenshot({path:'docs/station-access.png'});
 await page.click('#startWalk');await page.evaluate(()=>{const w=window.nikopol.walk;w.pause();w.feet.copy(w.checkpoint);w.openPhoto();});
 const photos=[];for(let i=1;i<=9;i++){const id='photo_'+String(i).padStart(2,'0');await page.selectOption('#photoSelect',id);await page.waitForFunction(()=>{const image=document.querySelector('dialog img');return image.complete&&image.naturalWidth>0;});photos.push(await page.locator('dialog img').evaluate(i=>({src:i.getAttribute('src'),width:i.naturalWidth})));}
 report.photos=photos;report.errors=errors;console.log(JSON.stringify(report,null,2));await writeFile('docs/site-validation.json',JSON.stringify(report,null,2));
 assert.ok(Math.abs(report.rampOffset.min-.005)<.00001&&Math.abs(report.rampOffset.max-.005)<.00001,'5 mm terrain-conforming ramp');
 assert.ok(report.access.every(d=>d<.1),'station access');assert.ok(report.returnDistances.every(d=>d<.1),'station return');assert.ok(report.hillApproach.every(d=>d<.1),'spawn to connector');assert.ok(Math.abs(report.deckHeight-4.1)<.01);
 assert.ok(report.underDeck<report.underDeckStart+.1,'no teleport through deck');assert.ok(report.delayedClickReturns&&report.keyboardReturns);assert.ok(report.boatRouteClear);assert.deepEqual(errors,[]);
}finally{await browser.close();}
