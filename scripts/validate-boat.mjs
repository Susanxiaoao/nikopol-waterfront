import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
 const report=await page.evaluate(async()=>{
 const n=window.nikopol,w=n.walk,b=n.boat;
 const {Ground}=await import('/src/player/collision.ts');const {loadModel}=await import('/src/scene/model.ts');const loaded=await loadModel(()=>{});
 const terrain=new Ground(loaded.sourceMeshes.filter(m=>m.name==='Terrain_v09_single_C2_surface'));
 const ramp=new Ground(loaded.sourceMeshes.filter(m=>m.name==='Khersonska_street_grade_ribbon'));
 const blockers=loaded.sourceMeshes.filter(m=>![3,13,43,102].includes(m.userData.layerIndex)).filter(m=>{m.geometry.computeBoundingBox();const box=m.geometry.boundingBox;return Array.from({length:201},(_,i)=>b.route.getPointAt(i/200)).some(p=>box.max.y>0&&box.min.y<2&&p.x+3>box.min.x&&p.x-3<box.max.x&&p.z+3>box.min.z&&p.z-3<box.max.z);}).map(m=>m.name);
 const gaps=[];for(let x=1;x<=75;x+=2)for(const z of [-6,-8.5,-11.5])gaps.push(ramp.height(x,z)-terrain.height(x,z));
 w.enter();const deniedStart=b.state;b.board();const farBlocked=b.state==='shore';
 // Walk from the spawn to the station-side approach using production collision.
 const target=b.departure;for(let i=0;i<300;i++){const dx=target.x-w.feet.x,dz=target.z-w.feet.z,l=Math.hypot(dx,dz);if(l<.1)break;w.feet.copy(w.collision.move(w.feet,dx/l*.1,dz/l*.1));}
 const reached=w.feet.distanceTo(target);const before=w.feet.clone();b.board();const boarded=b.state==='aboard'&&w.suspended;
 b.update(b.durationSeconds/2);const midway=b.progress>0&&b.progress<1;const cameraFinite=n.camera.position.toArray().every(Number.isFinite);
 b.update(b.durationSeconds/2);const arrived=b.state==='arrived';b.disembark();const restored=w.feet.distanceTo(before)<1e-6&&!w.suspended&&b.state==='shore';
 b.board();b.disembark();const cancelled=b.state==='shore'&&!w.suspended;
 return {blockers,routeClear:b.routeClear,farBlocked,reached,boarded,midway,cameraFinite,arrived,restored,cancelled,rampMinusTerrain:{min:Math.min(...gaps),max:Math.max(...gaps),samples:gaps.length},departure:target.toArray(),deniedStart};});
 await page.evaluate(()=>{window.nikopol.boat.board();window.nikopol.boat.update(12);});await page.screenshot({path:'docs/boat-journey.png'});
 report.errors=errors;console.log(JSON.stringify(report,null,2));await writeFile('docs/boat-validation.json',JSON.stringify(report,null,2));
 if(['routeClear','farBlocked','boarded','midway','cameraFinite','arrived','restored','cancelled'].some(k=>!report[k])||errors.length)process.exitCode=1;
} finally {await browser.close();}
