import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});await page.click('#startWalk');
 await page.evaluate(()=>{const w=window.nikopol.walk;w.pause();Object.defineProperty(w,'locked',{configurable:true,get:()=>true});});
 const report=[];
 for(let i=0;i<9;i++){
  const item=await page.evaluate(i=>{
   const w=window.nikopol.walk;w.selectedStop=i;w.reset();const stop=w.stops[i],spawn=w.feet.clone();
   const spawnValid=w.collision.canStand(spawn.x,spawn.z,spawn.y),pointValid=w.collision.canStand(stop.position.x,stop.position.z,stop.position.y);
   w.keys.add('KeyW');for(let j=0;j<600&&!w.photoOpen;j++)w.update(1/60);w.keys.clear();
   return {id:stop.config.photoId,spawnValid,pointValid,opened:w.photoOpen,selected:document.querySelector('#photoSelect').value,distance:spawn.distanceTo(w.feet),feet:w.feet.toArray()};
  },i);
  console.log(item);report.push(item);assert.ok(item.spawnValid&&item.pointValid,`${item.id} supported`);assert.ok(item.opened&&item.selected===item.id,`${item.id} automatic correct photo`);
  await page.waitForFunction(()=>{const img=document.querySelector('dialog img');return img.complete&&img.naturalWidth>0;});
  await page.click('#closePhoto');await page.waitForTimeout(50);
  assert.ok(await page.evaluate(()=>{const w=window.nikopol.walk;for(let j=0;j<180;j++)w.update(1/60);return !w.photoOpen;}),'no immediate reopen');
  const revisit=await page.evaluate(i=>{const w=window.nikopol.walk,stop=w.stops[i];w.keys.add('KeyS');for(let j=0;j<600&&w.feet.distanceTo(stop.position)<stop.config.exitRadius+.3;j++)w.update(1/60);w.keys.clear();const left=w.feet.distanceTo(stop.position)>=stop.config.exitRadius;w.keys.add('KeyW');for(let j=0;j<600&&!w.photoOpen;j++)w.update(1/60);w.keys.clear();return {left,opened:w.photoOpen,selected:document.querySelector('#photoSelect').value};},i);
  assert.ok(revisit.left&&revisit.opened&&revisit.selected===item.id,'leaving and returning rearms only this stop');await page.click('#closePhoto');await page.waitForTimeout(50);

 }
 await page.selectOption('#photoStopSelect','0');await page.click('#visitPhotoStop');assert.equal(await page.evaluate(()=>window.nikopol.walk.selectedStop),0);await page.keyboard.press('Escape');await page.screenshot({path:'docs/all-photo-stops.png'});
 assert.deepEqual(errors,[]);await writeFile('docs/photo-stops-validation.json',JSON.stringify({stops:report,errors},null,2));
}finally{await browser.close();}
