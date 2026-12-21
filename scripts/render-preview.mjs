import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try {
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});await page.waitForTimeout(1500);
 await page.screenshot({path:'docs/render-bank.png'});
 const clean=await page.addStyleTag({content:'header,aside,footer,#diagnostics,#interaction{display:none!important}'});await page.screenshot({path:'docs/render-bank-clean.png'});await clean.evaluate(e=>e.remove());
 await page.click('[data-view="ramp"]');await page.waitForTimeout(500);await page.screenshot({path:'docs/render-ramp.png'});
 const result=await page.evaluate(()=>{const n=window.nikopol;return {vegetation:n.vegetation.userData,drawCalls:n.renderer.info.render.calls,triangles:n.renderer.info.render.triangles,sourceObjects:n.manifest.objects.length};});
 await page.click('#diagnostics summary');await page.check('#terrainOnly');result.isolationHidesVegetation=await page.evaluate(()=>!window.nikopol.vegetation.visible);
 await page.uncheck('#terrainOnly');await page.uncheck('#vegetation');result.vegetationToggleWorks=await page.evaluate(()=>!window.nikopol.vegetation.visible);
 await page.check('#vegetation');
 result.frameTiming=await page.evaluate(async()=>{const samples=[];let previous=performance.now();for(let i=0;i<45;i++){await new Promise(r=>requestAnimationFrame(r));const now=performance.now();if(i>4)samples.push(now-previous);previous=now;}samples.sort((a,b)=>a-b);return {medianMs:samples[20],p95Ms:samples[38],samples:40,scope:'Local headless Chrome, ramp view, vegetation enabled'};});
 result.errors=errors;await writeFile('docs/render-validation.json',JSON.stringify(result,null,2));console.log(result);if(errors.length)process.exitCode=1;
}finally{await browser.close();}
