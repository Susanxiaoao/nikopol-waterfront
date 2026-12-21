// Start Vite, then pass its URL as the first argument. Check the rendered
// pixels, since the river itself stays continuous in the source model.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1152,height:700}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(new URL('/summer.html',process.argv[2]??'http://127.0.0.1:5173').href);
  await page.waitForFunction(()=>window.summer1912,null,{timeout:60000});
  await page.getByRole('button',{name:'Travel',exact:true}).click();
  await page.addStyleTag({content:'#app>*:not(canvas){visibility:hidden!important}'});
  await page.evaluate(()=>{
    const {scene,walk:w}=window.summer1912;
    // Tag the river in this test tab only. Suppress the sun's white reflection
    // so the same sample works looking both upstream and downstream.
    const river=scene.getObjectByName('02_Water');
    river.material.color.setRGB(0,0,0);
    river.material.roughness=1;
    river.material.metalness=0;
    river.material.envMapIntensity=0;
    river.material.emissive.setRGB(0,0,6);
    const eye=w.feet.clone().set(-713,10,-837.9);
    const target=eye.clone().set(-705.9,0,-837.7);
    w.relocate(eye.clone().setY(eye.y-1.65),target);
    w.pitch=Math.atan2(-eye.y,Math.hypot(target.x-eye.x,target.z-eye.z));
    w.orient();
  });

  async function sample(onBoard,control=false){
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const png=await page.screenshot();
    const report=await page.evaluate(async({data,onBoard})=>{
      const {camera,scene,visits,walk}=window.summer1912;
      const y=scene.getObjectByName('02_Water').geometry.attributes.position.getY(0);
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
      const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d');
      ctx.drawImage(bitmap,0,0);
      const pixels=ctx.getImageData(0,0,bitmap.width,bitmap.height).data;
      function isRiver(x,z){
        const p=walk.feet.clone().set(x,y,z);
        if(onBoard)visits.boat.boat.localToWorld(p.setY(0));
        p.project(camera);
        if(Math.abs(p.x)>=1||Math.abs(p.y)>=1||Math.abs(p.z)>=1)throw Error('Sample outside camera');
        const i=4*(Math.floor((1-p.y)*bitmap.height/2)*bitmap.width+Math.floor((p.x+1)*bitmap.width/2));
        return pixels[i+2]>pixels[i]+75&&pixels[i+2]>pixels[i+1]+55;
      }
      // Follow the mooring angles so probes near the bow stay inside each hull.
      // Each row gives the centre, test half-length, half-width and dx/dz.
      const boats=onBoard?[[0,0,.8,.2,0]]:[
        [-705.19,-833.45,1.4,.2,-.073],[-704.35,-840.4,1.35,.2,-.045],[-708.25,-842.19,1.2,.12,-.16]
      ];
      const wet=boats.map(([x,z,length,width,slope])=>{
        let n=0;
        for(let i=-20;i<=20;i++)for(let j=-2;j<=2;j++){
          const s=length*i/20,side=width*j/2;
          if(onBoard?isRiver(s,side):isRiver(x+slope*s+side,z+s))n++;
        }
        return n;
      });
      const outside=(onBoard?[[0,-1.2],[0,1.2]]:[[-703.2,-832],[-706,-845],[-708.5,-835]]);
      return {wet,river:outside.map(([x,z])=>isRiver(x,z))};
    },{data:png.toString('base64'),onBoard});
    assert.ok(report.wet.every(count=>control?count>0:count===0),'Unexpected hull samples '+JSON.stringify(report));
    assert.ok(report.river.every(Boolean),'Water missing outside hull '+JSON.stringify(report));
    console.log(control?'Without masks':onBoard?'Crossing':'Rescue station',report);
  }
  // Positive control: these locations must expose water when masking is off.
  const masks=visible=>page.evaluate(show=>window.summer1912.scene.traverse(o=>{
    if(o.name==='Hull waterline mask')o.visible=show;
  }),visible);
  await masks(false);await sample(false,true);
  await masks(true);await sample(false);
  await page.evaluate(()=>{
    const {walk:w,visits:{boat:b}}=window.summer1912;
    w.relocate(b.departure,b.route.points[0]);
    // Inspect the floor directly from above the passenger position.
    b.board();b.paused=true;b.lookPitch=-30;b.update(0);
    if(b.state!=='aboard')throw Error('Could not board');
  });
  await masks(false);await sample(true,true);
  await masks(true);await sample(true);
  // Move through the photo stop, then check again after the boat turns.
  await page.evaluate(()=>{
    const b=window.summer1912.visits.boat;
    b.paused=false;b.update(8);b.paused=true;
  });
  await page.locator('#continuePhoto').click();
  await page.evaluate(()=>{
    const b=window.summer1912.visits.boat;
    b.paused=false;b.update(10);b.paused=true;
  });
  await sample(true);
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
