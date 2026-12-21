import * as T from 'three';
import {contact} from './contact';
import {prop, spar, type Figure} from './riverTrade';
import {bankInPlace, closeUp, constructionStart, questionsStart, railStart, returnStart} from './reservoir';

const smooth = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;
const v = (x:number, y:number, z:number) => new T.Vector3(x,y,z);
const up = v(0,1,0);
const stone = '#bbbab2', charcoal = '#302f2b', leather = '#53362a', skin = '#c79270';
const colors: Record<number,string> = {
  117:'#93945d',118:'#c6beb1',119:'#a39e91',120:'#787468',121:'#877f73',
  122:'#aaa18d',123:'#726c62',124:'#9d9685',127:'#a8a59c',128:'#ece7d7',
  129:'#565e61',130:'#335976',132:'#3c4140',137:'#989861',138:'#88857e',
  139:'#b4aa94',140:'#5a554a',141:'#373731',142:'#948f84',
};

export type MeshBatch = {
  vertices:number; indices:number; positionOffset:number; normalOffset:number; indexOffset:number;
};
export function readMesh(batch:MeshBatch, bytes:ArrayBuffer) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(bytes, batch.positionOffset, batch.vertices * 3), 3));
  geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(bytes, batch.normalOffset, batch.vertices * 3), 3));
  geometry.setIndex(new T.BufferAttribute(new Uint32Array(bytes, batch.indexOffset, batch.indices), 1));
  return geometry;
}

export async function loadEmbankment(scene:T.Scene) {
  const path = '/assets/models/story/embankment';
  const [info, data] = await Promise.all([fetch(path+'.json'),fetch(path+'.bin')]);
  if (!info.ok || !data.ok) throw new Error('Missing story.3dm embankment export');
  const manifest: {binaryBytes:number; groups:(MeshBatch & {layerIndex:number;layer:string})[]} = await info.json();
  const bytes = await data.arrayBuffer();
  if (bytes.byteLength !== manifest.binaryBytes) throw new Error('Incomplete embankment mesh');
  const bank = new T.Group();
  bank.name = 'story.3dm · Modern embankment';
  const edge = new T.Plane(v(-1,0,0),0);
  for (const batch of manifest.groups) {
    const mat = new T.MeshStandardMaterial({color:colors[batch.layerIndex], roughness:.92,
      side:T.DoubleSide, clippingPlanes:[edge]});
    // The plaza and drain covers share coplanar faces with the upper ground.
    if (batch.layerIndex===138 || batch.layerIndex===142) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = mat.polygonOffsetUnits = batch.layerIndex===138 ? -1 : -2;
    }
    const mesh = new T.Mesh(readMesh(batch,bytes),mat);
    mesh.name = batch.layer;
    mesh.castShadow = mesh.receiveShadow = true;
    bank.add(mesh);
  }
  scene.add(bank);
  return {bank,edge};
}

function box(parent:T.Object3D, w:number,h:number,d:number,color:string,x:number,y:number,z:number) {
  return prop(parent,new T.BoxGeometry(w,h,d),color,x,y,z);
}
function ball(parent:T.Object3D,r:number,color:string,x:number,y:number,z:number) {
  return prop(parent,new T.SphereGeometry(r,12,9),color,x,y,z);
}

// Two files of uniformed figures lean back against taut lines. The knots move
// with the stairs in each scene, independent of the speed of the march.
function haulingParty(scene:T.Scene, figure:Figure) {
  const party = new T.Group();
  scene.add(party);
  const rows = [0,1].map(row=>{
    const line = prop(party,new T.CylinderGeometry(.036,.036,1,8),'#714626',0,0,0);
    const file = Array.from({length:4},(_,i)=>{
      const khaki = ['#927440','#a28650','#82693f'][(row+i)%3];
      const {group,legs,arms} = figure(khaki,party);
      group.scale.setScalar(1.28);
      group.rotation.y = -Math.PI / 2;
      prop(group,new T.SphereGeometry(.16,14,7,0,Math.PI*2,0,1.58),'#585b30',0,1.59,0);
      prop(group,new T.CylinderGeometry(.16,.185,.038,14),'#454b25',0,1.59,.018);
      box(group,.32,.39,.19,'#605335',0,1.23,-.217);
      box(group,.34,.1,.2,'#74623c',0,1.39,-.22);
      box(group,.37,.08,.33,leather,0,1.03,0);
      box(group,.37,.21,.29,khaki,0,.92,0);
      for(const side of [-1,1]) {
        box(group,.042,.4,.045,leather,side*.106,1.24,.123);
        box(group,.105,.026,.095,'#913629',side*.155,1.414,.004);
      }
      for(const leg of legs) {
        prop(leg,new T.CylinderGeometry(.085,.068,.38,10),charcoal,0,-.61,0);
        box(leg,.15,.106,.25,charcoal,0,-.795,.044);
      }
      for(const arm of arms) {
        arm.children[0].visible = false;
        spar(arm,v(0,0,0),v(0,-.25,.16),.069,khaki);
        spar(arm,v(0,-.25,.16),v(-arm.position.x,-.29,.43),.056,khaki);
        ball(arm,.069,skin,-arm.position.x,-.29,.43);
      }
      const shade = contact(party,0,0,1.33,.67);
      return {group,legs,shade};
    });
    return {file,line};
  });
  const tethers = rows.map(()=>prop(party,new T.CylinderGeometry(.041,.041,1,8),'#714626',0,0,0));
  const joint = v(0,0,0);
  const delta = v(0,0,0), end = v(0,0,0), knot = v(0,0,0);
  return (t:number, incoming:boolean, shift:number) => {
    party.visible = t >= constructionStart && t < bankInPlace;
    if (!party.visible) return;
    rows.forEach(({file,line},r)=>{
      const ground = incoming ? -65.24 : -71.26;
      const z = (incoming ? -3.4 : -4.6) + r*2.35;
      const exit = smooth(t,bankInPlace-1.16,bankInPlace);
      const approach = 1-smooth(t,constructionStart,constructionStart+1.23);
      const x = (incoming ? 3.6+16*exit : -10-10*approach) + shift + r*.75;
      tethers[r].visible = incoming ? exit < .24 : approach < .18;
      file.forEach(({group,legs,shade},i)=>{
        const gait = Math.sin(t*10.15 + r*.68 + i*.32);
        group.position.set(x+i*1.55,ground+.055*Math.abs(gait),z);
        group.rotation.x = -.025*gait;
        group.rotation.z = -.045 + .025*Math.sin(t*5+i);
        legs[0].rotation.x = gait*.48;
        legs[1].rotation.x = -gait*.48;
        shade.position.set(group.position.x,ground+.06,z);
      });
      end.set(x+4.16,ground+1.39,z);
      if (incoming) knot.set(shift-2-r*1.7,-64.48,3.6+r*.8);
      // Paired vertices on the two modeled stair handrails.
      else if (r===0) knot.set(shift-18.085,-68.882,5.999);
      else knot.set(shift-15.749,-70.078,4.739);
      // Run through the soldiers' hands, then back to the load.
      const hand = file[0].group.position;
      joint.set(hand.x-.53,end.y,z);
      for(const [segment,a,b] of [[line,joint,end],[tethers[r],knot,joint]] as const) {
        delta.subVectors(b,a);
        segment.position.lerpVectors(a,b,.5);
        segment.scale.y = delta.length();
        segment.quaternion.setFromUnitVectors(up,delta.normalize());
      }
    });
  };
}

// Local origin at the apex of the modeled curved lookout (Rhino layer 132).
function promenade(bank:T.Group, scene:T.Scene, figure:Figure) {
  const sign = new T.Group();
  sign.position.set(-20.4,-61.345,29.74);
  bank.add(sign);
  box(sign,.055,1.38,.055,charcoal,0,.69,0);
  prop(sign,new T.CircleGeometry(.315,40),stone,0,1.25,-.04);
  prop(sign,new T.CircleGeometry(.28,40),'#b2291e',0,1.25,-.05);
  box(sign,.39,.096,.024,'#fff9ec',0,1.25,-.07);

  const route = new T.Group();
  route.position.set(-19.8,-61.345,29.82);
  scene.add(route);
  const children = ['#b3492a','#ba882b'].map((color,i)=>{
    const child = figure(color,route);
    const size = i ? .68 : .76;
    const x = i ? 1.65 : .45;
    const rail = i ? -.22 : -.02;
    child.group.scale.setScalar(size);
    child.group.rotation.y = i ? .32 : .09;
    prop(child.group,new T.SphereGeometry(.123,12,8,0,Math.PI*2,0,1.85),'#553928',0,1.565,-.022);
    prop(child.group,new T.CylinderGeometry(.133,.14,.16,12),color,0,.89,0);
    const feet = contact(route,x,rail-.28,.67,.44);
    const grips = child.arms.map(arm=>{
      arm.visible=false;
      const hand = v(x+arm.position.x*size,.92,rail-arm.position.x*size*(i?.32:.09));
      ball(route,.044,skin,hand.x,hand.y,hand.z);
      const sleeve = prop(route,new T.CylinderGeometry(.039,.046,1,9),color,0,0,0);
      const shoulder = new T.Vector3();
      return ()=>{
        shoulder.copy(arm.position).multiplyScalar(size).applyQuaternion(child.group.quaternion).add(child.group.position);
        sleeve.position.lerpVectors(shoulder,hand,.5);
        sleeve.scale.y = shoulder.distanceTo(hand);
        sleeve.quaternion.setFromUnitVectors(up,shoulder.sub(hand).normalize());
      };
    });
    return (time:number)=>{
      const effort = Math.pow(.5+.5*Math.sin((time-129)*3.56+i*2.5),1.6);
      const lift = effort*(i?.16:.23);
      child.group.position.set(x, lift, rail-.32+.07*effort);
      child.group.rotation.x = .08+.095*effort;
      child.group.position.z -= child.group.rotation.x*size;
      child.legs[i].rotation.x = -.17-1.03*effort;
      child.legs[1-i].rotation.x = .08+.39*effort;
      feet.scale.setScalar(1-.5*effort);
      grips.forEach(update=>update());
    };
  });
  const coat = '#486171';
  const {group,arms,legs,head,torso} = figure(coat,route);
  const face = new T.Group();
  face.position.y = head.position.y;
  head.position.y = 0;
  group.add(face);
  face.add(head);
  head.scale.set(1.11,1.24,1.1);
  prop(face,new T.SphereGeometry(.123,18,12,0,Math.PI*2,0,1.22),'#625345',0,.02,-.011);
  ball(face,.035,skin,0,-.008,.097).scale.set(.6,.77,.83);
  for (const sign of [-1,1]) {
    ball(face,.022,skin,.111*sign,0,0);
    ball(face,.009,charcoal,.047*sign,.008,.104);
    spar(face,v(.025*sign,.046,.108),v(.068*sign,.027,.095),.006,'#48342a');
    spar(face,v(0,-.05,.106),v(.036*sign,-.063,.093),.005,'#723b34');
  }
  const collar = prop(group,new T.CylinderGeometry(.085,.105,.045,16),'#e7dbc4',0,1.415,0);
  const waist = prop(group,new T.CylinderGeometry(.14,.14,.16,12),coat,0,.88,0);
  for(const arm of arms) {
    (arm.children[0] as T.Mesh).material = torso.material;
    spar(arm,v(0,-.28,0),v(0,-.53,.062),.045,coat);
    ball(arm,.056,skin,0,-.56,.069);
  }
  for(const leg of legs) box(leg,.128,.092,.22,leather,0,-.8,.052);
  const shade = contact(route,0,0,.96,.68);
  const eye = v(0,0,0), aim = v(0,0,0);
  return (time:number,camera:T.PerspectiveCamera) => {
    route.visible = time >= returnStart;
    if (!route.visible) return;
    const stairs = time < railStart;
    const stride = Math.sin((time-returnStart)*Math.PI/.41)*(1-smooth(time,129.42,130));
    const inhale = smooth(time,closeUp-.65,closeUp) - smooth(time,closeUp,closeUp+.65);
    const slump = smooth(time,closeUp+.07,closeUp+1.45);
    const watch = smooth(time,129.4,130.5);
    children.forEach(update=>update(time));
    // Match cut between the two flights, then follow him to the outside edge.
    const upper = time >= 127;
    const step = upper ? 20+(time-127)/.41 : (time-returnStart)/.41-.75;
    const tread = Math.min(23,step);
    const distance = step*.35+(upper?1.595:0);
    const x = stairs ? 14.13-.474*distance : -1.86;
    const z = stairs ? -27.92+.88*distance : -1.32-1.85*(1-smooth(time,128.3,130.1));
    const y = stairs ? -3.825+.16*Math.max(0,tread+1) : 0;
    group.rotation.y = stairs ? -.494 : .49+.45*watch;
    group.position.set(x,y+.031*Math.abs(stride),z);
    shade.visible = !stairs;
    shade.position.set(x,y+.024,z);
    legs[0].rotation.x = stride*.44;
    legs[1].rotation.x = -stride*.44;
    arms[0].rotation.x = -stride*.32-.14*slump;
    arms[1].rotation.x = stride*.32-.13*slump;
    for(const arm of arms) arm.position.y = 1.36+.038*inhale-.051*slump;
    waist.rotation.x = .07*slump;
    collar.position.set(0,1.414+.018*inhale-.026*slump,.093*slump);
    collar.rotation.x = .22*slump;
    torso.rotation.x = .17*slump;
    torso.position.set(0,1.14-.029*slump,.041*slump);
    face.position.set(0,1.551+.032*inhale-.023*slump,.156*slump);
    face.rotation.set( .37*slump+.09*watch, .29*watch-.36*slump,-.08*slump);
    camera.up.copy(up);
    if (stairs) {
      eye.set(x+(upper?1.25:3.65),y+(upper?2.34:1.59),z-(upper?3.55:2.15));
      aim.set(x-.38,y+1.24,z+.67);
      camera.fov = 42;
    } else if (time < closeUp) {
      const push = smooth(time,railStart,closeUp);
      eye.set(-2.84+.68*push,2.21-.36*push,-5.48+.99*push);
      aim.set(-.12,.95,-.34);
      camera.fov = 37;
    } else {
      const push = smooth(time,closeUp,questionsStart-.1);
      eye.set(x+1.64-.59*push,1.62-.11*push,z+.1);
      aim.set(x+.06,1.4-.022*slump,z+.04);
      camera.fov = 35;
    }
    camera.position.copy(route.localToWorld(eye));
    camera.lookAt(route.localToWorld(aim));
  };
}

export function createTransition(scene:T.Scene, model:T.Group, figure:Figure,
  {bank,edge}:Awaited<ReturnType<typeof loadEmbankment>>) {
  const haul = haulingParty(scene,figure);
  const patient = promenade(bank,scene,figure);
  const old = model.children.filter(layer=>/::01 Rescue station|::02 Dock and boats/.test(layer.name));
  const movingShadows = old.flatMap(layer=>layer.children.filter(mesh=>mesh.castShadow));
  const replaced = model.children.filter(layer=>/::04 Pre-dam terrain|::05 Site details/.test(layer.name)
    && !layer.name.includes('historical stage'));
  const roadside = model.children.find(layer=>layer.name.includes('Roadside house and yard'))!;
  const swap = 114.3;
  return (time:number, camera:T.PerspectiveCamera) => {
    // Accelerate the scenery once the team is behind the left retaining wall.
    const outgoing = .28*smooth(time,constructionStart+.88,swap-1.6) + .72*smooth(time,swap-2.37,swap);
    const incoming = smooth(time,swap,bankInPlace-.55);
    const shift = -29*(1-incoming);
    for (const mesh of movingShadows) mesh.castShadow = outgoing === 0;
    for (const layer of old) {
      layer.position.x = 51*outgoing;
      layer.visible = time < swap;
    }
    for (const layer of replaced) layer.visible = time < bankInPlace;
    bank.visible = time >= swap;
    bank.position.x = shift;
    edge.constant = mix(-18,19,incoming)+190*smooth(time,bankInPlace-.55,bankInPlace);
    roadside.position.y = 2.45*smooth(incoming,.7,.98);
    haul(time,time>=swap,time<swap ? 51*outgoing : shift);
    if (time >= bankInPlace+.65 && time < returnStart) {
      // Cross the crest to watch the reservoir climb the fixed stone facing.
      const move = smooth(time,bankInPlace+.65,returnStart);
      camera.position.set(14-7*move,-54.8-2*move,41-3*move);
      camera.up.copy(up);
      camera.lookAt(-15,-68.1,32.2);
      camera.fov = 39;
    }
    patient(time,camera);
    // Re-bake only when the set of stationary shadow casters changes.
    return time >= bankInPlace ? 2 : outgoing > 0 ? 1 : 0;
  };
}
