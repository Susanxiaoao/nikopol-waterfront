import * as T from 'three';
import type {Ground} from './player/collision';
import {prop,spar} from './story/riverTrade';
import {summerMorning} from './scene/summerLook';

const p=summerMorning.paint;
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

// These tree instances and grass blades were placed against an earlier
// grade. Follow the reshaped bluff without changing their mapped XZ anchors.
function fitPlanting(scene:T.Scene,ground:Ground) {
  const matrix=new T.Matrix4();
  const onCape=(x:number,z:number)=>x>=-605&&x< -530&&z>=-158&&z<=-80;
  for(const tree of scene.children){
    const id=tree.userData.summerLayer;
    if(id!==170&&id!==307)continue;
    if(tree instanceof T.InstancedMesh){
      for(let i=0;i<tree.count;i++){
        tree.getMatrixAt(i,matrix);
        const x=matrix.elements[12],z=matrix.elements[14];
        if(!onCape(x,z))continue;
        const y=ground.height(x,z);
        if(!Number.isFinite(y))continue;
        matrix.elements[13]=y-.035;
        // The uphill brush reaches the pail, and a broad crown covers the
        // cottage. Prune these two clumps at their root positions.
        if(Math.hypot(x+588.36,z+136.02)<1.2)matrix.scale(v(.5,.5,.5));
        if(Math.hypot(x+586.84,z+141.05)<.1)matrix.scale(v(.72,.68,.72));
        tree.setMatrixAt(i,matrix);
      }
      tree.instanceMatrix.needsUpdate=true;
    }else if(id===170&&tree instanceof T.Mesh){
      const a=tree.geometry.attributes.position;
      if(a.count!==64944)continue;
      // Each triangle has a horizontal root edge and a single tip.
      for(let j=0;j<a.count;j+=3){
        const x=a.getX(j),z=a.getZ(j);
        if(!onCape(x,z))continue;
        const y=ground.height(x,z);
        if(!Number.isFinite(y))continue;
        const lift=y-a.getY(j)-.045;
        for(let k=0;k<3;k++)a.setY(j+k,a.getY(j+k)+lift);
      }
      a.needsUpdate=true;
    }
  }
}

// The path is a seven-wide strip mixed into the loose rocks of v11 layer
// 169. The old crest hovered above the bluff and the lower half was buried.
// Let the shoulders roll into the same surface that supports the walker.
function fitPath(scene:T.Scene,ground:Ground) {
  const g=(scene.children.find(m=>m.userData.summerLayer===169) as T.Mesh|undefined)?.geometry;
  const a=g?.attributes.position;
  const start=21782, rows=175;
  if(!g||!a||a.count!==38687||Math.abs(a.getX(start+3)+596)>.01)return;
  const point=(row:number,col:number)=>new T.Vector3().fromBufferAttribute(a,start+7*row+col);
  for(let r=0;r<rows;r++)for(let c=0;c<7;c++){
    const t=point(r,c);
    const y=ground.height(t.x,t.z);
    const buried=c===0||c===6||r===0||r===rows-1;
    if(Number.isFinite(y))a.setY(start+7*r+c,y+(buried?-.026:.024));
  }
  a.needsUpdate=true;
  g.computeVertexNormals();
  return point;
}

// A single world-space mesh per vignette, also used by the static contact pass.
function batch(scene:T.Scene,group:T.Group,name:string) {
  const xyz:number[]=[],colours:number[]=[],indices:number[]=[];
  group.updateMatrixWorld(true);
  const point=new T.Vector3();
  group.traverse(child=>{
    if(!(child instanceof T.Mesh))return;
    const {attributes,index}=child.geometry,offset=xyz.length/3;
    const colour=child.material.color;
    for(let i=0;i<attributes.position.count;i++){
      point.fromBufferAttribute(attributes.position,i).applyMatrix4(child.matrixWorld);
      xyz.push(point.x,point.y,point.z);
      colours.push(colour.r,colour.g,colour.b);
    }
    for(let i=0;i<(index?.count??attributes.position.count);i++)indices.push(offset+(index?index.getX(i):i));
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.93,side:T.DoubleSide}));
  mesh.name=name;
  mesh.userData.summerLayer='cape detail';
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);
}

// Interpretive figure from 331043. Keep the pails on the uphill half of the
// path, clear of the route from the promenade to the sand spit.
function waterCarrier(parent:T.Group,ground:Ground,anchor:T.Vector3,uphill:T.Vector3) {
  const body=new T.Group();
  body.position.copy(anchor);
  body.position.y=ground.height(anchor.x,anchor.z)+.025;
  body.rotation.y=Math.atan2(uphill.x,uphill.z);
  parent.add(body);
  const skin='#bf835b',cloth='#38434d',linen=p.linen;
  function oval(x:number,y:number,z:number,w:number,h:number,d:number,c:string){
    const ball=prop(body,new T.SphereGeometry(1,10,7),c,x,y,z);
    ball.scale.set(w,h,d);
    return ball;
  }
  const taper=(top:number,base:number,h:number,c:string,y:number)=>
    prop(body,new T.CylinderGeometry(top,base,h,12),c,0,y,0);
  taper(.134,.295,.72,cloth,.645);
  taper(.156,.177,.08,p.hearth,1.01);
  oval(0,1.21,.026,.196,.254,.139,cloth).rotation.x=.14;
  oval(0,1.525,.06,.105,.135,.112,skin);
  oval(0,1.563,.015,.133,.148,.146,linen);
  oval(0,1.415,-.065,.101,.124,.071,linen).rotation.x=.24;
  for(const side of [-1,1]){
    const x=side*.62;
    const ankle=v(side*.079,0,side*.115).applyQuaternion(body.quaternion).add(body.position);
    const step=ground.height(ankle.x,ankle.z)-body.position.y+.06;
    oval(side*.079,step,side*.115+.04,.062,.055,.132,p.tar);
    spar(body,v(side*.079,step,side*.115),v(side*.092,.48,0),.054,p.oak);
    const elbow=v(side*.348,1.167,.17),hand=v(side*.48,1.305,.039);
    spar(body,v(side*.15,1.35,.025),elbow,.072,cloth);
    spar(body,elbow,hand,.045,skin);
    oval(hand.x,hand.y,hand.z,.059,.06,.054,skin);
    spar(body,v(0,1.422,-.068),v(x,1.317,0),.028,p.oak);
    spar(body,v(x,1.317,0),v(x,.966,0),.011,p.rope);
    for(const end of [-1,1])spar(body,v(x,.966,0),v(x,.795,end*.134),.009,p.iron);
    prop(body,new T.CylinderGeometry(.147,.114,.296,12),p.timber,x,.643,0);
    prop(body,new T.CylinderGeometry(.136,.136,.006,12),p.dark,x,.793,0);
    for(const y of [.537,.774])prop(body,new T.CylinderGeometry(y>.6?.151:.124,y>.6?.15:.123,.019,12),p.iron,x,y,0);
  }
}

export function addSummerCape(scene:T.Scene,ground:Ground){
  const path=fitPath(scene,ground);
  if(!path)return;
  fitPlanting(scene,ground);
  const bluff=new T.Group(),shore=new T.Group();
  let seed=331039;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const facets=new T.IcosahedronGeometry(1);
  function clump(parent:T.Group,c:string,at:T.Vector3,w:number,h:number,d:number){
    const m=prop(parent,facets,c,at.x,at.y,at.z);
    m.scale.set(w,h,d);
    m.rotation.set(.35*random(),random()*Math.PI,.33*random());
    return m;
  }
  const leaves=[p.olive,p.willow,p.leaf,p.scrub];
  function scrub(parent:T.Group,x:number,z:number,r:number){
    const y=ground.height(x,z);
    if(!Number.isFinite(y)||y<.025)return;
    const colour=leaves[Math.floor(random()*4)],h=r*(.46+.5*random());
    if(Math.hypot(x+588.36,z+136.02)<1.05)return;
    clump(parent,colour,v(x,y+.09*r,z),r,h,.8*r);
  }
  // Add short scrub at the grassy verges, leaving the worn centre clear.
  for(let r=4;r<146;r++)for(const c of [0,6]){
    const t=path(r,c);
    if(random()<.82)scrub(bluff,t.x,t.z,.13+.27*random());
    t.lerp(path(r,3),-.25-random());
    if(random()<.48)scrub(bluff,t.x,t.z,.3+.46*random());
  }
  waterCarrier(bluff,ground,path(29,1),path(27,3).sub(path(30,3)));
  // The overhanging branches at the left edge of 331043.
  const root=v(-590,ground.height(-590,-143.85)-.22,-143.85);
  const fork=root.clone().add(v(.08,2.69,.33));
  spar(bluff,root,fork,.128,p.bark);
  for(let i=0;i<6;i++){
    const tip=fork.clone().add(v(random()-.8,1.18+random()*1.52,random()*1.7-.1));
    spar(bluff,fork,tip,.048,p.bark);
    for(let j=0;j<9;j++){
      const at=tip.clone().add(v(random()-.5,random()-.5,random()-.5));
      clump(bluff,leaves[(i+j)%3],at,.36,.42,.33);
    }
  }
  batch(scene,bluff,'331043 · village footpath and water carrier');

  // The near boulder and shallow ledge in 331039. Supplement the existing
  // rock cluster, leaving the wading approach from the sand spit open.
  const stone=[p.stone,p.rock,p.lime];
  clump(shore,p.stone,v(-518.3,.047,-105.29),1.24,.68,1.19).rotation.set(.24,.35,-.17);
  for(let i=0;i<43;i++){
    const x=-515.87-2.33*random(),z=-105.2+(random()-.5)*6;
    const r=.12+.31*random();
    clump(shore,stone[i%3],v(x,-.137,z),1.28*r,r,1.09*r);
  }
  // Dry-laid revetment, lower bank and a timber garden fence.
  for(let course=0;course<4;course++)for(let i=0;i<32-course;i++){
    const x=-540.65+.34*i-.18*course;
    const z=-105.7-.34*i-.34*course;
    const y=ground.height(x,z);
    if(y<0)continue;
    clump(shore,stone[Math.floor(3*random())],v(x,y+.12*course,z),.39,.235,.32);
  }
  for(let i=0;i<66;i++){
    const z=-101+13*random();
    scrub(shore,-543.12+1.96*random(),z,.27+.55*random());
  }
  for(let i=0;i<31;i++){
    const z=-94+i*.19,x=-542.85,y=ground.height(x,z);
    if(!Number.isFinite(y))continue;
    prop(shore,new T.BoxGeometry(.062,.86+.14*random(),.115),i%3?p.hearth:p.oak,x,y+.365,z);
    if(i<30)for(const h of [.24,.57]){
      const next=ground.height(x,z+.19);
      spar(shore,v(x-.04,y+h,z),v(x-.04,next+h,z+.19),.033,p.oak);
    }
  }
  batch(scene,shore,'331039 · rock shelf, bank protection and cottage garden');
}
