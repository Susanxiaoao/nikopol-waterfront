import {MathUtils} from 'three';

export const c3Start = 97;
export const constructionStart = 109;
export const cathedralStart = constructionStart - 5;
export const bankInPlace = 119.7;
export const reservoirHold = 125;
export const returnStart = 125.5;
export const railStart = 128.65;
export const closeUp = 136.45;
export const questionsStart = closeUp + 2.55;
export const secondQuestion = questionsStart + 8;
export const blackoutStart = secondQuestion + 7;
export const storyEnd = blackoutStart + 3;
export const fastForwardAt = 99.35;

// Z of story.3dm layer 78, Dnipro | historical stage, in model metres.
export const summerLevel = -74.05977051547616;
export const autumnLevel = summerLevel;
export const seasonalRise = 5;
export const reservoirLevel = autumnLevel + 9.6;

const smooth = MathUtils.smoothstep;

export function reservoirStage(time: number) {
  const retreat = smooth(time, 100, 102);
  const springPulse = smooth(time, 104.6, 107) - smooth(time, 107, 108.6);
  const filling = smooth(time, bankInPlace + .65, reservoirHold);
  const level = time >= constructionStart
    ? MathUtils.lerp(autumnLevel, reservoirLevel, filling)
    : autumnLevel + seasonalRise * (1 - retreat + springPulse);

  // Repeat the autumn palette after the thaw. Use the existing winter effects
  // while the water is low, then keep the established autumn look for the rise.
  const firstAutumn = retreat * (1 - smooth(time, 104.8, 106.5));
  const secondAutumn = smooth(time, 107, 108.6);
  const snow = smooth(time, 102.15, 103.25) * (1 - smooth(time, 104.1, 105.45));
  let seasonTime = 54;
  if (time < 100) seasonTime = 88;
  else if (time >= 102 && time < 105.45) seasonTime = MathUtils.lerp(60, 77, (time - 102) / 3.45);
  else if (time >= 105.45 && time < 107) seasonTime = 88;
  return {bankBuilt: time >= bankInPlace, seasonTime, level, fall: Math.max(firstAutumn, secondAutumn), snow, filling};
}
