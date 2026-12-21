import * as THREE from 'three';
import {toThree} from './timeline';

// Interpretive staging placed beside the model's timber landing and historical waterline.
export function createActivities(scene: THREE.Group) {
  const skin = new THREE.MeshStandardMaterial({color: '#c79270', roughness: .88});
  const cloth = new THREE.MeshStandardMaterial({color: '#e6dcc0', side: THREE.DoubleSide});
  const rippleMaterial = new THREE.MeshBasicMaterial({
    color: '#d5e7e1', transparent: true, opacity: .55, depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headGeometry = new THREE.SphereGeometry(.105, 10, 8);
  const bodyGeometry = new THREE.CapsuleGeometry(.155, .35, 4, 8);
  const armGeometry = new THREE.CapsuleGeometry(.045, .29, 4, 8);
  const legGeometry = new THREE.CapsuleGeometry(.06, .68, 4, 8);
  const footGeometry = new THREE.SphereGeometry(.1, 8, 6);
  const droplets = Array.from({length: 5}, () => {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 4), rippleMaterial);
    scene.add(drop);
    return drop;
  });

  function figure(color: string, parent: THREE.Group = scene) {
    const group = new THREE.Group();
    parent.add(group);
    const dress = new THREE.MeshStandardMaterial({color});
    const torso = new THREE.Mesh(bodyGeometry, dress);
    torso.position.y = 1.14;
    const head = new THREE.Mesh(headGeometry, skin);
    head.position.y = 1.54;
    const arms = [-1, 1].map(side => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * .18, 1.36, 0);
      const arm = new THREE.Mesh(armGeometry, skin);
      arm.position.y = -.16;
      shoulder.add(arm);
      group.add(shoulder);
      return shoulder;
    });
    const legs = [-1, 1].map(side => {
      const hip = new THREE.Group();
      hip.position.set(side * .092, .84, 0);
      const leg = new THREE.Mesh(legGeometry, dress);
      leg.position.y = -.43;
      const foot = new THREE.Mesh(footGeometry, dress);
      foot.scale.set(.64, .4, 1.05);
      foot.position.set(0, -.8, .06);
      hip.add(leg, foot);
      group.add(hip);
      return hip;
    });
    group.add(torso, head);
    return {group, arms, legs, head, torso};
  }

  const washer = figure('#905e56');
  const bather = figure('#343e43');
  const rower = figure('#72634c');
  const swimmers = [figure('#4c5f5a'), figure('#7f5550')];
  const sheetGeometry = new THREE.PlaneGeometry(.66, .67, 10, 8);
  const sheet = new THREE.Mesh(sheetGeometry, cloth);
  scene.add(sheet);
  const ripples = swimmers.map(() => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.36, .39, 36), rippleMaterial.clone());
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    return ring;
  });

  function update(time: number, boat: THREE.Vector3) {
    const action = Math.max(0, time - 28);
    washer.group.position.copy(toThree([-14.1, -9.5, -71.31]));
    washer.group.rotation.y = .7;
    washer.arms[0].rotation.x = -1.3 + .2 * Math.sin(action * 2.4);
    washer.arms[1].rotation.x = -1.3 - .2 * Math.sin(action * 2.4);
    sheet.position.copy(washer.group.position).add(new THREE.Vector3(.17, .93, .28));
    sheet.rotation.set(-.25, .7, .15 * Math.sin(action * 2.4));
    const vertices = sheetGeometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      vertices.setZ(i, .028 * Math.sin(vertices.getX(i) * 18 + action * 3 + vertices.getY(i) * 5));
    }
    vertices.needsUpdate = true;
    droplets.forEach((drop, index) => {
      const fall = (action * (1.25 + index * .06) + index * .17) % 1;
      drop.position.copy(sheet.position).add(new THREE.Vector3(
        (index - 2) * .073, -.29 - .5 * fall * fall, (index - 2) * -.045,
      ));
    });
    const step = THREE.MathUtils.smoothstep(time, 31, 38);
    bather.group.position.copy(toThree([-23.6 - step, -20.85 + step * .9, -73.55 + step * .58]));
    bather.legs[0].rotation.x = .36 * (1 - step) * Math.sin(action * 6);
    bather.legs[1].rotation.x = -bather.legs[0].rotation.x;
    rower.group.position.copy(boat).add(new THREE.Vector3(-.65, -.49, .07));
    rower.group.rotation.y = 1.4;
    rower.arms[0].rotation.x = -1.6 + .45 * Math.sin(action * 2);
    rower.arms[1].rotation.x = rower.arms[0].rotation.x;
    swimmers.forEach(({group, arms}, i) => {
      const wave = action * 2.5 + i;
      group.scale.setScalar(.72);
      group.position.copy(toThree([-24.5 + i * 2.7 + action * .08, -24.5 + i * 1.6, -74.99 + .085 * Math.sin(wave)]));
      arms[0].rotation.x = wave;
      arms[1].rotation.x = wave + Math.PI;
      const phase = (action * .65 + i * .3) % 1;
      const ring = ripples[i];
      ring.position.set(group.position.x, -74.045, group.position.z);
      ring.scale.setScalar(.75 + 1.05 * phase);
      ring.material.opacity = .45 * (1 - phase);
    });
  }

  return {update, figure};
}
