import * as T from 'three';
import {createShoreLife} from './shoreLife';
import {createTrade,prop} from './riverTrade';
import {createFruitTree} from './fruitTree';
import {summerLevel, autumnLevel as low, seasonalRise as rise, type reservoirStage} from './reservoir';
import type {Point} from './timeline';
import type {createActivities} from './activities';

const smooth = T.MathUtils.smoothstep;

export function createSeasons(scene: T.Scene, model: T.Group, water: T.MeshStandardMaterial,
  horizon: T.Mesh, boat: T.Group, fruitTreeCrown: Point, figure: ReturnType<typeof createActivities>['figure']) {
  const fruitTree = createFruitTree(scene, fruitTreeCrown);
  const river = model.children.find(layer => layer.name.includes('historical stage'))!;
  const openWater = water.color.clone();
  const snowWhite = new T.Color('#ebf2f5');
  const autumn = new T.Group(), winter = new T.Group(), spring = new T.Group();
  scene.add(autumn, winter, spring);
  const surfaces: {material: T.MeshStandardMaterial; base: T.Color; leaves: boolean}[] = [];
  for (const layer of model.children) {
    const leaves = /planting|vegetation/i.test(layer.name);
    if (!leaves && !/roof|terraces|ramp|foreshore|stairs|sidewalk|deck planks|retaining/i.test(layer.name)) continue;
    for (const mesh of layer.children) {
      if (!(mesh instanceof T.Mesh) || mesh.userData.materialKind === 'bark') continue;
      const material = mesh.material.clone();
      mesh.material = material;
      surfaces.push({material, base: material.color.clone(), leaves});
    }
  }

  const ice = prop(winter, new T.PlaneGeometry(620, 470), '#c2dae1', 0, low + .04, 215);
  ice.rotation.x = -Math.PI / 2;
  ice.material.transparent = true;
  ice.material.depthWrite = false;
  const shoreLife = createShoreLife(autumn,winter,figure,low);
  const trade = createTrade(autumn,boat,figure);
  const flakes = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(1500*3),3);
  flakes.setAttribute('position',positions);
  const snow = new T.Points(flakes,new T.PointsMaterial({color:0xe3edf8,size:.058,transparent:true}));
  snow.frustumCulled = false;
  winter.add(snow);
  // Extend the flood across the dry bank beyond the trimmed summer water mesh.
  const flood = new T.Mesh(new T.PlaneGeometry(280,160),water);
  flood.rotation.x = -Math.PI/2;
  spring.add(flood);
  // The levee separates the reservoir from the lower streets. The water plane
  // starts inside its crest, parallel to the outer bank in the Rhino section.
  const reservoir = new T.Mesh(new T.PlaneGeometry(1800, 950), water);
  const bankAngle = -Math.atan(.616);
  reservoir.rotation.set(-Math.PI / 2, bankAngle, 0, 'YXZ');
  reservoir.position.set(475 * Math.sin(bankAngle), 0, 24 + 475 * Math.cos(bankAngle));
  scene.add(reservoir);
  const rust = new T.Color('#b46124');
  const green = new T.Color('#739648');
  const sky = scene.children.find(object => object.type === 'Sky' || 'isSky' in object);
  const overcast = new T.Color('#91a8bb');
  const frozen = new T.Color('#b7d4dc');
  const reservoirTint = new T.Color('#507074');
  return (t: number, study?: ReturnType<typeof reservoirStage>) => {
    const fall = study?.fall ?? smooth(t,45,52);
    const freeze = smooth(t,60,65);
    const thaw = smooth(t,75,80);
    const snowCover = study?.snow ?? (freeze * (1-thaw));
    const level = study?.level ?? (summerLevel + (low-summerLevel)*fall + rise*smooth(t,76,88));
    reservoir.visible = !!study?.bankBuilt;
    reservoir.position.y = level;
    river.visible = horizon.visible = !reservoir.visible;
    river.position.y = level - summerLevel;
    horizon.position.y = level - .05;
    flood.position.set(0,level-.018,30);
    spring.visible = !study ? t > 76 : !study.bankBuilt && level > summerLevel;

    water.color.copy(openWater).lerp(frozen,snowCover).lerp(reservoirTint,study?.filling ?? 0);
    water.roughness = .58 + .36*snowCover;
    for (const surface of surfaces) {
      const color = surface.material.color.copy(surface.base);
      if (surface.leaves) color.lerp(rust,fall).lerp(green,thaw);
      color.lerp(snowWhite,snowCover*.94);
    }
    autumn.visible = !study && t > 45 && t < 60;
    winter.visible = study ? study.snow > 0 : t >= 60 && t < 80;
    ice.material.opacity = snowCover;
    if (sky) {
      sky.visible = snowCover < .04;
      scene.background = sky.visible ? null : overcast;
    }
    if (!study) shoreLife(t);
    else shoreLife(0);
    trade(t,level);
    if (study) boat.visible = false;
    fruitTree(t, fall, thaw);
    if (winter.visible) {
      snow.material.opacity = study?.snow ?? smooth(t,60,62)*(1-smooth(t,73,77));
      for(let i=0;i<positions.count;i++) {
        positions.setXYZ(i, i*7.135%35-26+Math.sin(t+i), -55-((t-60)*1.54+i*1.317)%20, i*3.57%85-35);
      }
      positions.needsUpdate = true;
    }
    return level;
  };
}
