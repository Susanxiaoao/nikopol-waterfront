import * as T from 'three';
import {toThree, type Point} from './timeline';

const up = new T.Vector3(0, 1, 0);
const autumnColors = ['#b84f22', '#c98e29', '#a76a26'];
const summerColors = ['#516930', '#63793d', '#728645'];

export function createFruitTree(scene: T.Scene, crownPosition: Point) {
  const crown = new T.Group();
  crown.name = 'Hilltop fruit tree crown';
  crown.position.copy(toThree(crownPosition));
  scene.add(crown);

  const bark = new T.MeshStandardMaterial({color: '#59402b', roughness: .96});
  const foliage = new T.MeshStandardMaterial({roughness: .92});
  const fruitSkin = new T.MeshStandardMaterial({color: '#a6331c', roughness: .72});
  const blade = new T.OctahedronGeometry(1);
  const leaves: {position: T.Vector3; rotation: T.Euler; size: number}[] = [];
  const fruits: T.Vector3[] = [];
  const dummy = new T.Object3D();

  function limb(from: T.Vector3, to: T.Vector3, baseRadius: number, tipRadius: number) {
    const direction = to.clone().sub(from);
    const wood = new T.Mesh(new T.CylinderGeometry(tipRadius, baseRadius, direction.length(), 7), bark);
    wood.position.copy(from).addScaledVector(direction, .5);
    wood.quaternion.setFromUnitVectors(up, direction.normalize());
    wood.castShadow = true;
    crown.add(wood);
  }

  // Two tiers of tapered limbs grow out of the existing Rhino trunk.
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.39996;
    const heading = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const cross = new T.Vector3(-heading.z, 0, heading.x);
    const upper = i >= 6;
    const start = new T.Vector3(-.015, upper ? -.18 : -.7 + i * .075, 0);
    const fork = heading.clone().multiplyScalar(upper ? .65 : 1.15).addScaledVector(up, upper ? .90 : .46);
    const tip = heading.clone().multiplyScalar(upper ? 1.55 : 2.75 + Math.sin(i * 2) * .25)
      .addScaledVector(up, upper ? 2.15 : 1.08 + .22 * Math.sin(i * 3));
    limb(start, fork, upper ? .078 : .105, .055);
    limb(fork, tip, .057, .021);
    for (let j = 0; j < 5; j++) {
      const fraction = .14 + j * .18;
      const origin = fork.clone().lerp(tip, fraction);
      const side = j % 2 === 0 ? 1 : -1;
      const twigTip = origin.clone().addScaledVector(cross, side * (.67 - fraction * .24))
        .addScaledVector(heading, .31).addScaledVector(up, .30);
      limb(origin, twigTip, .031, .008);
      for (let k = 0; k < 5; k++) {
        const position = origin.clone().lerp(twigTip, .30 + .16 * k)
          .addScaledVector(heading, (k % 2 === 0 ? .19 : -.19))
          .addScaledVector(up, Math.sin(k * 4 + i) * .15);
        leaves.push({
          position,
          rotation: new T.Euler(Math.sin(j + k * 2) * .65, -angle + k * .62, Math.cos(i + k) * .55),
          size: .23 + .09 * Math.sin(i * 13 + j * 7 + k * 5),
        });
      }
      if (j % 2 === 0) {
        fruits.push(twigTip.clone().addScaledVector(up, -.15));
        limb(twigTip, fruits[fruits.length - 1], .009, .006);
      }
    }
  }

  const canopy = new T.InstancedMesh(blade, foliage, leaves.length);
  canopy.castShadow = true;
  crown.add(canopy);
  const apples = new T.InstancedMesh(new T.SphereGeometry(.096, 10, 8), fruitSkin, fruits.length);
  crown.add(apples);
  const drifting = new T.InstancedMesh(blade, foliage, 100);
  drifting.frustumCulled = false;
  crown.add(drifting);
  const summer = summerColors.map(color => new T.Color(color));
  const autumn = autumnColors.map(color => new T.Color(color));
  const blend = new T.Color();
  const smooth = T.MathUtils.smoothstep;

  return (time: number, fall: number, thaw: number) => {
    const leafLoss = smooth(time, 53, 64);
    const regrowth = smooth(time, 77, 85);
    canopy.count = Math.round(leaves.length * (1 - leafLoss * (1 - regrowth)));
    for (let i = 0; i < canopy.count; i++) {
      const leaf = leaves[i * 89 % leaves.length];
      dummy.position.copy(leaf.position);
      dummy.rotation.copy(leaf.rotation);
      dummy.scale.set(.98, .23, .64).multiplyScalar(leaf.size * (1 - thaw * .28));
      dummy.updateMatrix();
      canopy.setMatrixAt(i, dummy.matrix);
      const color = i % 3;
      canopy.setColorAt(i, blend.copy(summer[color]).lerp(autumn[color], fall * (1 - thaw)));
    }
    canopy.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;

    const ripeness = fall * (1 - smooth(time, 58, 60));
    apples.visible = ripeness > 0;
    if (apples.visible) {
      for (let i = 0; i < fruits.length; i++) {
        dummy.position.copy(fruits[i]);
        dummy.scale.setScalar(ripeness);
        dummy.updateMatrix();
        apples.setMatrixAt(i, dummy.matrix);
      }
      apples.instanceMatrix.needsUpdate = true;
    }

    drifting.visible = time > 46 && time < 64;
    if (!drifting.visible) return;
    for (let i = 0; i < drifting.count; i++) {
      const source = leaves[i * 83 % leaves.length].position;
      const age = ((time - 46) * .23 + i * .618034) % 1;
      const fade = smooth(age, 0, .09) * (1 - smooth(age, .73, 1)) *
        smooth(time, 46, 49) * (1 - smooth(time, 61, 64));
      dummy.position.copy(source);
      dummy.position.x += -age * (1.2 + i % 5 * .36) + Math.sin(i + age * 9) * age * .32;
      dummy.position.y -= age * (2.8 + i % 7 * .29);
      dummy.position.z += age * (i % 7 - 1) * .32;
      dummy.rotation.set(i + time * 1.9, i * .37 + time, i + age * 8);
      dummy.scale.set(.12, .034, .063).multiplyScalar(fade);
      dummy.updateMatrix();
      drifting.setMatrixAt(i, dummy.matrix);
      drifting.setColorAt(i, autumn[i % 3]);
    }
    drifting.instanceMatrix.needsUpdate = true;
    if (drifting.instanceColor) drifting.instanceColor.needsUpdate = true;
  };
}
