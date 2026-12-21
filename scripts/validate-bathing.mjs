import {chromium} from '@playwright/test';import assert from 'node:assert/strict';import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome'});
try{const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:5173');await page.waitForFunction(()=>window.nikopol,{timeout:60000});
await page.click('#startWalk');await page.evaluate(()=>{const w=window.nikopol.walk;w.pause();Object.defineProperty(w,'locked',{configurable:true,get:()=>true});});
const report=await page.evaluate(()=>{
 const n=window.nikopol,c=n.walk.collision;
 return n.bathhouses.map(b=>{
  const east=b.entrance[0]+.2,north=b.footprint[0][1],z=b.entrance[2],v=n.walk.feet.clone();
  const go=(x,z)=>{for(let i=0;i<2500;i++){const dx=x-v.x,dz=z-v.z,d=Math.hypot(dx,dz);if(d<.015)break;v.copy(c.move(v,dx/d*Math.min(.035,d),dz/d*Math.min(.035,d)));}return {target:[x,z],actual:v.toArray(),error:Math.hypot(x-v.x,z-v.z)};};
  const approach=b.id==='B'?[go(18,-12),go(33,-12),go(33,z),go(b.shore[0],z)]:[go(18,v.z),go(18,z),go(b.shore[0],z)];
  const targets=[[east-1.1,z],[b.locker[0],b.locker[2]],[east-4.3,b.locker[2]],[east-4.3,north-.6],[b.stairTop[0],north-.6],[b.stairTop[0],b.stairTop[2]],[b.stairBottom[0],b.stairBottom[2]],[b.water[0],b.water[2]]];
  const route=targets.map(t=>go(...t)),returnRoute=targets.slice(0,-1).reverse().concat([[east-1.1,z],[b.shore[0],z]]).map(t=>go(...t));
  return {id:b.id,approach,route,returnRoute};
 });
});console.log(JSON.stringify(report,null,2));await writeFile('docs/bathing-validation.json',JSON.stringify({report,errors},null,2));for(const b of report){assert.ok(b.approach.every(p=>p.error<.1),b.id+' spawn to upper bridge');assert.ok(b.route.every(p=>p.error<.1),b.id+' entry/stairs/water');assert.ok(b.returnRoute.every(p=>p.error<.1),b.id+' return');}assert.deepEqual(errors,[]);
const activities=[];
for(let i=0;i<2;i++){
 await page.evaluate(i=>{const n=window.nikopol,w=n.walk;w.feet.fromArray(n.bathhouses[i].locker);w.grounded=true;n.bathing.update(0);},i);
 await page.keyboard.press('b');assert.equal(await page.evaluate(i=>window.nikopol.bathing.sessions[i].phase,i),'stored');
 await page.evaluate(i=>{const n=window.nikopol;n.walk.feet.fromArray(n.bathhouses[i].water);for(let j=0;j<240;j++)n.bathing.update(1/60);},i);
 assert.equal(await page.evaluate(i=>window.nikopol.bathing.sessions[i].phase,i),'bathed');assert.ok(await page.evaluate(()=>window.nikopol.walk.wading));
 await page.evaluate(i=>{const n=window.nikopol;n.walk.feet.fromArray(n.bathhouses[i].locker);n.bathing.update(0);},i);await page.keyboard.press('b');
 const phase=await page.evaluate(i=>window.nikopol.bathing.sessions[i].phase,i);assert.equal(phase,'complete');activities.push({id:i===0?'A':'B',phase});
}
await writeFile('docs/bathing-validation.json',JSON.stringify({report,activities,errors},null,2));
await page.evaluate(()=>window.nikopol.walk.exit());
await page.evaluate(()=>{const n=window.nikopol;n.camera.position.set(-42,15,-16);n.orbit.target.set(-17,2,-34);n.orbit.update();});await page.waitForTimeout(200);await page.screenshot({path:'docs/bathhouse-two-levels.png'});
}finally{await browser.close();}
