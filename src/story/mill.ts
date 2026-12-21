import * as T from 'three';
import {millReveal, type Point} from './timeline';
import {c3Start} from './reservoir';

const revolution = 8;
const station = new T.Vector3(-66, 0, 62);
const closeAt = 89;
const smooth = T.MathUtils.smoothstep;
type Cutaway = 'wall' | 'floor' | 'casing';
type CutawayMesh = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
type MillPart = {
  layer: string;
  index: number;
  vertices: number;
  indices: number;
  positionOffset: number;
  normalOffset: number;
  indexOffset: number;
  transforms: number[][] | null;
  tracked?: boolean;
  motion: 'drive' | 'spindle' | 'runner' | null;
  cutaway: Cutaway | null;
};
type MillManifest = {
  groups: MillPart[];
  binaryBytes: number;
  pivot: Point;
  axis: Point;
  paddle: Point;
  spindle: Point;
  waterline: number;
  teeth: number;
  staves: number;
  runnerGrooves: Point[];
};
const wood: Record<number, string> = {
  14: '#735538', 15: '#906335', 16: '#a39e8e', 17: '#af773f',
  20: '#64828a', 31: '#574538', 32: '#795332', 33: '#aa7240', 34: '#80532e',
  35: '#523421', 39: '#61432f', 41: '#c6aa7e', 44: '#63564a', 45: '#be976d',
};

export async function loadMill(scene: T.Scene) {
  const base = '/assets/models/story/mill';
  const [meta, data] = await Promise.all([fetch(base + '.json'), fetch(base + '.bin')]);
  if (!meta.ok || !data.ok) throw new Error('Mill export unavailable');
  const manifest: MillManifest = await meta.json();
  const bytes = await data.arrayBuffer();
  if (bytes.byteLength !== manifest.binaryBytes) throw new Error('Incomplete mill geometry');
  const pivot = new T.Vector3().fromArray(manifest.pivot);
  const axis = new T.Vector3().fromArray(manifest.axis).normalize();
  const paddle = new T.Vector3().fromArray(manifest.paddle).sub(pivot);
  const mill = new T.Group();
  mill.name = 'Historical shipmill';
  const rotor = new T.Group();
  rotor.name = 'Water wheel and crown gear';
  rotor.position.y = pivot.y;
  const spindleCenter = new T.Vector3().fromArray(manifest.spindle);
  const spindle = new T.Group();
  spindle.name = 'Lantern pinion, spindle and runner stone';
  const origin = new T.Vector3(pivot.x, 0, pivot.z);
  spindle.position.copy(spindleCenter).sub(origin);
  mill.add(rotor, spindle);
  scene.add(mill);
  const cutaways: Record<Cutaway, CutawayMesh[]> = {wall: [], floor: [], casing: []};
  const basis = new T.Matrix4().makeRotationX(-Math.PI / 2);
  const inverse = basis.clone().invert();
  for (const part of manifest.groups) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(bytes, part.positionOffset, part.vertices * 3), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(bytes, part.normalOffset, part.vertices * 3), 3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(bytes, part.indexOffset, part.indices), 1));
    const material = new T.MeshStandardMaterial({
      color: part.tracked ? '#58301b' : wood[part.index] ?? (part.index >= 47 ? '#544d43' : '#97724d'),
      roughness: .84, side: T.DoubleSide, flatShading: part.index === 44,
    });
    const mesh = part.transforms ? new T.InstancedMesh(g, material, part.transforms.length) : new T.Mesh(g, material);
    if (mesh instanceof T.InstancedMesh && part.transforms) {
      part.transforms.forEach((values: number[], i: number) => {
        const transform = new T.Matrix4().fromArray(values).premultiply(basis).multiply(inverse);
        mesh.setMatrixAt(i, transform);
      });
    }
    mesh.name = part.motion === 'runner' ? 'Runner stone' : part.layer;
    if (part.motion === 'drive') {
      mesh.position.copy(pivot).negate();
      rotor.add(mesh);
    } else if (part.motion === 'spindle' || part.motion === 'runner') {
      mesh.position.copy(spindleCenter).negate();
      spindle.add(mesh);
    } else {
      mesh.position.copy(origin).negate();
      mill.add(mesh);
    }
    if (part.cutaway) cutaways[part.cutaway].push(mesh);
  }
  const groovePoints = manifest.runnerGrooves.map(([x, y, z]) =>
    new T.Vector3(x, y + .016, z).sub(spindleCenter));
  const grooves = new T.LineSegments(new T.BufferGeometry().setFromPoints(groovePoints),
    new T.LineBasicMaterial({color: '#5b5140'}));
  spindle.add(grooves);
  const grainFlow = createGrainFlow(mill, origin);
  const wakes = Array.from({length: 6}, () => {
    const ring = new T.Mesh(new T.RingGeometry(.97, 1, 64),
      new T.MeshBasicMaterial({color: '#e0f2e9', transparent: true, depthWrite: false, side: T.DoubleSide}));
    ring.rotation.x = -Math.PI / 2;
    mill.add(ring);
    return ring;
  });

  return (time: number, level: number, camera: T.PerspectiveCamera) => {
    mill.visible = time >= millReveal && time < c3Start;
    mill.position.copy(station);
    mill.position.y = level - manifest.waterline;
    // Positive rotation about local +X takes the lowest blade downstream along −Z.
    const angle = (time - closeAt) * Math.PI * 2 / revolution;
    rotor.quaternion.setFromAxisAngle(axis, angle);
    // At the mesh point above the crown axle, the driven pinion turns about −Y.
    spindle.rotation.y = -angle * manifest.teeth / manifest.staves;
    if (!mill.visible) return;
    fade(cutaways.wall, 1 - smooth(time, 90.1, 92.7));
    fade(cutaways.floor, 1 - smooth(time, 90.9, 93.1));
    fade(cutaways.casing, 1 - smooth(time, 92, 93.8));
    grooves.visible = time > 92;
    grainFlow(time);
    wakes.forEach((ring, i) => {
      const phase = ((time - millReveal) * 1.5 + i / 3) % 1;
      ring.position.set(0, .018, (i < 3 ? 1.34 : -1.34) - phase * .6);
      ring.scale.set(2.65 + phase * .7, .14 + phase * .64, 1);
      ring.material.opacity = .47 * (1 - phase);
    });
    const close = time >= closeAt;
    const target = new T.Vector3(-2.8, 3.5, 0);
    if (close) {
      target.set(.6, 1.87, 0).addScaledVector(paddle.clone().applyQuaternion(rotor.quaternion), .105);
      camera.position.set(4.25, 3.15, 5.45);
      const reveal = smooth(time, 89.6, 94.5);
      camera.position.lerp(new T.Vector3(-5.6, 4.65, 7.25), reveal);
      target.lerp(new T.Vector3(-3.7, 2.7, 0), reveal);
      camera.fov = T.MathUtils.lerp(56, 48, reveal);
    } else {
      camera.position.set(10.5 - (time - millReveal) * .38, 1.78, 21);
      camera.fov = 33;
    }
    camera.position.add(mill.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(target.add(mill.position));
    camera.updateProjectionMatrix();
  };
}

function fade(meshes: CutawayMesh[], opacity: number) {
  for (const mesh of meshes) {
    const material = mesh.material;
    mesh.visible = opacity > 0;
    material.opacity = opacity;
    material.transparent = opacity < 1;
    material.depthWrite = opacity === 1;
  }
}

function createGrainFlow(mill: T.Group, origin: T.Vector3) {
  const kernel = new T.SphereGeometry(1, 6, 4);
  const feed = new T.InstancedMesh(kernel, new T.MeshStandardMaterial({color: '#dca34a'}), 28);
  const meal = new T.InstancedMesh(kernel, new T.MeshStandardMaterial({color: '#f2dbab'}), 32);
  feed.name = 'Grain passing from the hopper to the stone eye';
  meal.name = 'Flour from the stone chute';
  const dummy = new T.Object3D();
  feed.frustumCulled = meal.frustumCulled = false;
  feed.position.copy(origin).negate();
  meal.position.copy(feed.position);
  mill.add(feed, meal);

  return (time: number) => {
    feed.visible = meal.visible = time >= 92.4;
    if (!feed.visible) return;
    const amount = smooth(time, 92.4, 93.5);
    for (let i = 0; i < feed.count; i++) {
      const age = (time * 2.1 + i * .618) % 1;
      dummy.position.set(1.64 - .14 * age + Math.sin(i * 7.3) * .045,
        4.39 - .26 * age * age, -13.465 + Math.cos(i * 5.8) * .048);
      dummy.scale.set(.016, .023, .016).multiplyScalar(amount);
      dummy.updateMatrix();
      feed.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < meal.count; i++) {
      const age = (time * 1.6 + i * .618) % 1;
      dummy.position.set(1.5 + Math.sin(i * 3.1) * (.06 + .06 * age),
        3.63 - .15 * age * age, -12.3 + .31 * age);
      dummy.scale.setScalar((.009 + i % 4 * .002) * amount);
      dummy.updateMatrix();
      meal.setMatrixAt(i, dummy.matrix);
    }
    feed.instanceMatrix.needsUpdate = meal.instanceMatrix.needsUpdate = true;
  };
}
