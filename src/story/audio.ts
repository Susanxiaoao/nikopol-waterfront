import {duration, isWalking} from './timeline';
import {c3Start, closeUp, constructionStart, fastForwardAt, questionsStart, bankInPlace, returnStart} from './reservoir';

let context: AudioContext | undefined;
let sound: AudioBuffer | undefined;
let playing: AudioBufferSourceNode | undefined;

function soundtrack(audio: AudioContext) {
  const rate = 22050;
  const buffer = audio.createBuffer(1, duration * rate, rate);
  const samples = buffer.getChannelData(0);
  const tau = Math.PI * 2;
  let random = 12349;
  let softened = 0;

  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    const noise = random / 0x80000000 - 1;
    softened = softened * .97 + noise * .03;
    const fade = Math.max(0, Math.min(t * 2, 1, (questionsStart - t) / 1.4));
    const breath = t < 11 ? .11 * (1 + Math.sin(t * 1.8)) * (1 - t / 11) : 0;
    const outdoors = Math.max(0, Math.min(1, (t - 19) / 3));
    const impact = isWalking(t) ? Math.exp(-25 * ((t - 13.05) % .47)) : 0;
    const step = impact * (softened * .28 + Math.sin(t * tau * (102 - outdoors * 40)) * .052);
    const reservoir = Math.max(0, Math.min(1, (t - constructionStart) / 11));
    const wash = outdoors * softened * (.15 + .10 * Math.sin(t * 2.1)) * (1 - reservoir * .72);
    const oar = t > 33 && t < 43 ? Math.pow(Math.max(0, Math.sin(t * 2.4)), 6) * softened * .22 : 0;
    const boat = Math.exp(-Math.pow((t - 5.2) / 1.3, 2)) * .012 * Math.sin(tau * 122 * t);
    const winter = Math.min(1, Math.max(0, (t - 57) / 6), Math.max(0, (80 - t) / 5));
    const crunch = t > 63 && t < 70 ? noise * .042 * Math.exp(-19 * ((t - 63) % .63)) : 0;
    const beat = ((t + 1) * 1.5 % 1) / 1.5;
    const compressedSpring = Math.max(0, Math.min(t - 101.3, 103.85 - t, 1));
    const millGain = Math.min(1, Math.max(0, (t - 81) / 6), Math.max(0, (100.8 - t) / 2))
      + compressedSpring * .45;
    const mill = millGain * (
      .062 * Math.exp(-22 * beat) * Math.sin(tau * 96 * beat) +
      .23 * softened * Math.exp(-5 * beat));
    const wind = t > 45 && t < 61 ? softened * .13 * Math.sin((t - 45) * Math.PI / 16) : 0;
    const clickTime = t - fastForwardAt;
    const click = clickTime >= 0 && clickTime < .12
      ? (.15 * noise + .075 * Math.sin(tau * 650 * clickTime)) * Math.exp(-73 * clickTime) : 0;
    const winterPass = t >= 100.38 && t < 101.72 ? .68 * Math.pow(Math.sin((t - 100.38) * Math.PI / 1.34), 2) : 0;
    const recedingWater = t >= c3Start && t < constructionStart ? softened * .035 * Math.sin(t * 4.7) : 0;
    const hauling = t >= constructionStart && t < bankInPlace;
    const returning = t >= returnStart && t < 129.8;
    const footfall = hauling || returning ? (t - (hauling ? constructionStart : returnStart)) % (hauling ? .31 : .41) : 0;
    const boots = hauling || returning ? Math.exp(-21 * footfall) *
      (.42 * softened + .08 * Math.sin(tau * 76 * footfall)) * (hauling ? 1 : .52) : 0;
    const breathTime = t - (closeUp + .05);
    const exhale = Math.max(0, Math.min(1, breathTime / .27, (1.95 - breathTime) / 1.65));
    const sigh = exhale * (.46 * softened + .016 * noise + .012 * Math.sin(tau * (145 - 13 * breathTime) * breathTime));
    samples[i] = fade * (boots + sigh + softened * breath + step + wash * (1 - winter - winterPass) +
      oar + boat + crunch + mill + wind + click + recedingWater);
  }
  return buffer;
}

export function unlockAudio() {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
  } catch {
    // Playback can proceed on devices that provide no audio context.
  }
}

export function stopAudio() {
  playing?.stop();
  playing = undefined;
}

export function playAudio(time: number) {
  stopAudio();
  if (!context || time >= duration) return;
  sound ??= soundtrack(context);
  playing = context.createBufferSource();
  playing.buffer = sound;
  playing.connect(context.destination);
  playing.start(0, time);
}
