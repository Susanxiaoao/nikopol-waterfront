import * as T from 'three';
import type {SummerLook} from './summerLook';

// A low-angle view of the river hides most of the contact points from
// screen-space AO. Bake the overhead silhouettes of stationary structures
// once. Two levels of this map give a tight contact and a softer penumbra.
export function bakeSummerContact(scene:T.Scene,renderer:T.WebGLRenderer,look:SummerLook){
 const {size,extent,centre,footprint}=look.contact;
 const [x,z]=centre;
 const camera=new T.OrthographicCamera(-extent/2,extent/2,extent/2,-extent/2,.1,85);
 camera.position.set(x,70,z);camera.up.set(0,0,-1);camera.lookAt(x,0,z);
 const target=new T.WebGLRenderTarget(size,size,{
  format:T.RedFormat,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
 });
 target.texture.name='v11 · static contact';
 const blockers=new T.Scene();
 const ink=new T.MeshBasicMaterial({side:T.DoubleSide,depthTest:false});
 const receivers=new Map<T.MeshStandardMaterial,boolean>();
 for(const object of scene.children){
  if(!(object instanceof T.Mesh))continue;
  const id=object.userData.summerLayer;
  if(id===undefined)continue;
  if([1,2,3,4,5,74,75,76,81,186,192,193,299,300,305,306].includes(id)){
   receivers.set(object.material,id===1);
  }else if(object.castShadow&&!(object instanceof T.InstancedMesh)){
   blockers.add(new T.Mesh(object.geometry,ink));
  }
 }
 renderer.setRenderTarget(target);
 renderer.render(blockers,camera);
 renderer.setRenderTarget(null);
 ink.dispose();
 for(const [material,river] of receivers){
  const compile=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-contact';
  material.onBeforeCompile=(shader,r)=>{
   compile.call(material,shader,r);
   Object.assign(shader.uniforms,{
    silhouettes:{value:target.texture},
    mapArea:{value:new T.Vector3(x,z,extent)},
    weight:{value:footprint*(river?1:.72)}
   });
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
    #include <common>
    uniform sampler2D silhouettes;
    uniform vec3 mapArea;
    uniform float weight;
   `).replace('#include <opaque_fragment>',`
    vec2 footprintUV=.5+(${river?'surfacePosition':'paintPos'}.xz-mapArea.xy)*vec2(1.,-1.)/mapArea.z;
    float contact=.61*textureLod(silhouettes,footprintUV,1.23).r+.39*textureLod(silhouettes,footprintUV,2.85).r;
    float falloff=1.-smoothstep(.47,.5,max(abs(footprintUV.x-.5),abs(footprintUV.y-.5)));
    outgoingLight*=1.-contact*falloff*weight*vec3(1.,.88,.72);
    #include <opaque_fragment>
   `);
  };
 }
}
