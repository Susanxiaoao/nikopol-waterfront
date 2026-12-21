// node scripts/validate-summer-comparison.mjs http://127.0.0.1:5182 [optional capture folder]
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Hand-marked correspondences from docs/camera-fit/before (x,y at
// 960x540) to the supplied scan (u,v fractions). Project the old sight
// lines through the new camera. This only tests framing and shares the
// landmarks used for fitting. It cannot establish historical accuracy.
const marks={
 '328870':[[722,216,0.91,0.18],[721,356,0.9,0.49],[275,282,0.255,0.34],[276,412,0.27,0.72],[486,301,0.4,0.41],[415,321,0.23,0.46],[450,283,0.5,0.33]],
 '328401':[[500,128,0.49,0.18],[506,315,0.49,0.68],[622,114,0.816,0.095],[683,149,0.907,0.197],[362,191,0.31,0.465],[340,342,0.3,0.7],[790,330,0.85,0.713],[490,285,0.52,0.615]],
 '335723':[[580,400,0.697,0.84],[301,311,0.152,0.53],[695,184,0.89,0.115],[500,215,0.49,0.211]],
 '328416':[[527,235,0.285,0.18],[534,352,0.313,0.52],[649,342,0.51,0.51],[677,332,0.687,0.46],[468,327,0.21,0.45],[740,313,0.87,0.37],[437,420,0.4,0.81]],
 '328409':[[604,297,0.72,0.539],[660,317,0.849,0.67],[540,324,0.54,0.68],[469,285,0.354,0.46],[384,271,0.15,0.31],[510,272,0.5,0.335],[481,302,0.36,0.55]],
 '268875':[[451,280,0.39,0.47],[500,266,0.56,0.366],[362,238,0.25,0.32],[468,301,0.425,0.64],[453,336,0.46,0.92],[369,215,0.256,0.31]],
 '328903':[[596,329,0.73,0.695],[175,315,0.04,0.64],[403,271,0.432,0.39],[608,250,0.837,0.36],[736,237,0.97,0.32],[488,235,0.55,0.3]],
 '268876':[[455,225,0.404,0.345],[323,312,0.121,0.543],[689,290,0.806,0.516],[475,223,0.443,0.31],[710,310,0.866,0.529],[366,310,0.228,0.583]],
 '328898':[[577,273,0.75,0.47],[342,290,0.192,0.5],[408,428,0.27,1.0],[480,220,0.5,0.291],[537,272,0.52,0.43],[630,290,0.91,0.51]],
 '331039':[[327,253,0.257,0.328],[521,404,0.57,0.858],[460,327,0.496,0.561],[684,197,0.873,0.14],[279,333,0.206,0.542]],
 '331043':[[550,382,0.567,0.65],[476,210,0.47,0.31],[391,320,0.257,0.46],[311,276,0.156,0.43],[700,298,0.822,0.43],[493,505,0.46,0.955]]
};
const [base='http://127.0.0.1:5182',folder]=process.argv.slice(2);
if(folder)await mkdir(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1240,height:790}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.routeWebSocket(/.*/,()=>{}); // no live-reload during a capture
 await page.addInitScript(()=>{performance.now=()=>1000});
 await page.goto(new URL('/summer.html',base).href);
 await page.waitForFunction(()=>window.summer1912,null,{timeout:90000});
 const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 const compare=page.getByRole('button',{name:'Compare with the modeled view'});
 const show=page.getByRole('button',{name:'Show historical photograph'});
 const select=page.locator('#photoSelect');
 const slider=page.locator('.scanOverlay input');
 const ids=await page.evaluate(()=>window.summer1912.walk.stops.map(s=>s.config.photoId));
 assert.equal(ids.length,11);
 const paving=await page.evaluate(()=>{
  const {scene,walk}=window.summer1912;
  const deck=scene.children.find(m=>m.userData.summerLayer===186).geometry.attributes.position;
  const center=walk.feet.clone(),inland=walk.feet.clone();
  let covered=0;
  for(let i=0;i<deck.count;i+=4){
   center.fromBufferAttribute(deck,i).lerp(inland.fromBufferAttribute(deck,i+1),.5);
   const h=walk.collision.ground.height(center.x,center.z,center.y+2);
   if(!Number.isFinite(h)||Math.abs(h-center.y)>.02)covered++;
  }
  return {sections:deck.count/4,covered};
 });
 console.log('Promenade centreline',paving);
 assert.deepEqual(paving,{sections:1005,covered:0});
 await page.locator('#photoGallery button:visible').first().click();
 async function checkFrame(id){
  await settle();
  const result=await page.evaluate(id=>{
   const {camera,walk}=window.summer1912;
   const marker=walk.stops.find(s=>s.config.photoId===id).position;
   const img=document.querySelector('dialog img'),box=img.getBoundingClientRect();
   const canvas=document.querySelector('canvas').getBoundingClientRect();
   const bar=document.querySelector('dialog').getBoundingClientRect();
   return {eye:camera.position.equals(marker),fov:camera.fov,
    angle:camera.rotation.x,ratio:camera.aspect,scan:img.naturalWidth/img.naturalHeight,
    visible:canvas.left>=-.1&&canvas.top>=-.1&&canvas.bottom<=bar.top+.1&&canvas.right<=innerWidth+.1,
    matched:['x','y','width','height'].every(k=>Math.abs(box[k]-canvas[k])<.1),
    source:img.src.split('/').pop(),frame:canvas.toJSON()};
  },id);
  assert.ok(result.eye&&result.visible&&result.matched&&Math.abs(result.ratio-result.scan)<.0001,JSON.stringify(result));
  assert.ok(result.fov>15&&result.fov<57);
  return result;
 }
 const angles=new Set();
 for(const id of ids){
  await select.selectOption(id);
  await page.locator('dialog img').evaluate(img=>img.decode());
  await compare.click();
  const result=await checkFrame(id);
  angles.add(result.angle);
  const fit=await page.evaluate(({id,points})=>{
   const {camera,views}=window.summer1912;
   const old=camera.clone();
   old.aspect=960/540;
   old.fov=58;
   old.lookAt(old.position.clone().add(old.position.clone().fromArray(views[id][1])));
   old.updateProjectionMatrix();
   old.updateMatrixWorld();
   camera.updateMatrixWorld();
   let before=0,after=0;
   for(const [x,y,u,v] of points){
    const p=old.position.clone().set(x/480-1,1-y/270,0).unproject(old).project(camera);
    before+=(x/960-u)**2+(y/540-v)**2;
    after+=((p.x+1)*.5-u)**2+((1-p.y)*.5-v)**2;
   }
   const rms=s=>Math.sqrt(s/(2*points.length));
   return {before:rms(before),after:rms(after)};
  },{id,points:marks[result.source.split('.')[0]]});
  console.log(id,result.source,result.fov,'framing RMS',fit.before.toFixed(3),fit.after.toFixed(3));
  assert.ok(fit.after<fit.before,'Regression against the 58° baseline for '+result.source);
  if(folder)await page.screenshot({type:'jpeg',quality:94,path:folder+'/'+result.source,clip:result.frame});
  if(id==='photo_06'){
   await slider.fill('50');
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('dialog img')).opacity==='0.5');
   if(folder)await page.screenshot({path:folder+'/overlay.jpg'});
   for(const [width,height] of [[390,844],[1366,560],[1240,790]]){
    await page.setViewportSize({width,height});
    await checkFrame(id);
   }
  }
  await show.click();
  assert.equal(await page.evaluate(()=>window.summer1912.camera.fov),58);
 }
 assert.equal(angles.size,11);
 for(const action of ['Escape','close','continue']){
  await select.selectOption('photo_06');
  await compare.click();
  if(action==='Escape')await page.keyboard.press('Escape');
  else await page.locator('#'+action+'Photo').click();
  await page.waitForFunction(()=>{
   const {camera,walk}=window.summer1912;
   return !walk.photoOpen&&camera.fov===58&&Math.abs(camera.aspect-innerWidth/innerHeight)<.0001;
  });
  await settle();
  if(action!=='continue')await page.locator('#photoGallery button:visible').first().click();
 }
 assert.deepEqual(errors,[]);
 console.log('All scan frames, overlay, portrait and wide layouts, and restored lenses passed.');
} finally {await browser.close()}
