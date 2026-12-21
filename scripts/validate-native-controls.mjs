import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:false});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});await page.bringToFront();
 await page.click('#startWalk');await page.waitForTimeout(500);
 const result={nativeCaptured:await page.evaluate(()=>window.nikopol.walk.locked)};
 if(!result.nativeCaptured){result.limitation='Visible automated Chrome also declined native pointer capture; native interaction remains a manual check.';}
 else{
  await page.evaluate(()=>{window.nikopol.walk.feet.copy(window.nikopol.boat.departure);});
  await page.keyboard.press('f');await page.waitForFunction(()=>window.nikopol.boat.state==='aboard'&&!document.pointerLockElement);
  result.keyboardBoardReleases=true;
  await page.locator('#boatAction').click({delay:500});await page.waitForTimeout(500);
  result.clickReturns=await page.evaluate(()=>window.nikopol.boat.state==='shore'&&!window.nikopol.walk.suspended);
  result.returnCaptures=await page.evaluate(()=>window.nikopol.walk.locked);
  if(!result.returnCaptures)await page.click('#resumeWalk');
  await page.keyboard.press('f');await page.waitForFunction(()=>window.nikopol.boat.state==='aboard');await page.keyboard.press('q');
  result.qReturns=await page.evaluate(()=>window.nikopol.boat.state==='shore');assert.ok(result.clickReturns&&result.qReturns);
  await page.keyboard.press('f');await page.waitForFunction(()=>window.nikopol.boat.state==='aboard');
  await page.evaluate(()=>window.nikopol.boat.update(24));await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.nikopol.boat.state==='island'&&window.nikopol.walk.locked&&!window.nikopol.walk.suspended);
  result.islandLandingCaptures=true;
  await page.evaluate(()=>{const n=window.nikopol;n.walk.feet.copy(n.beach.position);});await page.keyboard.press('t');
  await page.waitForFunction(()=>window.nikopol.beach.resting&&!window.nikopol.walk.locked);result.sunbatheReleases=true;
  await page.keyboard.press('t');await page.waitForFunction(()=>!window.nikopol.beach.resting&&window.nikopol.walk.locked);result.standCaptures=true;
  await page.evaluate(()=>{const n=window.nikopol;n.walk.feet.copy(n.boat.landing);});await page.keyboard.press('f');
  await page.waitForFunction(()=>window.nikopol.boat.leg==='return'&&window.nikopol.boat.state==='aboard');
  await page.evaluate(()=>window.nikopol.boat.update(24));await page.keyboard.press('f');
  await page.waitForFunction(()=>window.nikopol.boat.state==='shore'&&window.nikopol.walk.locked);result.returnLandingCaptures=true;

 }
 console.log(result);await writeFile('docs/native-controls-validation.json',JSON.stringify(result,null,2));
}finally{await browser.close();}
