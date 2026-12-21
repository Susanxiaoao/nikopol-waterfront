import * as T from 'three';
import {cathedralStart, constructionStart} from './reservoir';
import {prop, type Figure} from './riverTrade';

export function createCathedralShot(scene:T.Scene, model:T.Group, figure:Figure) {
  const church = model.children.find(layer=>layer.name.endsWith('_Cathedral'))!;
  const site = new T.Group();
  scene.add(site);
  // Stagger the removal of the five domes and the timber bays across the footprint.
  const progress = {value:0};
  const casters:T.Mesh[]=[];
  church.traverse(object=>{
    if (!(object instanceof T.Mesh)) return;
    if (object.castShadow) casters.push(object);
    const material = object.material.clone();
    material.onBeforeCompile = (shader:T.WebGLProgramParametersWithUniforms)=>{
      shader.uniforms.removal = progress;
      shader.vertexShader = 'varying vec3 churchPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nchurchPoint = position;');
      shader.fragmentShader = 'uniform float removal; varying vec3 churchPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        vec2 bay = floor(churchPoint.xz / 4.0);
        float delay = fract(sin(dot(bay,vec2(12.99,78.23))) * 43758.55);
        if (churchPoint.y > mix(-28.0,-82.0,removal) + delay*5.0) discard;
      `);
    };
    object.material = material;
  });
  const terrain=model.children.filter(layer=>/terraces|upper slope|foreshore/i.test(layer.name));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  function ground(x:number,z:number) {
    ray.ray.origin.set(x,0,z);
    return ray.intersectObjects(terrain,true)[0]?.point.y ?? -66;
  }
  const boards=Array.from({length:42},(_,i)=>{
    const x=33+(i%2)*7, z=-33+Math.floor(i/2)%6*.48;
    const plank=prop(site,new T.BoxGeometry(5+(i%4)*.24,.22,.41),i%2?'#82644c':'#a58762',
      x,ground(x,z)+.12+Math.floor(i/12)*.24,z);
    plank.rotation.y=.035*Math.sin(i);
    return plank;
  });
  const crew=Array.from({length:5},(_,i)=>{
    const actor=figure('#80734e',site);
    prop(actor.group,new T.SphereGeometry(.15,12,6,0,Math.PI*2,0,1.6),'#535735',0,1.58,0);
    return actor;
  });
  return (time:number,camera:T.PerspectiveCamera)=>{
    const active=time>=cathedralStart && time<constructionStart;
    const age=time-cathedralStart;
    church.visible=time<cathedralStart+4.2;
    for (const mesh of casters) mesh.castShadow=time<cathedralStart+1;
    site.visible=active;
    progress.value=T.MathUtils.smoothstep(age,1,4.2);
    if (!active) return;
    boards.forEach((p,i)=>p.visible=progress.value>(i+.5)/boards.length);
    crew.forEach(({group,legs},i)=>{
      const x=30+i*3+age*.65, z=-25-i%2*1.2-age*1.9;
      group.position.set(x,ground(x,z),z);
      group.rotation.y=1.4;
      legs[0].rotation.x=.41*Math.sin(age*6+i); legs[1].rotation.x=-legs[0].rotation.x;
    });
    camera.position.set(48,-46,-.5);
    camera.up.set(0,1,0);
    camera.lookAt(37,-52-9*progress.value,-36);
    camera.fov=Math.max(56,T.MathUtils.radToDeg(2*Math.atan(.62/camera.aspect)));
  };
}
