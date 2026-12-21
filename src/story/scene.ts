import * as THREE from 'three';
import {createCathedralShot} from './cathedral';
import {createCarts} from './carts';
import {loadMill} from './mill';
import {c3Start, cathedralStart, constructionStart, reservoirStage} from './reservoir';
import {createTransition, loadEmbankment, readMesh, type MeshBatch} from './embankment';
import {createSeasons} from './seasons';
import {Sky} from 'three/addons/objects/Sky.js';
import {createActivities} from './activities';
import {apertureAt, isWalking, sampleCamera, toThree, type Point} from './timeline';

const assetPath = '/assets/models/story/story';
type SavedCamera = 'photo2' | 'photo3';
export type WaterfrontView = SavedCamera | 'auto';
type SavedView = {
  position: Point; direction: Point; up: Point;
  frustum: {near: number; top: number; right: number};
};
type Batch = MeshBatch & {
  layer: string; layerIndex: number; material: string; color: Point;
};
type StoryManifest = {
  binaryBytes: number;
  groups: Batch[];
  patientGuide: Point[];
  fruitTreeCrown: Point;
} & Record<SavedCamera, SavedView>;

async function loadAssets() {
  const [metadata, mesh] = await Promise.all([fetch(assetPath + '.json'), fetch(assetPath + '.bin')]);
  if (!metadata.ok || !mesh.ok) throw new Error(`Story export unavailable (${metadata.status}, ${mesh.status})`);
  const manifest: StoryManifest = await metadata.json();
  const bytes = await mesh.arrayBuffer();
  if (bytes.byteLength !== manifest.binaryBytes || manifest.patientGuide?.length < 17) {
    throw new Error('Story mesh and route do not match the export manifest.');
  }
  return {manifest, bytes};
}

// The promenade is a single Rhino surface. Close its exposed edge at the street junction.
function closePromenadeEdge(surface: THREE.BufferGeometry) {
  const positions = surface.getAttribute('position');
  const indices = surface.index!;
  const edges = new Map<string, [number, number]>();
  const keys = Array.from({length: positions.count}, (_, i) =>
    [positions.getX(i), positions.getY(i), positions.getZ(i)].map(value => value.toFixed(4)).join(','));
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const key = [keys[from], keys[to]].sort().join('|');
      if (edges.has(key)) edges.delete(key);
      else edges.set(key, [from, to]);
    }
  }

  const faces: number[] = [];
  for (const [from, to] of edges.values()) {
    const a = new THREE.Vector3().fromBufferAttribute(positions, from);
    const b = new THREE.Vector3().fromBufferAttribute(positions, to);
    if (Math.min(a.x, b.x) > 12 || Math.min(a.z, b.z) > -23) continue;
    const lowerA = a.clone().add(new THREE.Vector3(0, -1.25, 0));
    const lowerB = b.clone().add(new THREE.Vector3(0, -1.25, 0));
    for (const vertex of [a, b, lowerB, a, lowerB, lowerA]) faces.push(...vertex.toArray());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export async function createStoryScene(host: HTMLElement) {
  const scene = new THREE.Scene();
  const [{manifest, bytes}, mill, bank] = await Promise.all([loadAssets(), loadMill(scene), loadEmbankment(scene)]);
  scene.fog = new THREE.FogExp2('#c3d1c7', .0024);
  const camera = new THREE.PerspectiveCamera(49, 1, .035, 1600);
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  host.replaceChildren(renderer.domElement);

  const sky = new Sky();
  sky.scale.setScalar(1400);
  const sunlight = new THREE.Vector3(-.42, .64, .65);
  sky.material.uniforms.sunPosition.value.set(-.58, .68, -.44);
  sky.material.uniforms.turbidity.value = 2.5;
  sky.material.uniforms.rayleigh.value = 1.75;
  scene.add(sky, new THREE.HemisphereLight('#e2effb', '#a69374', 1.6));
  const sun = new THREE.DirectionalLight('#fff1d5', 2.5);
  sun.target.position.copy(toThree([-15, 17, -68]));
  sun.position.copy(sun.target.position).addScaledVector(sunlight, 75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -47, right: 47, top: 47, bottom: -47, near: 1, far: 150});
  sun.shadow.normalBias = .03;
  sun.shadow.bias = -.00012;
  scene.add(sun, sun.target);

  const model = new THREE.Group();
  model.name = 'story.3dm historical layers';
  const boat = new THREE.Group();
  boat.name = '02_Open rowboat';
  const boatPivot = toThree([-26.25, -21.35, -73.4]);
  boat.position.copy(boatPivot);
  const waterTime = {value: 0};
  const water = new THREE.MeshStandardMaterial({color: '#57878e', roughness: .58, metalness: .10, side: THREE.DoubleSide});
  water.onBeforeCompile = shader => {
    shader.uniforms.storyTime = waterTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 riverPosition;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nriverPosition = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying vec3 riverPosition; uniform float storyTime;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec2 p = riverPosition.xz;
      float ripple = sin(dot(p, vec2(.83, 3.4)) - storyTime * 1.4 + 1.6 * sin(p.x * .23 + p.y * .7));
      float crossWave = sin(dot(p, vec2(-1.6, 5.8)) + storyTime * 1.9 + sin(p.y * .52));
      float detail = 1.0 - smoothstep(12.0, 160.0, distance(cameraPosition, riverPosition));
      detail *= 1.0 - .62 * smoothstep(110.0, 120.0, storyTime);
      normal = normalize(normal + vec3(ripple, crossWave, 0.0) * detail * .035);
      diffuseColor.rgb *= 1.0 + detail * (.065 * ripple + .025 * crossWave);
    `);
  };
  const layers = new Map<string, THREE.Group>();
  const materials = new Map<string, THREE.Material>();

  for (const batch of manifest.groups) {
    const geometry = readMesh(batch,bytes);
    const paving = batch.material === 'ramp';
    const key = batch.layerIndex === 70 ? 'cart' : paving ? 'shared ramp paving' : `${batch.material}:${batch.color.join(',')}`;
    let material = materials.get(key);
    if (!material) {
      const [r, g, b] = batch.color.map(channel => channel / 255);
      const color = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
      material = batch.material === 'water' ? water : new THREE.MeshStandardMaterial({
        color, roughness: .9, side: THREE.DoubleSide,
        transparent: batch.material === 'glass',
        opacity: batch.material === 'glass' ? .13 : 1,
        depthWrite: batch.material !== 'glass',
      });
      materials.set(key, material);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.materialKind = batch.material;
    mesh.castShadow = batch.material === 'solid' || batch.material === 'bark';
    mesh.receiveShadow = batch.material !== 'glass';
    let layer = layers.get(batch.layer);
    if (!layer) {
      layer = new THREE.Group();
      layer.name = batch.layer;
      layers.set(batch.layer, layer);
      (batch.layer.includes('::02_Open rowboat::') ? boat : model).add(layer);
    }
    if (layer.parent === boat) mesh.position.copy(boatPivot).negate();
    layer.add(mesh);
    if (paving && batch.layerIndex === 85) {
      const seam = closePromenadeEdge(geometry);
      layer.add(new THREE.Mesh(seam, material));
    }
  }

  // Extend under the edge of the modeled river to the fogged horizon.
  const distantWater = new THREE.Mesh(new THREE.PlaneGeometry(1800, 920), water);
  distantWater.rotation.x = -Math.PI / 2;
  distantWater.position.copy(toThree([0, -457, -74.11]));
  scene.add(distantWater, model, boat);
  const summer = new THREE.Group();
  scene.add(summer);
  const activities = createActivities(summer);
  const carts = createCarts(model);
  const seasons = createSeasons(scene, model, water, distantWater, boat, manifest.fruitTreeCrown, activities.figure);
  const isNarrow = () => camera.aspect < 1.15;

  function resize() {
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
  }

  const standardUp = new THREE.Vector3(0, 1, 0);
  function savedCamera(photo: SavedView) {
    const eye = toThree(photo.position);
    return {
      eye, target: eye.clone().add(toThree(photo.direction)), up: toThree(photo.up),
      verticalFov: THREE.MathUtils.radToDeg(2 * Math.atan(photo.frustum.top / photo.frustum.near)),
      horizontalTan: photo.frustum.right / photo.frustum.near,
    };
  }
  const cameras = {photo2: savedCamera(manifest.photo2), photo3: savedCamera(manifest.photo3)};
  const cathedral = createCathedralShot(scene,model,activities.figure);
  const transition = createTransition(scene, model, activities.figure, bank);
  let shadowStage = -1;
  const cartLayer = model.children.find(layer => layer.name.includes('Water and freight carts'))!;
  const viewDirection = new THREE.Vector3();
  const viewTarget = new THREE.Vector3();
  function draw(time: number, waterfrontView: WaterfrontView = 'auto') {
    const timeLapse = time >= c3Start;
    const pose = sampleCamera(time, manifest.patientGuide);
    if (pose) {
      const yaw = THREE.MathUtils.degToRad(pose.yaw);
      const pitch = THREE.MathUtils.degToRad(pose.pitch);
      const stride = Math.sin(time * 12) * .018;
      camera.position.copy(pose.eye);
      if (isWalking(time)) camera.position.y += stride;
      camera.up.copy(standardUp);
      viewDirection.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(viewTarget.copy(camera.position).add(viewDirection));
      camera.fov = THREE.MathUtils.lerp(47, 54, apertureAt(time));
    } else if (waterfrontView === 'auto' && ((time >= 52 && time < 60) || (time >= 67 && time < 75))) {
      const winter = time >= 67;
      // Keep the arriving cart in the wide composition, then follow the
      // shoreline towards the anglers as the horses head back up the ramp.
      const push = THREE.MathUtils.smoothstep(time - (winter ? 67 : 52), .75, 7.8);
      const mix = (a:number,b:number) => THREE.MathUtils.lerp(a,b,push);
      camera.position.set(mix(-24.05,-20),mix(-71.25,winter ? -71.5 : -71.78),mix(21.3,25.3));
      camera.up.copy(standardUp);
      camera.lookAt(mix(-15,winter ? -15.2 : -15.4),mix(-73.27,winter ? -73.45 : -73.18),
        mix(winter ? 28 : 27.3,winter ? 31.4 : 29.48));
      camera.fov = Math.max(mix(47,44), THREE.MathUtils.radToDeg(2*Math.atan(.75/camera.aspect)));
    } else {
      const photo = cameras[timeLapse ? 'photo2' : waterfrontView === 'auto' ? 'photo3' : waterfrontView];
      camera.position.copy(photo.eye);
      camera.up.copy(photo.up);
      camera.lookAt(photo.target);
      const fit = THREE.MathUtils.radToDeg(2 * Math.atan(photo.horizontalTan / camera.aspect));
      camera.fov = isNarrow() ? fit : photo.verticalFov;
      if (timeLapse) {
        // Keep the Rhino Photo 2 eye and a matched frame across both pulls.
        const tilt = THREE.MathUtils.smoothstep(time, 99.6, 101);
        camera.lookAt(viewTarget.copy(photo.target).addScaledVector(standardUp, -.19 * tilt));
        camera.fov += 5 * tilt;
      }
    }
    const departure = THREE.MathUtils.smoothstep(time, 34, 44);
    boat.position.copy(boatPivot).addScaledVector(viewDirection.set(2.3, 0, 7.7), departure);
    boat.position.y += Math.sin(time * 1.8) * .035;
    boat.rotation.y = .18 * departure;
    waterTime.value = time;
    activities.update(time, boat.position);
    summer.visible = time <= 45;
    cartLayer.visible = !timeLapse;
    const study = timeLapse ? reservoirStage(time < constructionStart ? Math.min(constructionStart, c3Start+(time-c3Start)*12/7) : time) : undefined;
    if (!timeLapse) carts(time);
    const level = seasons(study?.seasonTime ?? time, study);
    mill(time, level, camera);
    const stage = transition(time,camera) + (time >= cathedralStart+1 ? 3 : 0);
    cathedral(time,camera);
    if (shadowStage !== stage) {
      shadowStage = stage;
      renderer.shadowMap.needsUpdate = true;
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  resize();
  return {resize, draw, camera, model};
}
