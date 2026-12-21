// With Vite running, use node --experimental-strip-types scripts/validate-c3.mjs [base URL]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from '@playwright/test';
import {reservoirStage, summerLevel, bankInPlace, reservoirHold, questionsStart,
  secondQuestion, blackoutStart, storyEnd} from '../src/story/reservoir.ts';

const base = 'public/assets/models/story/story';
const bytes = readFileSync(base+'.bin');
const {groups} = JSON.parse(readFileSync(base+'.json','utf8'));
const river = groups.find(g=>g.layerIndex===78);
assert(river?.vertices > 0);
for (let i=0; i<river.vertices; i++) {
  assert.equal(bytes.readFloatLE(river.positionOffset+i*12+4),Math.fround(summerLevel));
}
const near = (a,b)=>assert(Math.abs(a-b)<1e-7, a+' did not match '+b);
for (const [time,rise] of [[97,5],[102,0],[107,5],[109,0],[bankInPlace,0],[reservoirHold,9.6],[133.99,9.6]]) {
  near(reservoirStage(time).level-summerLevel,rise);
}
let previous = -Infinity;
for (let frame=9700; frame<=questionsStart*100; frame++) {
  const time = frame/100;
  const rise = reservoirStage(time).level-summerLevel;
  assert(rise>=-1e-7 && rise<=(time<bankInPlace ? 5 : 9.6)+1e-7);
  if(time>=bankInPlace) assert(rise>=previous);
  previous = rise;
}
console.log('Rhino low water, seasonal range and post-construction rise passed.');

const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1120,height:630}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const url = new URL('/story.html?preview=c3',process.argv[2] ?? 'http://127.0.0.1:5173');
  await page.goto(url.href);
  await page.getByRole('button',{name:'Preview C3'}).click();
  const seek = page.locator('#seek');
  await seek.waitFor({timeout:60000});
  await page.locator('#pause').click();
  assert(+await seek.inputValue()>=97);
  const at = async seconds=>seek.evaluate((el,t)=>{
    el.value = String(t);
    el.dispatchEvent(new Event('input'));
  },seconds);
  assert.equal(+await seek.getAttribute('max'),storyEnd);
  for(const time of [110,117,125,132,96.9,107,129.9,138.99]) {
    await at(time);
    assert(await page.locator('#scene canvas').isVisible());
  }
  // Measure the fully opaque interval, excluding fades. Small date labels
  // are silent. Count the opening year as two spoken words.
  const cues = await page.evaluate(async()=>{
    const {script, cueOpacity} = await import('/src/story/script.ts');
    return script.map(cue=>{
      let readable = 0;
      for(let t=cue.start; t<cue.end; t+=.01) if(cueOpacity(cue,t)===1) readable+=.01;
      return {...cue,readable};
    });
  });
  const cuts = [43.5,52,60,67,75,85,89,97,104,109,120.35,125.5,127,128.65,136.45,139,147,154];
  assert.equal(cues.length,17);
  let end = 0;
  for (const cue of cues) {
    const words = cue.line.replace('1912','nineteen twelve').split(/\s+/).length;
    assert(cue.start>=end && cue.end>cue.start, 'Overlap at '+cue.line);
    assert(!cuts.some(t=>cue.start<t && t<cue.end), 'Straddled a cut at '+cue.line);
    assert(cue.readable >= words*60/90 + 1, 'Too little time for '+cue.line);
    end = cue.end;
    await at((cue.start+cue.end)/2);
    const closing = cue.start>=questionsStart;
    const block = page.locator(closing?'#question':'#caption');
    assert.equal(await block.evaluate(el=>getComputedStyle(el).opacity),'1');
    assert.equal(await page.locator(closing?'#question':'#caption-title').textContent(),cue.line);
    assert.equal(await page.locator('#caption-detail').textContent(),cue.date ?? '');
    assert.equal(await page.locator('#scene').isVisible(),!closing);
  }
  assert.deepEqual([questionsStart,secondQuestion,blackoutStart,storyEnd],[139,147,154,157]);
  for (const time of [43.5,104,125.5]) {
    await at(time);
    assert.equal(await page.locator('#blackout').evaluate(el=>el.style.opacity),'1');
  }
  for (const time of [60,65,85,88.9,125.5,127,128.65,136.45,138.9]) {
    await at(time);
    assert(!await page.locator('#caption').isVisible());
  }
  for (const time of [blackoutStart,blackoutStart+1.5,storyEnd-.01]) {
    await at(time);
    assert.deepEqual(await page.evaluate(()=>{
      const black = document.querySelector('#blackout');
      const css = getComputedStyle(black);
      return [css.backgroundColor,css.opacity,css.cursor,black.offsetWidth,black.offsetHeight,
        ...Array.from(document.querySelector('main').children).filter(el=>el!==black && el.getClientRects().length).map(el=>el.id)];
    }),['rgb(0, 0, 0)','1','none',1120,630]);
  }
  await at(storyEnd);
  assert(await page.locator('#explore').isVisible());
  await page.locator('#replay').click();
  assert(+await seek.inputValue()<1);
  assert.deepEqual(errors,[]);
  console.log('All 17 spoken lines, reading margins, cuts, three black samples, menu and replay passed.');
} finally {
  await browser.close();
}
