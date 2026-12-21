// Start Vite first. Optionally pass the local server URL as the first argument.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('/summer.html',process.argv[2]??'http://127.0.0.1:5173').href);
  await page.waitForFunction(()=>window.summer1912,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>window.summer1912.walk.active),false);
  await page.mouse.dblclick(730,640);
  await page.waitForFunction(()=>window.summer1912.walk.active);
  await page.keyboard.down('w');
  await page.waitForFunction(()=>window.summer1912.walk.feet.x>window.summer1912.spawn[0]+.2);
  await page.keyboard.up('w');
  await page.keyboard.press('r');
  const report=await page.evaluate(async()=>{
    const {walk:w,visits,spawn,camera}=window.summer1912;
    const {pools,bridges}=await import('/src/summerAccess.ts');
    const c=w.collision,feet=w.feet;
    const {Ground}=await import('/src/player/collision.ts');
    const land=new Ground(window.summer1912.scene.children.filter(m=>m.userData.walkable&&!m.userData.plankedPlatform));
    let minClearance=Infinity;
    for(const {bank:[x,,z],deck:[X,,Z],trim=0} of bridges){
      const length=Math.hypot(X-x,Z-z),dx=(X-x)/length,dz=(Z-z)/length;
      for(let i=0;i<46;i++)for(const offset of [-1,0,1]){
        const d=trim+(length-trim)*i/45,u=x+dx*d-dz*offset,v=z+dz*d+dx*offset;
        const top=c.deck.height(u,v,2.5),ground=land.height(u,v);
        if(!Number.isFinite(top)||top<=ground)throw Error('Missing or buried plank at '+[u,v]);
        minClearance=Math.min(minClearance,top-ground);
      }
    }
    if(document.body.innerText.includes('Use bathhouse door'))throw Error('Door action shown at spawn');
    if(feet.distanceTo(visits.boat.departure)>25||feet.distanceTo(feet.clone().fromArray(spawn))>.01)
      throw Error('Reset missed the waterfront');
    // Advance with the same supported-footprint and wall checks as WASD.
    function walkTo(x,z){
      const steps=Math.ceil(Math.hypot(x-feet.x,z-feet.z)/.02);
      const dx=(x-feet.x)/steps,dz=(z-feet.z)/steps;
      for(let i=0;i<steps;i++)feet.copy(c.move(feet,dx,dz));
      if(Math.hypot(x-feet.x,z-feet.z)>.06)throw Error('Blocked heading to '+[x,z]+' at '+feet.toArray());
    }
    const bank=[[-726,-821.4],[-724.15,-794.8],[-723,-778.23],[-721,-761.83],[-718,-752.08],[-713,-730.41]];
    const pressB=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB'}));
    const results=[];
    walkTo(-726,-833);
    walkTo(-726,-824);
    for(const [i,{route,phase}] of visits.bath.sessions.entries()){
      const [x,,z]=route.shore,[X,,Z]=route.entrance,[lx,,lz]=route.locker;
      if(i===1)walkTo(-725.8,-810);
      walkTo(...bank[i]);
      walkTo(x,z);
      walkTo(X,Z);
      if(i===0)walkTo(-714.5,-821.16);
      walkTo(lx,lz);
      const pool=pools[i];
      for(const a of [-.9,-.45,0,.45,.9])for(const b of [-.9,-.45,0,.45,.9]){
        const u=pool.x+pool.half*(a*Math.cos(pool.angle)-b*Math.sin(pool.angle));
        const v=pool.z+pool.half*(b*Math.cos(pool.angle)+a*Math.sin(pool.angle));
        if(c.deck.height(u,v,pool.level+.45)>-.1||c.height(u,v,pool.level+.45)>-.1)
          throw Error('Pool covered at '+[u,v]);
      }
      visits.bath.update(0);
      if(phase!=='ready'||!visits.bath.nearLocker)throw Error('Locker missing '+i);
      pressB();pressB();
      if(!w.suspended||Math.hypot(camera.position.x-pool.x,camera.position.z-pool.z)>.01)
        throw Error('Bath missed pool '+i);
      visits.bath.update(3.1);
      pressB();pressB();
      if(w.suspended||visits.bath.sessions[i].phase!=='complete')throw Error('Bath exit failed '+i);
      if(i===0)walkTo(-714.5,-821.16);
      walkTo(X,Z);
      walkTo(x,z);
      walkTo(...bank[i]);
      results.push([route.id,lx,lz]);
    }
    return {spawn,minClearance,completed:results};
  });
  assert.equal(report.completed.length,6);
  assert.deepEqual(errors,[]);
  console.log(report);
} finally { await browser.close(); }
