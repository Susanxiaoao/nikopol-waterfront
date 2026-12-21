import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 await page.waitForFunction(()=>[...document.querySelectorAll('#photoGallery img')].every(i=>i.complete&&i.naturalWidth>0));
 const result=await page.evaluate(()=>{const n=window.nikopol;let pointLights=0;n.scene.traverse(o=>{if(o.isPointLight)pointLights++;});return {pointLights,bufferPixels:n.renderer.domElement.width*n.renderer.domElement.height,previews:[...document.querySelectorAll('#photoGallery img')].map(i=>({url:i.getAttribute('src'),width:i.naturalWidth,height:i.naturalHeight}))};});
 assert.equal(result.pointLights,0);assert.ok(result.bufferPixels<=2_000_000);assert.equal(result.previews.length,9);assert.ok(result.previews.every(i=>i.url.includes('/thumbnails/')&&i.width<=240&&i.height<=160));
 const button=page.locator('#photoGallery button:visible').first();const id=await button.getAttribute('data-photo-id');await button.click();
 await page.waitForFunction(()=>{const image=document.querySelector('dialog[open] img');return image?.complete&&image.naturalWidth>0;});
 result.openedPhoto=await page.locator('dialog[open] img').getAttribute('src');assert.ok(!result.openedPhoto.includes('thumbnails'));result.clickedPhotoId=id;
 await page.evaluate(()=>document.querySelector('dialog[open]').close());
 await page.click('#bathhouseView');await page.waitForTimeout(600);await page.screenshot({path:'docs/bathhouses-optimized.png'});
 await page.setViewportSize({width:1920,height:1080});await page.waitForFunction(()=>window.nikopol.camera.aspect===1920/1080);result.resizedPixels=await page.evaluate(()=>{const c=window.nikopol.renderer.domElement;return c.width*c.height;});assert.ok(result.resizedPixels<=2_000_000);
 result.errors=errors;assert.deepEqual(errors,[]);await writeFile('docs/performance-validation.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
} finally {await browser.close();}
