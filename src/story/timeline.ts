import {MathUtils, Vector3} from 'three';

export type Point = [number, number, number];
type Pose = {at: number; eye: Point; yaw: number; pitch: number};
export {storyEnd as duration} from './reservoir';
export const photoCut = 43.5;
export const millReveal = 85;

// Positions are in Rhino metres. Positive yaw turns east from the river-facing −Y axis.
export const opening: Pose[] = [
  {at: 0, eye: [-15.33, 23.34, -63.79], yaw: 4, pitch: -7},
  {at: 8, eye: [-15.33, 23.34, -63.79], yaw: 4, pitch: -7},
  {at: 10, eye: [-15.33, 23.34, -63.79], yaw: 4, pitch: -7},
  {at: 11.2, eye: [-15.48, 22.98, -63.65], yaw: -22, pitch: -7},
  {at: 12.2, eye: [-16.46, 23.13, -63.83], yaw: -90, pitch: -12},
  {at: 13, eye: [-16.51, 23.10, -63.38], yaw: -88, pitch: -4},
  {at: 14.1, eye: [-18.14, 23.09, -63.38], yaw: -88, pitch: -3},
  {at: 15.4, eye: [-19.80, 23.12, -63.38], yaw: -31, pitch: -5},
  {at: 16.5, eye: [-19.69, 25.40, -63.38], yaw: -87, pitch: -3},
  {at: 17.8, eye: [-23.50, 25.44, -63.38], yaw: -94, pitch: -4},
  {at: 18.9, eye: [-28.50, 25.53, -63.38], yaw: -24, pitch: -7},
  {at: 20.25, eye: [-28.55, 20.07, -63.38], yaw: 78, pitch: -5},
  {at: 22.2, eye: [-15.29, 19.46, -63.38], yaw: 87, pitch: -6},
  {at: 22.7, eye: [-12.02, 19.31, -63.38], yaw: 135, pitch: -8},
  {at: 24.35, eye: [-11.41, 29.38, -63.38], yaw: 177, pitch: -10},
  {at: 24.9, eye: [-11.33, 30.83, -64.01], yaw: 162, pitch: -15},
  {at: 25.35, eye: [-11.20, 33.05, -64.01], yaw: 111, pitch: -12},
  {at: 25.9, eye: [-8.27, 33.00, -64.01], yaw: 89, pitch: -17},
  {at: 27.15, eye: [-5.40, 32.88, -65.56], yaw: 83, pitch: -13},
  {at: 27.65, eye: [-4.31, 32.82, -65.56], yaw: 76, pitch: -9},
  {at: 28.65, eye: [-2.49, 32.72, -65.59], yaw: 67, pitch: -9},
  {at: 29.85, eye: [.62, 32.1, -66.10], yaw: 16, pitch: -12},
];

const rampStart = 29.85;
const rampEnd = 42.8;
const eyeHeightAboveGuide = 1.55;
// Extend the patient guide along the paved mesh toward the station steps.
const waterfront: Point[] = [
  [-.2, 11, -69.06],
  [-1.1, 7, -69.50],
  [-2.8, 3, -69.66],
  [-5.7, -.6, -69.67],
  [-8, -3.5, -69.68],
  [-11, -7.5, -69.68],
  [-13.1, -10.7, -69.84],
];

export function isWalking(time: number) {
  return time > 13.05 && time < rampEnd;
}

const lids = [
  [0, 0], [1, 0], [1.65, .29], [2.32, .40], [2.61, 0],
  [2.75, 0], [3.3, .58], [4.65, .78], [4.98, 0], [5.12, 0],
  [5.54, .69], [8, 1],
];

export const toThree = (point: Point) => new Vector3(point[0], point[2], -point[1]);
const smooth = (a: number, b: number, t: number) => MathUtils.smoothstep(t, a, b);

export function apertureAt(time: number) {
  const end = lids.findIndex(([at]) => at > time);
  if (end < 1) return end === 0 ? 0 : 1;
  const [from, a] = lids[end - 1];
  const [to, b] = lids[end];
  return MathUtils.lerp(a, b, smooth(from, to, time));
}

export function sampleCamera(time: number, guide: Point[]) {
  if (time >= photoCut) return null;
  const poses = opening;
  const end = poses.findIndex(pose => pose.at > time);
  if (end > 0) {
    const a = poses[end - 1];
    const b = poses[end];
    const t = (time - a.at) / (b.at - a.at);
    const ease = smooth(a.at, b.at, time);
    const progress = time < 13 ? ease : t;
    return {
      eye: toThree(a.eye).lerp(toThree(b.eye), progress),
      yaw: MathUtils.lerp(a.yaw, b.yaw, ease),
      pitch: MathUtils.lerp(a.pitch, b.pitch, ease),
    };
  }

  const route = rampPath(guide);
  const progress = MathUtils.clamp((time - rampStart) / (rampEnd - rampStart), 0, 1);
  const distance = progress * route.length;
  const i = route.segments.findIndex(segment => segment.end >= distance);
  const segment = route.segments[i < 0 ? route.segments.length - 1 : i];
  return {
    eye: segment.from.clone().lerp(segment.to, MathUtils.clamp((distance - segment.start) / (segment.end - segment.start), 0, 1)),
    yaw: 16 * (1 - smooth(rampStart, 32, time)) - 47 * smooth(33, 42, time),
    pitch: -12 - 3 * smooth(32, 36, time) + 3 * smooth(36, 42, time),
  };
}

function makeRampPath(guide: Point[]) {
  const points = [
    opening[opening.length - 1].eye,
    ...guide.slice(18).map(([x, y, z]): Point => [x, y, z + eyeHeightAboveGuide]),
    ...waterfront,
  ].map(toThree);
  let length = 0;
  const segments = points.slice(1).map((to, index) => {
    const from = points[index];
    const start = length;
    length += from.distanceTo(to);
    return {from, to, start, end: length};
  });
  return {length, segments};
}

const rampPaths = new WeakMap<Point[], ReturnType<typeof makeRampPath>>();
function rampPath(guide: Point[]) {
  let path = rampPaths.get(guide);
  if (!path) {
    path = makeRampPath(guide);
    rampPaths.set(guide, path);
  }
  return path;
}
