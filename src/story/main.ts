import './story.css';
import {playAudio, stopAudio, unlockAudio} from './audio';
import {createStoryScene, type WaterfrontView} from './scene';
import {blackoutStart, c3Start, fastForwardAt, questionsStart} from './reservoir';
import {cueOpacity, script, transitionOpacity} from './script';
import {apertureAt, duration, millReveal, photoCut} from './timeline';

const sceneHost = document.querySelector<HTMLElement>('#scene')!;
const intro = document.querySelector<HTMLElement>('#intro')!;
const finish = document.querySelector<HTMLElement>('#finish')!;
const failure = document.querySelector<HTMLElement>('#failure')!;
const start = document.querySelector<HTMLButtonElement>('#start')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const loading = document.querySelector<HTMLElement>('#loading')!;
const lids = document.querySelector<SVGElement>('#eyelids')!;
const upper = document.querySelector<SVGPathElement>('#upper-lid')!;
const lower = document.querySelector<SVGPathElement>('#lower-lid')!;
const blackout = document.querySelector<HTMLElement>('#blackout')!;
const review = document.querySelector<HTMLElement>('#review')!;
const seek = document.querySelector<HTMLInputElement>('#seek')!;
seek.max = String(duration);
const readout = document.querySelector<HTMLOutputElement>('#time')!;
const cameraControl = document.querySelector<HTMLLabelElement>('#camera-control')!;
const cameraSelect = document.querySelector<HTMLSelectElement>('#waterfront-view')!;
const fastForward = document.querySelector<HTMLElement>('#fast-forward')!;
const caption = document.querySelector<HTMLElement>('#caption')!;
const captionTitle = document.querySelector<HTMLElement>('#caption-title')!;
const captionDetail = document.querySelector<HTMLElement>('#caption-detail')!;
const question = document.querySelector<HTMLElement>('#question')!;
const params = new URLSearchParams(location.search);
const previewC3 = params.get('preview') === 'c3';
const numericStart = Number(params.get('at') ?? c3Start);
const previewStart = Number.isFinite(numericStart) ? Math.max(c3Start, Math.min(numericStart, duration)) : c3Start;
const developmentReview = previewC3 || params.has('review') || params.has('camera');
const requested = params.get('camera');
if (previewC3) start.textContent = 'Preview C3';
let waterfrontView: WaterfrontView = requested === 'photo3' || requested === 'photo2' ? requested : 'auto';
cameraSelect.value = waterfrontView;
let story: Awaited<ReturnType<typeof createStoryScene>> | undefined;
let elapsed = 0;
let startedAt = 0;
let frame = 0;
let running = false;

// Keep the film clear on a projector. Mouse movement or keyboard focus brings
// the controls back. The review timeline always keeps its controls.
let hideControls: number | undefined;
function showControls() {
  clearTimeout(hideControls);
  document.body.classList.remove('quiet');
  if (running && !developmentReview) {
    hideControls = window.setTimeout(() => document.body.classList.add('quiet'), 1800);
  }
}
window.addEventListener('pointermove', showControls);

function render(time: number) {
  const ending = time >= questionsStart;
  const pureBlack = time >= blackoutStart && time < duration;
  document.body.classList.toggle('story-blackout', pureBlack);
  sceneHost.hidden = ending;
  pause.hidden = time >= blackoutStart || (ending && running && !developmentReview);
  review.hidden = !developmentReview || time >= blackoutStart;
  if (!ending) story?.draw(time, waterfrontView);

  const cue = script.find(item => time >= item.start && time < item.end);
  const line = cue?.line ?? '';
  const date = cue?.date ?? '';
  caption.hidden = !cue || ending;
  question.hidden = !cue || !ending;
  const target = ending ? question : captionTitle;
  if (target.textContent !== line) target.textContent = line;
  if (captionDetail.textContent !== date) captionDetail.textContent = date;
  captionDetail.hidden = !date;
  if (cue) (ending ? question : caption).style.opacity = String(cueOpacity(cue, time));
  fastForward.hidden = time < fastForwardAt || time >= 100.45;

  cameraControl.hidden = time < photoCut || time >= millReveal;
  const open = apertureAt(time);
  const fadeOut = transitionOpacity(time);
  blackout.hidden = !ending && fadeOut === 0 && open > .001;
  blackout.style.opacity = String(ending || open <= .001 ? 1 : fadeOut);
  lids.toggleAttribute('hidden', open <= .001 || open >= 1);
  const top = 50 - 70 * open;
  const bottom = 50 + 70 * open;
  upper.setAttribute('d', `M-5-8H105V${top + 26}Q50 ${top - 18} -5 ${top + 26}Z`);
  lower.setAttribute('d', `M-5 108H105V${bottom - 26}Q50 ${bottom + 18} -5 ${bottom - 26}Z`);
  seek.value = String(time);
  readout.value = `${time.toFixed(2)} s`;
}

function stop() {
  running = false;
  showControls();
  cancelAnimationFrame(frame);
  stopAudio();
}

function hold(focus = true) {
  stop();
  pause.hidden = true;
  finish.hidden = false;
  if (focus) document.querySelector<HTMLAnchorElement>('#explore')!.focus();
}

function tick(now: number) {
  elapsed = Math.min(duration, (now - startedAt) / 1000);
  render(elapsed);
  if (elapsed >= duration) hold();
  else frame = requestAnimationFrame(tick);
}

function resume() {
  if (running || elapsed >= duration) return;
  cancelAnimationFrame(frame);
  finish.hidden = true;
  pause.hidden = elapsed >= blackoutStart || (elapsed >= questionsStart && !developmentReview);
  pause.textContent = 'Pause';
  playAudio(elapsed);
  running = true;
  showControls();
  startedAt = performance.now() - elapsed * 1000;
  frame = requestAnimationFrame(tick);
}

function begin(from = 0) {
  stop();
  elapsed = from;
  intro.hidden = true;
  failure.hidden = true;
  loading.hidden = true;
  finish.hidden = true;
  render(elapsed);
  if (elapsed >= duration) hold();
  else resume();
}

async function loadAndStart() {
  unlockAudio();
  start.disabled = true;
  retry.disabled = true;
  loading.hidden = false;
  blackout.hidden = false;
  failure.hidden = true;
  try {
    story ??= await createStoryScene(sceneHost);
    begin(previewC3 ? previewStart : 0);
  } catch (error) {
    console.error(error);
    intro.hidden = true;
    failure.hidden = false;
    retry.disabled = false;
    retry.focus();
  } finally {
    loading.hidden = true;
  }
}

start.addEventListener('click', loadAndStart);
retry.addEventListener('click', loadAndStart);
document.querySelector('#replay')!.addEventListener('click', () => {
  unlockAudio();
  begin();
});
function togglePlayback() {
  if (running) {
    stop();
    pause.hidden = false;
    pause.textContent = 'Resume';
  } else {
    unlockAudio();
    resume();
  }
}
pause.addEventListener('click', togglePlayback);
window.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
  if (!story || !intro.hidden || !finish.hidden || elapsed >= blackoutStart) return;
  if (event.target instanceof HTMLElement && event.target.closest('button, a, input, select')) return;
  event.preventDefault();
  togglePlayback();
});
function seekTo(time: number) {
  stop();
  elapsed = time;
  seek.value = String(time);
  readout.value = `${time.toFixed(2)} s`;
  render(elapsed);
  if (elapsed >= duration) hold(false);
  else {
    finish.hidden = true;
    pause.textContent = 'Resume';
  }
}

function seekPointer(event: PointerEvent) {
  const track = seek.getBoundingClientRect();
  const thumbRadius = 8;
  const fraction = (event.clientX - track.left - thumbRadius) / (track.width - 2 * thumbRadius);
  seekTo(Math.min(1, Math.max(0, fraction)) * duration);
}

seek.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  seek.focus({preventScroll: true});
  seek.setPointerCapture(event.pointerId);
  seekPointer(event);
});
seek.addEventListener('pointermove', event => {
  if (seek.hasPointerCapture(event.pointerId)) seekPointer(event);
});
seek.addEventListener('pointerup', event => {
  if (seek.hasPointerCapture(event.pointerId)) seekPointer(event);
});
seek.addEventListener('input', () => seekTo(seek.valueAsNumber));
cameraSelect.addEventListener('change', () => {
  waterfrontView = cameraSelect.value as WaterfrontView;
  if (story && !running) render(elapsed);
});
window.addEventListener('resize', () => {
  story?.resize();
  if (story) render(elapsed);
});
window.addEventListener('pagehide', () => {
  if (running) pause.textContent = 'Resume';
  stop();
});
