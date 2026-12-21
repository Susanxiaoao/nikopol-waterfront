// Run against the Vite server. All changes of location go through the game UI.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:960,height:620}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('/summer.html',process.argv[2]??'http://127.0.0.1:5173').href);
  await page.waitForFunction(()=>window.summer1912,null,{timeout:90000});
  const ids=await page.evaluate(()=>window.summer1912.walk.stops.map(s=>s.config.photoId));
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const browse=async id=>{
    await page.locator('#photoSelect').selectOption(id);
    assert.ok(await page.evaluate(id=>{
      const {camera,walk}=window.summer1912;
      const stop=walk.stops.find(s=>s.config.photoId===id);
      return camera.position.equals(stop.position) && document.querySelector('#checkpointEvidence').textContent===stop.config.notes;
    },id),'Incorrect preview for '+id);
  };
  async function openStop(id){
    await page.evaluate(()=>document.exitPointerLock());
    await page.waitForFunction(()=>!document.pointerLockElement);
    await page.locator('#photoStopSelect').selectOption(String(ids.indexOf(id)));
    await page.locator('#visitPhotoStop').click();
    assert.equal(await page.locator('#photoSelect').inputValue(),id);
  }
  async function checkPosition(id){
    // Allow the asynchronous dialog close and walking frames to run. A stale
    // camera restoration or an immediate new photo trigger should fail here.
    await settle();
    const state=await page.evaluate(id=>{
      const {walk:w,camera,visits:{boat},views}=window.summer1912;
      const stop=w.stops.find(s=>s.config.photoId===id);
      const {x,y,z}=w.feet;
      const forward=camera.getWorldDirection(w.feet.clone());
      return {
        walking:w.active&&!w.suspended&&!w.photoOpen&&w.grounded&&w.collision.canStand(x,z,y),
        camera:Math.hypot(camera.position.x-x,camera.position.z-z)<.001 &&
          forward.dot(w.feet.clone().fromArray(views[id][1]).normalize())>.999,
        atStop:id==='photo_02'?boat.near:Math.hypot(x-stop.position.x,z-stop.position.z)<=3,
        boat:boat.state, menu:document.querySelector('#photoStopSelect').selectedIndex,
        wading:w.wading
      };
    },id);
    assert.deepEqual(state,{walking:true,camera:true,atStop:true,boat:id==='photo_03'?'island':'shore',
      menu:ids.indexOf(id),wading:id==='photo_10'},id+' '+JSON.stringify(state));
    console.log(id,'passed');
  }
  const resume=async id=>{
    await page.locator('#continuePhoto').click();
    await checkPosition(id);
  };
  const card=page.locator('#photoGallery button:visible').first();
  const eye=()=>page.evaluate(()=>window.summer1912.camera.position.toArray());
  const map=await eye();
  await card.click();
  await browse('photo_05');
  await page.locator('#closePhoto').click();
  await settle();
  assert.deepEqual(await eye(),map);
  await card.click();
  await browse('photo_03');
  await resume('photo_03');

  // Reproduce the reported jump from the first bookmark, including a
  // second selection after consulting the modeled view.
  for(const id of ids){
    await openStop(id==='photo_01'?'photo_05':'photo_01');
    if(id==='photo_05'){
      await browse('photo_06');
      await page.getByRole('button',{name:'Compare with the modeled view'}).click();
      await page.getByRole('button',{name:'Show historical photograph'}).click();
    }
    await browse(id);
    await resume(id);
  }
  for(const escape of [false,true]){
    await openStop('photo_05');
    await browse('photo_03');
    if(escape)await page.keyboard.press('Escape');
    else await page.locator('#closePhoto').click();
    await checkPosition('photo_05');
  }
  await openStop('photo_02');
  await resume('photo_02');
  await page.keyboard.press('f');
  await page.waitForSelector('dialog[open]');
  assert.equal(await page.locator('#photoSelect').inputValue(),'photo_02');
  await browse('photo_04');
  await resume('photo_04');
  const start=await eye();
  await page.keyboard.down('w');
  await settle();
  await page.keyboard.up('w');
  assert.notDeepEqual(await eye(),start);
  assert.deepEqual(errors,[]);
  console.log('Aerial map, all '+ids.length+' selections, Close, Escape and switching from the boat passed');
} finally {await browser.close();}
