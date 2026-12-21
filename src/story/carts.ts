import {contact} from './contact';
import * as T from 'three';

// The two lanes meet at the lower filling point and turn on the upper terrace.
// Coordinates are in the story scene's X,Z plane. The ramp supplies the height.
const circuit = new T.CatmullRomCurve3([
  [-13.9,24.6], [-15.45,20.1], [-13,14], [-7,7], [-3.3,0], [-2.2,-12],
  [-1.15,-25], [-1,-38], [1.3,-44], [2.65,-38], [2,-24],
  [1.35,-12], [.55,2], [-.1,12], [-4,21], [-9.7,25.6],
].map(([x,z]) => new T.Vector3(x,0,z)), true);
const lap = 48, stop = 5, travel = lap - stop;
const radius = .55;

export function cartMotion(time: number, arrival: number) {
  const phase = T.MathUtils.euclideanModulo(time - arrival, lap);
  const t = Math.max(0, phase - stop);
  // Integrate the one-second acceleration and braking ramps. Count full laps
  // too, so wheel angles and gait stay continuous on either side of the stop.
  const progress = (t < 1 ? .5*t*t : t > travel-1 ? travel-1-.5*(travel-t)**2 : t-.5) / (travel-1);
  const distance = (Math.floor((time-arrival)/lap) + progress) * circuit.getLength();
  return {progress, distance, speed: Math.min(1,t,travel-t)};
}

const colors: Record<string,string> = {
  oak:'#a47040', staves:'#cf9855', iron:'#4a4842', leather:'#39271f', skin:'#cd9168',
  mane:'#493328', bay:'#754533', grey:'#d5c8ae', chestnut:'#a85831', coat:'#42596a', trousers:'#453f39',
};

// Project grain in vehicle space so it travels with the wood, including the
// original curved barrel, which has no texture coordinates in the Rhino export.
function finish(surface: string, single: boolean) {
  const wood = surface === 'oak' || surface === 'staves';
  const material = new T.MeshStandardMaterial({
    color: surface === 'coat' && single ? '#995032' : colors[surface],
    side:T.DoubleSide, roughness: surface === 'iron' ? .46 : .84, metalness: surface === 'iron' ? .56 : 0,
  });
  if (wood || ['bay','grey','chestnut'].includes(surface)) {
    const barrel = surface === 'staves';
    material.customProgramCacheKey = () => 'cart-' + surface;
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 timber;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntimber = position;');
      shader.fragmentShader = 'varying vec3 timber;\n' + shader.fragmentShader
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float u = ${barrel ? 'atan(timber.y - 1.2, timber.x) * 3.81972' : '(timber.x + timber.y * .71) * 9.0'};
          float grain = sin(u*23.0 + 2.0*sin(timber.z*6.0+u*3.0) + sin(timber.z*15.0));
          float mottling = sin(timber.z*17.0+sin(u*4.0))*sin(u*8.0);
          diffuseColor.rgb *= 1.0 + ${wood ? '.105' : '.034'} * (grain + .55*mottling);
          ${barrel ? 'diffuseColor.rgb *= .63 + .37*smoothstep(.01,.07,abs(fract(u)-.5));' : ''}
        `);
    };
  }
  return material;
}

function rig(layer: T.Group, name: string, arrival: number, height: (x:number,z:number)=>number) {
  const single = name === 'barrel';
  const root = new T.Group();
  root.name = single ? 'Barrel water cart' : 'Paired freight wagon';
  const parts = new Map<string,T.Group>();
  const materials = new Map<string,T.MeshStandardMaterial>();
  for (const child of [...layer.children]) {
    if (!(child instanceof T.Mesh)) continue;
    const [,cart,part,surface] = child.userData.materialKind.split('/');
    if (cart !== name) continue;
    if (!materials.has(surface)) materials.set(surface,finish(surface,single));
    child.material = materials.get(surface);
    if (!parts.has(part)) {
      const group = new T.Group();
      group.name = part;
      root.add(group);
      parts.set(part,group);
    }
    parts.get(part)!.add(child);
  }
  layer.add(root);
  const wheels = Array.from({length:4}, (_,i)=>parts.get('wheel'+i)!);
  const hubs = wheels.map(w => new T.Box3().setFromObject(w).getCenter(new T.Vector3()));
  const origin = hubs.reduce((v,p)=>v.add(p),new T.Vector3()).multiplyScalar(.25);
  const forward = hubs[0].clone().sub(hubs[2]);
  const yaw = Math.atan2(forward.x,forward.z);
  const up = new T.Vector3(0,1,0);
  // The source meshes are already parked on two different slopes. Remove
  // their baked elevation before fitting the travelling rigs to the road.
  const pitch = (hubs[0].y-hubs[2].y)/Math.hypot(forward.x,forward.z);
  const roll = (hubs[1].y-hubs[0].y)/1.4;
  for (const [part,group] of parts) {
    const wheel = part.startsWith('wheel');
    const hub = wheel ? hubs[Number(part.slice(-1))] : origin;
    for (const mesh of group.children as T.Mesh[]) {
      const geo = mesh.geometry;
      geo.translate(-hub.x,-hub.y,-hub.z).rotateY(-yaw);
      const pos = geo.getAttribute('position');
      if (!wheel) {
        for (let i=0;i<pos.count;i++) {
          pos.setY(i,pos.getY(i)+radius-pitch*pos.getZ(i)-roll*pos.getX(i));
        }
      }
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
    }
    if (wheel) {
      group.position.copy(hub).sub(origin).applyAxisAngle(up,-yaw);
      group.position.y = radius;
    } else if (part.startsWith('leg') || part.startsWith('stride')) {
      const bounds = new T.Box3().setFromObject(group);
      const pivot = bounds.getCenter(new T.Vector3());
      pivot.y = bounds.max.y;
      group.position.copy(pivot);
      group.scale.y = pivot.y/(pivot.y-bounds.min.y);
      for (const mesh of group.children as T.Mesh[]) mesh.geometry.translate(-pivot.x,-pivot.y,-pivot.z);
    }
  }
  const driver = parts.get('driver')!;
  const strides = [...parts].filter(([key])=>key.startsWith('stride')).map(([,leg])=>leg);
  const feetAt = new T.Box3().setFromObject(driver);
  const anchor = feetAt.getCenter(new T.Vector3());
  anchor.y = single ? 0 : feetAt.min.y;
  driver.position.copy(anchor);
  for (const mesh of driver.children as T.Mesh[]) mesh.geometry.translate(-anchor.x,-anchor.y,-anchor.z);
  for (const stride of strides) {
    stride.position.sub(anchor);
    driver.add(stride);
  }
  if (single) contact(driver,0,0,.69,.54,.03);
  const upright = new T.Quaternion();
  const legs = [...parts].filter(([key])=>key.startsWith('leg'))
    .map(([,leg]) => ({leg, length: leg.position.y / leg.scale.y}));
  contact(root,0,0,2.78,3.5,.041);
  for (const wheel of wheels) contact(root,wheel.position.x,wheel.position.z,.46,.83,.039);
  const feet = legs.map(({leg})=>contact(root,leg.position.x,leg.position.z,.44,.48));
  const point = new T.Vector3(), ahead = new T.Vector3(), right = new T.Vector3();
  const normal = new T.Vector3(), matrix = new T.Matrix4();
  return (time: number) => {
    const {progress,distance,speed} = cartMotion(time,arrival);
    circuit.getPointAt(progress,point);
    circuit.getTangentAt(progress,ahead);
    upright.setFromAxisAngle(up,Math.atan2(ahead.x,ahead.z));
    right.set(ahead.z,0,-ahead.x);
    const ground = (side:number,along:number) => height(point.x + side*right.x + along*ahead.x,
      point.z + side*right.z + along*ahead.z);
    const front = ground(0,.76), rear = ground(0,-.76);
    root.position.set(point.x,(front+rear)/2,point.z);
    right.y = (ground(.7,0)-ground(-.7,0))/1.4;
    ahead.y = (front-rear)/1.52;
    normal.crossVectors(ahead,right).normalize();
    right.crossVectors(normal,ahead).normalize();
    root.quaternion.setFromRotationMatrix(matrix.makeBasis(right,normal,ahead.normalize()));
    for (const wheel of wheels) wheel.rotation.x = distance/radius;
    // The bed tilts across the bank. The carrier stays upright alongside it.
    driver.quaternion.copy(root.quaternion).invert().multiply(upright);
    if (single) {
      driver.position.y = (ground(anchor.x,anchor.z)-root.position.y
        -right.y*anchor.x-ahead.y*anchor.z)/normal.y;
      strides[0].rotation.x = .33*speed*Math.sin(distance*3.25);
      strides[1].rotation.x = -strides[0].rotation.x;
    }
    for (const [i,{leg,length}] of legs.entries()) {
      const gait = distance*3.25 + [0,Math.PI,Math.PI,0][i%4] + Math.floor(i/4)*.85;
      leg.rotation.x = .31*speed*Math.sin(gait);
      const y = ground(leg.position.x, leg.position.z) - root.position.y;
      const plane = right.y*leg.position.x + ahead.y*leg.position.z;
      feet[i].position.y = y-plane+.037;
      feet[i].position.z = leg.position.z - Math.sin(leg.rotation.x)*leg.position.y;
      leg.scale.y = (leg.position.y + plane-y - .07*speed*Math.max(0,Math.cos(gait)))/length;
    }
  };
}

export function createCarts(model:T.Group) {
  const layer = model.children.find(l=>l.name.includes('Water and freight carts')) as T.Group;
  const ramp = model.children.find(l=>l.name.endsWith('::Water ramp'))!;
  const ground = model.children.filter(l=>/Graded upper terraces|Continuous foreshore/.test(l.name));
  const ray = new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  function height(x:number,z:number) {
    ray.ray.origin.set(x,0,z);
    const hit = ray.intersectObject(ramp,true)[0] ?? ray.intersectObjects(ground,true)[0];
    if (hit) return hit.point.y;
    // A narrow gap between Rhino surfaces at the top junction can fall under
    // a hoof. Sample the same cross-section inside the paving.
    ray.ray.origin.x = 0;
    return ray.intersectObject(ramp,true)[0].point.y;
  }
  const barrel = rig(layer,'barrel',52,height);
  const pair = rig(layer,'pair',67,height);
  return (t:number) => { barrel(t); pair(t); };
}
