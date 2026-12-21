import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{const p=await b.newPage();await p.goto('http://127.0.0.1:5173');await p.waitForFunction(()=>window.nikopol);
const result=await p.evaluate(()=>{const w=window.nikopol.walk,c=w.collision,v=w.feet.clone().set(-5.7,.68,-24.825);
const go=(x,z)=>{for(let i=0;i<1500;i++){const dx=x-v.x,dz=z-v.z,l=Math.hypot(dx,dz);if(l<.02)break;v.copy(c.move(v,dx/l*Math.min(.04,l),dz/l*Math.min(.04,l)));}return v.toArray();};
const up=go(1,-24.825),down=go(-5.7,-24.825);v.copy(w.feet);const approach=[go(18,v.z),go(18,-26.4),go(9.6,-26.4),go(1.5,-26.4)];
const lanes=[];for(let z=-27.4;z<=-19.4;z+=.5){v.set(18,c.height(18,z),z);const enter=go(9.6,z),leave=go(18,z);lanes.push({z,enter,leave});}
return {up,down,approach,lanes,waterBlocked:!c.canStand(-5,0,1),ground:Array.from({length:9},(_,i)=>{const x=-6+i;return [x,c.ground.height(x,-24.825),c.height(x,-24.825)];})};});console.log(JSON.stringify(result,null,2));assert.ok(Math.abs(result.up[0]-1)<.1&&Math.abs(result.up[1]-4.1)<.01);assert.ok(Math.abs(result.down[0]+5.7)<.1);assert.ok(result.waterBlocked);for(const lane of result.lanes){assert.ok(Math.abs(lane.enter[0]-9.6)<.1&&Math.abs(lane.enter[1]-4.1)<.01,`entrance at z=${lane.z}`);assert.ok(Math.abs(lane.leave[0]-18)<.1,`exit at z=${lane.z}`);}assert.ok(Math.abs(result.approach[3][0]-1.5)<.1&&Math.abs(result.approach[3][1]-4.1)<.01,'current spawn reaches upper deck via hill connector');
}finally{await b.close();}
