// Run against the active Vite URL. The baseline is never overwritten.
import {chromium} from '@playwright/test';
import {mkdir, writeFile, readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [base='http://127.0.0.1:5182',stage='after',w='1440']=process.argv.slice(2);
const root='docs/phase-d2',dir=stage.startsWith('/')?stage:root+'/'+stage;
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
 const width=Number(w);
 const page=await browser.newPage({viewport:{width,height:width*9/16},deviceScaleFactor:1});
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text());errors.push(m.text())}});
 // Hold the Three.Clock sample for repeatable poses without changing the game.
 await page.addInitScript(()=>{performance.now=()=>1000});
 await page.goto(new URL('/summer.html',base).href);
 await page.waitForFunction(()=>window.summer1912,null,{timeout:90000});
 await page.addStyleTag({content:'#app>*:not(canvas){visibility:hidden!important}'});
 const views=await page.evaluate(()=>{
  const {walk,views}=window.summer1912;
  walk.active=true;walk.suspended=true;
  const ground=(x,z)=>[x,walk.collision.height(x,z)+1.65,z];
  const [eye,direction]=views.photo_02;
  return [
   {name:'Historical Photo 2 · 328401',eye,direction},
   {name:'Khersonska Street',eye:ground(-782,-850),target:[-754,6.85,-847.5]},
   {name:'Waterfront ramp',eye:ground(-745,-857.7),target:[-717,2.4,-848]},
   {name:'Rescue station and bathhouse',eye:ground(-722.8,-811.5),target:[-713,4.05,-830]},
   {name:'Shipmill from the water',eye:[-454,2.1,-369],target:[-441,3.55,-355]}
  ];
 });
 const log=[];
 for(const [i,v] of views.entries()){
  const shot=await page.evaluate(async v=>{
   const {camera}=window.summer1912;
   camera.position.fromArray(v.eye);
   const aim=camera.position.clone().fromArray(v.direction??v.target);
   if(v.direction)aim.add(camera.position);
   camera.lookAt(aim);
   for(let n=0;n<3;n++)await new Promise(requestAnimationFrame);
   return {...v,eye:camera.position.toArray(),orientation:camera.quaternion.toArray(),fov:camera.fov,aspect:camera.aspect};
  },v);
  const file=String(i+1).padStart(2,'0')+'.jpg';
  const jpg=await page.screenshot({type:'jpeg',quality:96});
  await writeFile(dir+'/'+file,jpg,{flag:stage==='before'?'wx':'w'});
  console.log(file,v.name,shot.eye);
  log.push(shot);
 }
 if(stage==='after')assert.deepEqual(log,JSON.parse(await readFile(root+'/before/cameras.json','utf8')));
 await writeFile(dir+'/cameras.json',JSON.stringify(log,null,2)+'\n');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
