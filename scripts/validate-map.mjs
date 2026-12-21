import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 await page.click('#compareMap');await page.locator('#mapReview').waitFor({state:'visible'});
 assert.equal(await page.locator('#mapReview image').getAttribute('href'),'/assets/reference/map.png');
 assert.equal((await page.request.get('http://127.0.0.1:5173/assets/reference/map.png')).status(),200);
 const report=await page.evaluate(()=>({accepted:window.nikopol.siteReport.traceAccepted.length,skipped:window.nikopol.siteReport.traceSkipped.length,trees:window.nikopol.vegetation.userData.trees,red:document.querySelectorAll('[data-layer=houses]').length,green:document.querySelectorAll('[data-layer=trees]').length}));
 const traces=JSON.parse(await readFile('src/data/map-traces.json','utf8'));
 report.geometry=await page.evaluate(traces=>{
  const area=ring=>Math.abs(ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
  let checked=0,maxRelativeError=0;
  window.nikopol.scene.traverse(mesh=>{
   if(!mesh.geometry)return;
   const ranges=mesh.userData.ranges??[];
   for(const range of ranges){if(!range.entry.name.startsWith('Map_roof_'))continue;
    const trace=traces.buildings.find(t=>t.id===range.entry.traceId),p=mesh.geometry.attributes.position,index=mesh.geometry.index;
    let projected=0;
    for(let f=range.first;f<range.last;f++){const a=index.getX(f*3),b=index.getX(f*3+1),c=index.getX(f*3+2);projected+=Math.abs((p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)))/2;}
    const expected=(area(trace.outline)-trace.holes.reduce((sum,h)=>sum+area(h),0))*.64;
    maxRelativeError=Math.max(maxRelativeError,Math.abs(projected/2-expected)/expected);checked++;
   }
  });return {checked,maxRelativeError};
 },traces);
 assert.equal(report.geometry.checked,report.accepted);assert.ok(report.geometry.maxRelativeError<.001,'rendered roofs preserve traced polygon area and holes');
 assert.equal(report.accepted+report.skipped,319);assert.equal(report.red,report.accepted);assert.equal(report.green,report.trees);assert.ok(report.accepted>37);
 await page.locator('[data-toggle=houses]').uncheck();assert.equal(await page.locator('[data-layer=houses]').first().evaluate(e=>getComputedStyle(e).display),'none');await page.locator('[data-toggle=houses]').check();
 await page.screenshot({path:'docs/map-comparison.png'});await page.click('#closeMap');await page.locator('#mapReview').waitFor({state:'detached'});
 await page.click('[data-view=plan]');await page.waitForTimeout(300);await page.screenshot({path:'docs/map-traced-scene.png'});
 assert.deepEqual(errors,[]);report.errors=errors;await writeFile('docs/map-validation.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();}
