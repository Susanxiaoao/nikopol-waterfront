import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 await page.click('#startWalk');
 // Headless Chrome refuses native capture here. Mock the browser's capture API only;
 // drive real keyboard/button events through the production handlers.
 await page.evaluate(()=>{
  const w=window.nikopol.walk,b=window.nikopol.boat;w.feet.copy(b.departure);
  window.testCaptured=true;window.testReleaseCount=0;
  Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>window.testCaptured?document.querySelector('#scene'):null});
  document.exitPointerLock=()=>{window.testCaptured=false;window.testReleaseCount++;document.dispatchEvent(new Event('pointerlockchange'));};
  b.update(0);
 });
 await page.keyboard.press('f');
 assert.equal(await page.evaluate(()=>window.nikopol.boat.state),'aboard');
 assert.equal(await page.evaluate(()=>window.testCaptured),false);
 assert.equal(await page.evaluate(()=>window.nikopol.walk.suspended),true);
 await page.click('#boatAction');
 assert.equal(await page.evaluate(()=>window.nikopol.boat.state),'shore');
 await page.evaluate(()=>{window.testCaptured=true;});
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>window.testCaptured),false);
 await page.click('#boatAction');
 assert.equal(await page.evaluate(()=>window.nikopol.boat.state),'aboard');
 await page.click('#boatAction');
 await page.evaluate(()=>{const w=window.nikopol.walk;w.reset();window.testCaptured=true;});
 await page.keyboard.press('f');
 assert.equal(await page.evaluate(()=>window.nikopol.boat.state),'shore');
 console.log('PASS: F boards nearby and releases capture; Escape releases capture then click boards; early return works; F cannot board from outside range. Capture API simulated; native desktop capture requires manual playtest.');
}finally{await browser.close();}
