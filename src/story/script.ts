import {blackoutStart, cathedralStart, c3Start, closeUp, constructionStart,
  questionsStart, railStart, returnStart, secondQuestion} from './reservoir';
import {photoCut} from './timeline';

type Cue = {start: number; end: number; line: string; date?: string};

// Read the main line only. Dates locate the historical cuts without adding
// another sentence. Leave the freeze, wide mill, return to the promenade and final sigh silent.
export const script: Cue[] = [
  {start: 5.65, end: 10, line: 'Nikopol, summer 1912.'},
  {start: 12.8, end: 19.2, line: 'A patient leaves the hospital.'},
  {start: 22, end: 29.1, line: 'He follows the street to the Dnipro.'},
  {start: 30.8, end: 36, line: 'Carts haul water uphill.'},
  {start: 36.85, end: photoCut - .65, line: 'People wash clothes where others swim.'},
  {start: 44.65, end: 51.2, line: 'People and carts share the ramp.'},
  {start: 52.55, end: 59.3, line: 'In autumn, people fish from the bank.'},
  {start: 67.55, end: 74.3, line: 'In winter, they stand on the river.'},
  {start: 76.65, end: 84, line: 'Each spring, the river covers the lower bank.'},
  {start: 89.75, end: c3Start - .8, line: 'The current turns the millstone.'},
  {start: c3Start + .55, end: cathedralStart - .75, line: 'By autumn, the water recedes.'},
  {start: cathedralStart + .45, end: constructionStart - .4, date: '1934',
    line: 'The cathedral comes down.'},
  {start: constructionStart + .7, end: 118.9, date: '1950–1956',
    line: 'Downstream, the Soviets build the Kakhovka Dam.'},
  {start: 120.7, end: returnStart - .5, date: '1955–1958',
    line: 'The old route disappears.'},
  {start: railStart + .55, end: closeUp - .6, line: 'At their age, he ran straight in.'},
  {start: questionsStart, end: secondQuestion, line: 'What if the Kakhovka Dam\nhad never been built?'},
  {start: secondQuestion, end: blackoutStart, line: 'What if there had been no war?'},
];

// Use story time for every fade, so pausing and scrubbing hold the exact frame.
export function cueOpacity(cue: Cue, time: number) {
  const question = cue.start >= questionsStart;
  return Math.max(0, Math.min(1, (time - cue.start) / (question ? .3 : .2),
    (cue.end - time) / (question ? .5 : .25)));
}

// Separate the walk, the historical jumps and the return. Keep the matching
// autumn/winter compositions and the mill details as direct cuts.
export function transitionOpacity(time: number) {
  let opacity = Math.min(1, time - (questionsStart - 1));
  for (const cut of [photoCut, cathedralStart, returnStart]) {
    opacity = Math.max(opacity, 1 - Math.abs(time - cut) / .36);
  }
  return Math.max(0, opacity);
}
