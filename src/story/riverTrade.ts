import * as T from 'three';
import type {createActivities} from './activities';

export type Figure = ReturnType<typeof createActivities>['figure'];
const materials = new Map<string,T.MeshStandardMaterial>();
export function prop(parent:T.Object3D, geometry:T.BufferGeometry, color:string, x:number,y:number,z:number) {
  if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,side:T.DoubleSide}));
  const mesh = new T.Mesh(geometry,materials.get(color)!);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

export function spar(parent:T.Object3D, a:T.Vector3,b:T.Vector3,r:number,color:string) {
  const delta = b.clone().sub(a);
  const mesh = prop(parent,new T.CylinderGeometry(r,r*1.12,delta.length(),8),color,0,0,0);
  mesh.position.lerpVectors(a,b,.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  return mesh;
}

// Tapered foam strips sit on the river independently of the hull's heave.
function wake(parent:T.Group, stern:number, beam:number, length:number) {
  const foam = new T.Group();
  parent.add(foam);
  const material = new T.MeshBasicMaterial({color:'#e0efea',opacity:.43,transparent:true,
    side:T.DoubleSide,depthWrite:false});
  for (const side of [-1,1]) {
    const geometry = new T.BufferGeometry();
    const vertices:number[] = [];
    for (let i=0;i<=24;i++) {
      const u=i/24;
      const z=side*beam*(1+.85*u+.036*Math.sin(17*u));
      const x=stern+length*u;
      vertices.push(x,0,z, x,0,z+side*beam*.19*(1-u));
    }
    const indices:number[] = [];
    for (let i=0;i<48;i+=2) indices.push(i,i+1,i+2,i+1,i+3,i+2);
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    foam.add(new T.Mesh(geometry,material));
  }
  return foam;
}

// An interpretive river freighter, with a raked bow, deck cargo and a small
// steam funnel. The long axis follows the channel, separate from the rowboat.
function steamer(parent:T.Group) {
  const ship = new T.Group();
  ship.name = 'Trading steamer';
  parent.add(ship);
  const cream = '#ebdec0', dark = '#333b3a', rust = '#934530', timber = '#865133';
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,color:string) =>
    prop(ship,new T.BoxGeometry(w,h,d),color,x,y,z);
  const hull = new T.Shape();
  hull.moveTo(-16,0);
  hull.bezierCurveTo(-11,-3,-9,-3,-6,-3);
  hull.lineTo(11,-3);
  hull.bezierCurveTo(16,-3,16,3,11,3);
  hull.lineTo(-6,3);
  hull.bezierCurveTo(-9,3,-11,3,-16,0);
  function band(y:number,h:number,color:string,scale:number) {
    const mesh = prop(ship,new T.ExtrudeGeometry(hull,{depth:h,bevelEnabled:false}),color,0,y,0);
    mesh.rotation.x = -Math.PI/2;
    mesh.scale.set(scale,scale,1);
  }
  band(-.55,1.14,rust,.96);
  band(.57,1.13,dark,1);
  band(1.7,.16,cream,1.005);
  band(1.86,.1,timber,1);
  box(6.4,2.98,0,9.5,2.1,4.85,cream);
  box(6.4,4.1,0,10,.2,5.35,timber);
  box(3.8,4.94,0,3.7,1.55,3.9,cream);
  box(3.8,5.78,0,4.3,.19,4.5,dark);
  for(const side of [-1,1]) {
    for(let j=0;j<8;j++) box(2.6+j*1.05,3.2,side*2.44,.64,.75,.065,dark);
    for(let j=0;j<3;j++) box(2.67+j*1.1,5,side*1.96,.86,.94,.065,dark);
    for(let x=-11;x<13;x+=2) box(x,2.33,side*2.49,.06,.82,.06,dark);
    box(0,2.72,side*2.49,22,.065,.065,dark);
  }
  for (let i=0;i<3;i++) box(1.92,5,(i-1)*1.13,.06,.9,.88,dark);
  for (const [y,h,c] of [[5.9,3.6,rust],[7.68,.65,dark],[6.95,.28,cream]] as const) {
    prop(ship,new T.CylinderGeometry(.59,.61,h,14),c,7.65,y,0).rotation.z = -.05;
  }
  for(let i=0;i<5;i++) for (const side of [-1,1]) {
    const x=-9.3+i*2.15, z=side*1.06;
    box(x,2.75,z,2,1.65,2,i%2 ? '#ba844e' : '#93623d');
    box(x,3.61,z,2.04,.12,2.02,timber);
    for(const offset of [-.65,.65]) box(x+offset,2.77,z,.085,1.7,2.05,dark);
  }
  const v = (x:number,y:number,z=0)=>new T.Vector3(x,y,z);
  for(const x of [-10.9,11.6]) {
    const top = v(x, x<0 ? 10.5 : 8.5);
    spar(ship,v(x,1.9),top,.092,timber);
    spar(ship,top,v(x<0 ? -15 : 14,1.95),.025,dark);
    spar(ship,top,v(x<0 ? -.45 : 9,2),.025,dark);
    if(x<0) spar(ship,v(x,3.9),v(-4,7.2),.085,timber);
  }
  wake(ship,10,2.8,15).position.y=.025;
  const puffs = Array.from({length:9},()=>{
    const puff = prop(ship,new T.IcosahedronGeometry(1,1),'#888781',0,0,0);
    puff.material=puff.material.clone();
    puff.material.transparent=true;
    puff.material.depthWrite=false;
    return puff;
  });
  return (t:number,level:number) => {
    ship.position.set(35-(t-52)*3.15,level,85);
    puffs.forEach((puff,i)=>{
      const age=(t*.34+i/puffs.length)%1;
      puff.position.set(7.7+age*11,8.15+age*3.1,Math.sin(age*9)*.5);
      puff.scale.setScalar(.46+age*1.6);
      puff.material.opacity=.38*(1-age);
    });
  };
}

export function createTrade(autumn:T.Group, boat:T.Group, figure:Figure) {
  const steam = steamer(autumn);
  const foam = wake(autumn,-2,.68,-4.3);
  const cargo = new T.Group();
  boat.add(cargo);
  const rower = figure('#536653',cargo);
  rower.group.position.set(-.68,-.55,.22);
  rower.group.rotation.y = -Math.PI/2;
  for(const leg of rower.legs) leg.rotation.x = -1.25;
  for(const x of [-1.95, .68, 1.48]) {
    prop(cargo,new T.CylinderGeometry(.35,.26,.4,12),'#a86834',x,.2,.2);
    for(let i=0;i<8;i++) prop(cargo,new T.SphereGeometry(.11,8,6),i%2?'#ad3b1c':'#dba539',
      x+Math.cos(i)*.21,.44,Math.sin(i)*.21+.2);
  }
  const oars = [-1,1].map(side=>{
    const pivot = new T.Group();
    pivot.position.set(-.88,.52,.2+side*.72);
    cargo.add(pivot);
    prop(pivot,new T.CylinderGeometry(.027,.032,2.65,8),'#775136',0,0,side*.69).rotation.x = Math.PI/2;
    prop(pivot,new T.BoxGeometry(.18,.06,.67),'#90572e',0,0,side*1.82);
    return pivot;
  });
  return (t:number,level:number) => {
    boat.visible = t<60;
    cargo.visible = t>45;
    if(!cargo.visible || !boat.visible) return;
    steam(t,level);
    const u=T.MathUtils.smoothstep(t,45,50);
    boat.position.x = T.MathUtils.lerp(boat.position.x,-12.6+(t-52)*1.13,u);
    boat.position.z = T.MathUtils.lerp(boat.position.z,42+.99*(t-52),u);
    boat.position.y = T.MathUtils.lerp(boat.position.y,level+.095+.035*Math.sin(t*2.5),u);
    boat.rotation.y = T.MathUtils.lerp(.18,-.44,u);
    foam.position.set(boat.position.x,level+.017,boat.position.z+.18);
    foam.rotation.y=boat.rotation.y;
    const stroke = t*2.4;
    oars.forEach((oar,i)=>{
      const side=i?1:-1;
      oar.rotation.set(side*(.33+.15*Math.cos(stroke)),side*.52*Math.sin(stroke),0,'YXZ');
      rower.arms[i].rotation.x = -1.68 + .54*Math.sin(stroke);
    });
  };
}
