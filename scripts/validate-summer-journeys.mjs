// Run with Vite started. Pass the local server URL as the first argument.
// All journeys start at the normal spawn. No player transforms, destinations,
// inventory, triggers or collision results are set by this test.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:960,height:620}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('/summer.html',process.argv[2]??'http://127.0.0.1:5173').href);
  await page.waitForFunction(()=>window.summer1912,null,{timeout:60000});
  await page.mouse.dblclick(600,480);
  await page.waitForFunction(()=>window.summer1912.walk.active);
  const key=letter=>page.keyboard.press(letter);
  const feet=()=>page.evaluate(()=>window.summer1912.walk.feet.toArray());
  const shots=[];
  const ids=await page.evaluate(()=>{
    const {walk:w,views,visits}=window.summer1912;
    const canvas=document.querySelector('#scene');
    const point=(x,z)=>{
      const dir=Math.atan2(w.feet.x-x,w.feet.z-z);
      const opts={movementX:Math.round((w.yaw-dir)/.002),movementY:Math.round((w.pitch+.14)/.002),buttons:1};
      if(w.locked)window.dispatchEvent(new MouseEvent('mousemove',opts));
      else canvas.dispatchEvent(new PointerEvent('pointermove',opts));
    };
    // Advance the same frame loop between input events to cover long walks at
    // a deterministic pace independent of headless WebGL rendering speed.
    window.face=point;
    window.follow=path=>{
      if(!w.active||w.suspended)throw Error('Walking disabled at '+w.feet.toArray());
      for(const [i,[x,z]] of path.entries()){
        const distance=()=>Math.hypot(x-w.feet.x,z-w.feet.z);
        let d=distance();
        point(x,z);
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
        try{
          for(let frame=0;d>.025&&!w.photoOpen;frame++){
            if(frame%6===0)point(x,z);
            const dt=Math.min(1/30,d/(w.wading?1.2:2.4));
            w.update(dt);visits.update(dt);
            const after=distance();
            if(after>=d-.00001||frame>4000)throw Error('Stuck going to '+[x,z]+' at '+w.feet.toArray());
            d=after;
          }
        }finally{window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));}
        if(w.photoOpen)return path.slice(i);
      }
      return [];
    };
    for(const {position:p,config:c,marker,trigger} of w.stops){
      if(!p.equals(marker.position)||!p.equals(p.clone().fromArray(views[c.photoId][0])))throw Error('Moved '+c.photoId);
      if(trigger.radius!==3||trigger.dwellSeconds!==0)throw Error('Incorrect trigger '+c.photoId);
      for(const height of [-100,0,100]){
        const probe=w.feet.clone();
        probe.y+=height;probe.x+=3;
        if(w.distanceToStop(probe)!==3)throw Error('Incorrect distance at '+height);
        probe.x+=.01;
        if(w.distanceToStop(probe)<=3)throw Error('Outside trigger at '+height);
      }
    }
    return w.stops.map(s=>s.config.photoId);
  });
  assert.equal(ids.length,11);
  async function dismiss(){
    await page.waitForSelector('dialog[open] img');
    await page.locator('dialog img').evaluate(img=>img.decode());
    const shot=await page.evaluate(()=>{
      const {walk:w,camera,visits}=window.summer1912;
      const id=document.querySelector('#photoSelect').value;
      const stop=w.stops.find(s=>s.config.photoId===id);
      const pos=visits.boat.state==='aboard'?visits.boat.boat.position:w.feet;
      const p=stop.position;
      if(!camera.position.equals(p))throw Error('Comparison camera moved for '+id);
      return {id,range:Math.hypot(pos.x-p.x,pos.z-p.z),elevation:Math.abs(pos.y-p.y),at:w.feet.toArray()};
    });
    assert.ok(shot.range<=3,JSON.stringify(shot));
    shots.push(shot);
    console.log(shot.id,'opened at',shot.range.toFixed(2),'m horizontal,',shot.elevation.toFixed(2),'m vertical');
    if(shots.length===1){
      await page.getByRole('button',{name:'Compare with the modeled view'}).click();
      await page.getByRole('button',{name:'Show historical photograph'}).click();
    }
    await page.locator('#continuePhoto').click();
    await page.waitForFunction(()=>!window.summer1912.walk.photoOpen);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.deepEqual(await feet(),shot.at);
    if(shots.length>25)throw Error('Photo kept reopening');
  }
  async function walk(path){
    while(path.length){
      path=await page.evaluate(points=>window.follow(points),path);
      if(path.length)await dismiss();
    }
  }

  await walk([[-725.2,-833],[-725,-828.31]]);
  // Climb the actual two-flight stair with a held hardware-style W key and
  // ordinary animation frames, without jump, travel or a scripted step.
  await page.evaluate(()=>window.face(-734.5,-827.37));
  await page.keyboard.down('w');
  try{await page.waitForFunction(()=>window.summer1912.walk.feet.y>5.4,null,{timeout:60000});}
  finally{await page.keyboard.up('w');}
  await walk([[-734.5,-827.37],[-732.7,-811]]);
  assert.deepEqual(shots.map(s=>s.id),['photo_04']);
  await walk([[-732.8,-818],[-732.7,-811]]);
  assert.deepEqual(shots.map(s=>s.id),['photo_04','photo_04']);
  await walk([[-721.53,-696.23],[-721.15,-694.77],[-712.8,-695.6]]);
  assert.ok(Math.abs((await feet())[1]-2.09)<.1,'Did not descend second stair');
  await walk([[-721.15,-694.77],[-720.6,-686],[-719.8,-676],[-717.8,-661]]);
  console.log('Both bank staircases and upper sidewalk passed');
  // Leave the promenade, cross the old gap, follow the oblique ryazh to
  // its tip and return by the same route without jumping or fast travel.
  const oblique=[[-710.762,-611.646],[-698.93,-610.32],[-690.93,-595.60],[-670.93,-558.80],
    [-650.93,-522],[-630.13,-484.4],[-611.73,-445.2],[-593.70,-407.57]];
  await walk([[-716.76,-651.205],[-713.653,-631.48],...oblique]);
  assert.ok(Math.abs((await feet())[1]-1.1514)<.01,'Missed the oblique ryazh crown');
  await walk(oblique.slice(0,-1).reverse());
  console.log('Oblique ryazh bank connection and round trip passed');
  // Follow the promenade to the long stair down to the straight ryazh.
  await walk([[-707.527,-591.83],
    [-703.743,-572.195],[-700.144,-552.655],[-697.181,-532.849],[-694.215,-513.045],
    [-691.048,-493.302],[-687.846,-473.53],[-684.32,-453.748],[-680.055,-434.12],
    [-675.175,-414.738],[-670.442,-395.417],[-666.391,-375.87],[-662.64,-356.213],
    [-658.958,-336.603],[-655.452,-316.869],[-651.438,-297.098],[-659,-300],
    [-651.438,-297.098],[-646.272,-277.707],[-640.385,-258.721],[-635.788,-239.559],
    [-632.171,-219.62],[-626.556,-198.932],[-627,-193.4],[-626.556,-198.932],[-621.678,-186.44]]);
  const pier=[[-620,-187.7],[-608.086,-196.958],[-596.12,-206.33],[-564.81,-233.21]];
  await walk([...pier,...pier.slice(0,-1).reverse(),[-621.678,-186.44],[-611.647,-177.81],[-600,-167],[-595,-143]]);
  const cape=[[-570,-128],[-550,-116],[-541,-111],[-532,-112],[-525,-113],[-519,-113],[-512,-105]];
  await walk([...cape,...cape.slice(0,-1).reverse()]);
  assert.ok(shots.some(s=>s.elevation>4),'No elevated view opened');
  console.log('Promenade, breakwater and cape passed');
  await key('r');
  await walk([[-733,-854],[-759,-858],[-759,-861],[-752,-864.5],[-748,-866],[-737.4,-868.2],
    [-724.8,-870],[-711.5,-875],[-708.72,-878.77]]);
  console.log('East bank passed');
  await key('r');
  await walk([[-721.93,-847.98],[-722.48,-842.28],[-713.55,-841.44],[-712.52,-841.17],
    [-712.85,-837.81],[-707.5,-837.5]]);
  await key('f');
  async function sail(){
    // Deliberately include a long frame spanning the river viewpoint.
    await page.evaluate(()=>window.summer1912.visits.boat.update(24));
    await dismiss();
    await page.evaluate(()=>window.summer1912.visits.boat.update(24));
    assert.equal(await page.evaluate(()=>window.summer1912.visits.boat.state),'arrived');
    await key('f');
  }
  await sail();
  const landing=await feet();
  await walk([[-382,-918]]);
  await key('t');
  assert.equal(await page.evaluate(()=>window.summer1912.visits.sunbath.resting),true);
  await key('t');
  await walk([[-361.65,-912.28],[-382,-918],[landing[0],landing[2]]]);
  await key('f');
  await sail();
  assert.equal(await page.evaluate(()=>window.summer1912.visits.boat.state),'shore');
  assert.deepEqual([...new Set(shots.map(s=>s.id))].sort(),ids.sort());
  console.log('Rescue station, boat round trip, beach and all 11 camera stops passed');
  await key('r');
  // Enter the second door, store belongings, walk through the partition
  // to the pool, bathe, then exit via the main deck without using G.
  const loops=[
    {bank:[-724.15,-794.8],via:[[-712.05,-795.82],[-712.60,-802.04]],
      edge:[-705.9,-802.69],exit:[[-705.29,-796.47],[-711.2,-795.9]]},
    {bank:[-723,-778.23],via:[[-710.24,-779.35],[-710.91,-785.56]],
      edge:[-704.1,-786.28],exit:[[-703.38,-780.02],[-709.44,-779.44]]},
    {bank:[-721,-761.83],via:[[-708.16,-763.1],[-708.89,-769.30]],
      edge:[-702.33,-770.07],exit:[[-701.57,-763.85],[-707.38,-763.19]]},
    {bank:[-718,-752.08],via:[[-704.14,-753.34],[-704.5,-755.6],[-701.56,-756.02],[-695.35,-756.74]],
      edge:[-694.55,-749.91],exit:[[-700.93,-750.7],[-701.55,-753.65]]},
    {bank:[-713,-730.41],via:[[-699.45,-731.65],[-698,-731.8]],
      edge:[-694.36,-729.33],exit:[[-699,-729],[-699.45,-731.65]]}
  ];
  const routes=await page.evaluate(()=>window.summer1912.visits.bath.sessions.map(s=>s.route));
  const xz=([x,,z])=>[x,z];
  await walk([[-726,-833],[-726,-824],[-726,-821.4],[-725.8,-810]]);
  for(const [i,{bank,via,edge,exit}] of loops.entries()){
    const {room,shore,entrance,water}=routes[i+1];
    const phase=()=>page.evaluate(i=>window.summer1912.visits.bath.sessions[i].phase,i+1);
    await walk([bank,xz(shore),xz(entrance),...via,room]);
    await key('b');
    assert.equal(await phase(),'stored','Locker in room '+(i+1));
    await walk([edge]);
    const before=await feet();
    await key('b');
    const camera=await page.evaluate(()=>window.summer1912.camera.position.toArray());
    assert.deepEqual(xz(camera),xz(water),'Entered wrong pool from room '+(i+1));
    await page.evaluate(()=>window.summer1912.visits.bath.update(3.1));
    await key('b');
    assert.deepEqual(await feet(),before,'Did not return to pool edge');
    await key('b');
    assert.equal(await phase(),'complete','Missing belongings in room '+(i+1));
    await walk([...exit,xz(entrance),xz(shore),bank]);
    console.log('Completed changing room, bath and deck loop',i+1);
  }
  // Approach the same bookmark from below, without using the stairs.
  await key('r');
  await walk([[-726,-833],[-726,-824],[-726,-811.08],[-728.9,-811.08]]);
  assert.equal(shots.at(-1).id,'photo_04');
  assert.ok(shots.at(-1).elevation>3,'Did not trigger from the lower approach');

  async function releaseMouse(){
    await page.evaluate(()=>document.exitPointerLock());
    await page.waitForFunction(()=>!document.pointerLockElement);
  }
  const boatState=()=>page.evaluate(()=>window.summer1912.visits.boat.state);
  for(const i of [0,1,2,4,5,3]){
    await releaseMouse();
    await page.locator('#summerAtlas select').selectOption({index:i});
    await page.getByRole('button',{name:'Travel',exact:true}).click();
    const [x,y,z]=await feet();
    const expected=[[-707.5,-837.5],[-712,-823],[-712.979,-795.734],[-382,-918],[-322.6,-242],[-609,-185]][i];
    assert.ok(Number.isFinite(y)&&Math.hypot(x-expected[0],z-expected[1])<.1,'Bad destination '+i);
    await walk([[x-.5,z],[x,z]]);
  }
  assert.equal(await boatState(),'island');
  await walk([[landing[0],landing[2]]]);
  await key('f');
  await sail();
  assert.equal(await boatState(),'shore');
  for(const i of [2,1]){
    await releaseMouse();
    await page.locator('#photoStopSelect').selectOption({index:i});
    await page.locator('#visitPhotoStop').click();
    await page.waitForSelector('dialog[open]');
    assert.equal(await page.locator('#photoSelect').inputValue(),ids[i]);
    await page.locator('#continuePhoto').click();
    await page.waitForFunction(()=>!window.summer1912.walk.photoOpen);
    assert.equal(await boatState(),i===2?'island':'shore');
  }
  assert.ok(await page.evaluate(()=>window.summer1912.visits.boat.near),'Boat photo did not return to a landing');
  await key('r');
  assert.deepEqual(await feet(),await page.evaluate(()=>window.summer1912.spawn));
  console.log('Lower-bank approach, all six travel destinations and island returns passed');
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
