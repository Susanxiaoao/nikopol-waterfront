import {contact} from './contact';
import * as T from 'three';
import {prop, spar, type Figure} from './riverTrade';

const v = (x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const white = '#f4f8fb', charcoal = '#343338', red = '#a53e29';
function sphere(parent:T.Group,x:number,y:number,z:number,r:number,c:string) {
  return prop(parent,new T.SphereGeometry(r,14,10),c,x,y,z);
}

function cap(parent:T.Group,color:string) {
  prop(parent,new T.CylinderGeometry(.128,.147,.135,12),color,0,1.65,0);
  prop(parent,new T.CylinderGeometry(.15,.15,.046,12),charcoal,0,1.6,0);
  prop(parent,new T.CylinderGeometry(.153,.16,.087,12),color,0,1.45,0);
  for (const side of [-1,1]) sphere(parent,side*.044,1.545,.099,.012,charcoal);
}

function angler(parent:T.Group, figure:Figure, position:T.Vector3, target:T.Vector3, color:string, winter:boolean) {
  const {group,arms} = figure(color,parent);
  group.position.copy(position);
  group.rotation.y = Math.atan2(target.x-position.x,target.z-position.z);
  cap(group,winter ? '#a67b42' : '#674934');
  arms.forEach((arm,i)=>{
    arm.rotation.x = -1.19;
    arm.rotation.z = i ? -.39 : .39;
    (arm.children[0] as T.Mesh).material = new T.MeshStandardMaterial({color});
  });
  const shade = contact(parent,position.x,position.z,1.05,.68,position.y+.018);
  if (!winter) {
    shade.rotation.set(-Math.PI/2+.15,0,.23,'ZXY');
  }
  const rod = new T.Group();
  group.add(rod);
  rod.position.set(0,1.29,.29);
  const length = winter ? .73 : 2.53;
  spar(rod,v(0,0,-.17),v(0,0,length),winter ? .019 : .015,'#482e18');
  sphere(rod,0,-.045,.04,.061,'#534535');
  const line = new T.BufferGeometry().setFromPoints([v(0,0,0),target]);
  const string = new T.Line(line,new T.LineBasicMaterial({color:'#55564b',transparent:true,opacity:.8}));
  string.frustumCulled=false;
  parent.add(string);
  const tip = new T.Vector3();
  if(!winter) {
    sphere(parent,target.x,target.y+.025,target.z,.047,red);
    prop(parent,new T.RingGeometry(.16,.174,24),'#c7dfd8',target.x,target.y+.011,target.z).rotation.x=-Math.PI/2;
  }
  const bucket = prop(parent,new T.CylinderGeometry(.16,.12,.29,12),'#68716c',position.x-.35,position.y+.145,position.z+.21);
  prop(parent,new T.CylinderGeometry(.14,.14,.01,12),'#2d454b',bucket.position.x,position.y+.293,bucket.position.z);
  return (t:number)=>{
    rod.rotation.x = (winter ? .36 : -.24) + .12*Math.sin(2.3*t+position.x)
      - .34*Math.pow(Math.max(0,Math.cos(1.56*t+position.x)),8);
    arms.forEach(arm=>arm.rotation.x = -1.29 + rod.rotation.x*.34);
    rod.localToWorld(tip.set(0,0,length));
    line.attributes.position.setXYZ(0,tip.x,tip.y,tip.z);
    line.attributes.position.needsUpdate=true;
  };
}

export function createShoreLife(autumn:T.Group,winter:T.Group,figure:Figure,low:number) {
  const bank = new T.Group(), ice = new T.Group();
  autumn.add(bank);
  winter.add(ice);
  const fish = angler(bank,figure,v(-12.75,-73.89,27),v(-15.94,low,30.5),'#9e4527',false);
  const surface=low+.05;
  const hole=v(-15.25,surface+.024,30.48);
  prop(ice,new T.CircleGeometry(.61,36),'#21414a',hole.x,hole.y,hole.z).rotation.x=-Math.PI/2;
  prop(ice,new T.RingGeometry(.61,.7,36),white,hole.x,hole.y,hole.z).rotation.x=-Math.PI/2;
  const jig = [
    angler(ice,figure,v(-14.37,surface,29.75),hole,'#3b5453',true),
    angler(ice,figure,v(-15.86,surface,31.49),hole,'#98402e',true),
  ];
  const man = new T.Group();
  man.name='Snowman';
  ice.add(man);
  man.position.set(-13.9,surface,39.6);
  man.rotation.y=-2.1;
  contact(man,0,0,1.65,1.55);
  sphere(man,0,.48,0,.53,white);
  sphere(man,0,1.12,0,.39,white);
  const head = new T.Group();
  head.position.y=1.64;
  man.add(head);
  sphere(head,0,0,0,.29,white);
  for(const side of [-1,1]) {
    sphere(head,side*.101,.045,.264,.033,charcoal);
    spar(man,v(side*.25,1.11,0),v(side*.78,1.44,.03),.027,'#5e3821');
    spar(man,v(side*.59,1.32,.02),v(side*.63,1.54,.04),.018,'#5e3821');
  }
  prop(head,new T.ConeGeometry(.05,.22,8),'#df7728',0,-.03,.37).rotation.x = Math.PI/2;
  prop(head,new T.CylinderGeometry(.23,.24,.24,12),charcoal,0,.28,0);
  prop(head,new T.CylinderGeometry(.31,.31,.04,12),charcoal,0,.18,0);
  prop(head,new T.CylinderGeometry(.272,.29,.11,16),red,0,-.215,0);
  for(let i=0;i<3;i++) sphere(man,0,.98+i*.14,i===1?.38:.36,.04,charcoal);
  const kids = ['#ba6722','#537b91','#874259','#515b39'].map((color,i)=>{
    const kid = figure(color,ice);
    kid.group.scale.setScalar(.72+i*.027);
    cap(kid.group,[red,'#ebbb66','#536961','#c95632'][i]);
    kid.arms.forEach(arm => {
      const sleeve = arm.children[0] as T.Mesh;
      sleeve.material = new T.MeshStandardMaterial({color});
      sphere(arm,0,-.32,0,.063,charcoal);
    });
    contact(kid.group,0,0,1.04,.62);
    return kid;
  });
  const ball = sphere(ice,0,0,0,1,white);
  const ballShadow=contact(ice,0,0,1,1,surface+.012);
  return (t:number) => {
    bank.visible = t>=50;
    ice.visible = t>=64 && t<76;
    if(autumn.visible && bank.visible) fish(t);
    if(!winter.visible || !ice.visible) return;
    jig.forEach(update=>update(t));
    const u=T.MathUtils.smoothstep(t,66.5,72.5);
    const r=.17+.19*u;
    ball.position.set(-17.65+2.7*u,surface+r,39.85);
    ballShadow.position.x=ball.position.x;
    ballShadow.position.z=ball.position.z;
    ballShadow.scale.setScalar(r*2.8);
    ball.scale.setScalar(r);
    ball.rotation.z=-9*u;
    const [roller,builder] = kids;
    roller.group.position.set(ball.position.x-r-.24,surface,ball.position.z);
    roller.group.rotation.y=Math.PI/2;
    roller.arms.forEach(arm=>arm.rotation.x=-.83);
    builder.group.position.set(-13.39,surface,38.98);
    builder.group.rotation.y=-.68;
    builder.arms.forEach(arm=>arm.rotation.x=-1.63-.81*T.MathUtils.smoothstep(t,68,70)-.15*Math.sin(t*4));
    const lift=T.MathUtils.smoothstep(t,68,70.5);
    head.position.set(-.64*(1-lift),1.08+.56*lift,.12*(1-lift));
    kids.slice(2).forEach(({group,arms},i)=>{
      const angle = t*.93+i*Math.PI;
      group.position.set(-14.15+Math.sin(angle)*3.3,surface,45+Math.cos(angle)*1.47);
      group.rotation.y=Math.atan2(3.3*Math.cos(angle),-1.47*Math.sin(angle));
      arms.forEach((arm,j)=>arm.rotation.z=(j?1:-1)*(1+.35*Math.sin(t*4+i)));
    });
    kids.forEach(({legs},i)=>legs.forEach((leg,j)=>{
      const stride=i===0 ? .32*Math.sin(u*Math.PI) : i===1 ? 0 : .56;
      leg.rotation.x=(j?1:-1)*stride*Math.sin(7*t+i);
    }));
  };
}
