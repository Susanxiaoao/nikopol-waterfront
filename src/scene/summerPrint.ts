import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {pigment} from './summerMaterials';
import type {SummerLook} from './summerLook';

const vertexShader=`
 varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

// A single full-resolution scene draw. Keep depth AND stencil for the dry
// hulls. Downsample only the highlights. No second geometry or normals pass.
export function summerPrint(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,look:SummerLook,direction:T.Vector3){
 const {air,grade,bloom,contact}=look;
 const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
 const type=hdr?T.HalfFloatType:T.UnsignedByteType;
 const depth=new T.DepthTexture(1,1,T.UnsignedInt248Type,undefined,undefined,undefined,undefined,undefined,1,T.DepthStencilFormat);
 const colour=new T.WebGLRenderTarget(1,1,{type,depthTexture:depth,stencilBuffer:true});
 const bright=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
 const px=new T.Vector2();
 const extract=new FullScreenQuad(new T.ShaderMaterial({
  depthTest:false,depthWrite:false,vertexShader,
  uniforms:{source:{value:colour.texture},pixel:{value:px},threshold:{value:hdr?bloom.threshold:.87}},
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D source;
   uniform vec2 pixel;
   uniform float threshold;
   vec3 lightAt(vec2 p){
    vec3 c=texture2D(source,p).rgb;
    float l=dot(c,vec3(.2126,.7152,.0722));
    return min(vec3(2.5),c)*smoothstep(threshold,threshold+.38,l);
   }
   void main(){
    vec2 t=pixel*vec2(1.,-1.);
    gl_FragColor=vec4(.25*(lightAt(st+pixel)+lightAt(st-pixel)+lightAt(st+t)+lightAt(st-t)),1.);
   }`
 }));
 const projection=new T.Vector2();
 const airDepth={value:air.distance},walkFov=camera.fov;
 const compose=new FullScreenQuad(new T.ShaderMaterial({
  depthTest:false,depthWrite:false,vertexShader,
  uniforms:{
   source:{value:colour.texture},zBuffer:{value:depth},bloomMap:{value:bright.texture},pixel:{value:px},
   frustum:{value:projection},viewBasis:{value:camera.matrixWorld},clip:{value:new T.Vector2(camera.near,camera.far)},
   sunDir:{value:direction},haze:{value:new T.Color(air.colour)},gold:{value:new T.Color(air.warm)},airDepth,
   occlusion:{value:new T.Vector2(contact.radius,contact.strength)},lift:{value:new T.Color(grade.shadowTint).multiplyScalar(grade.black)},
   cloudShade:{value:look.sky.shade},glow:{value:bloom.strength},exposure:{value:grade.exposure},chroma:{value:grade.saturation},pencil:{value:grade.pencil},grain:{value:grade.grain}
  },
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D source,zBuffer,bloomMap;
   uniform vec2 pixel,clip,frustum,occlusion;
   uniform vec3 haze,gold,sunDir,lift;
   uniform mat4 viewBasis;
   uniform float airDepth,glow,exposure,chroma,grain,cloudShade,pencil;
   ${pigment}
   // Project a broad wash of broken sunlight parallel to the sun. Following
   // world coordinates keeps the pools of light stationary while walking.
   vec3 sunlight(vec3 world,vec3 c){
    vec2 p=world.xz-world.y*sunDir.xz/max(.1,sunDir.y);
    vec2 q=vec2(.031*p.x+.014*p.y,.072*p.y-.043*p.x);
    float cover=.72*wash(q)+.28*wash(q*2.8);
    float shade=smoothstep(.39,.72,cover)*smoothstep(.04,.19,max(c.r,max(c.g,c.b)));
    return c*(1.-vec3(1.,.80,.42)*shade*cloudShade);
   }
   float depthAt(vec2 p){
    float z=texture2D(zBuffer,p).r;
    return clip.x*clip.y/(clip.y*(1.-z)+clip.x*z);
   }
   // Opposing slopes cancel on a flat road. Only nearby concavities,
   // underside joints and contact with the ground collect a wash of shade.
   float horizon(vec2 p,float z,float r){
    float dz=z-depthAt(p);
    return dz*inversesqrt(r*r+dz*dz)*(1.-smoothstep(.22*occlusion.x,occlusion.x,abs(dz)));
   }
   float pairAO(vec2 dir,float z,float metres,float span){
    vec2 ds=dir*span*pixel;
    float r=metres*span;
    return max(0.,horizon(st+ds,z,r)+horizon(st-ds,z,r)-.09);
   }
   // A narrow, coloured edge on the near side of a depth break.
   // Opposite samples reject gradual changes along receding surfaces.
   float contour(vec2 axis,float z){
    float a=depthAt(st+axis*pixel)-z,b=depthAt(st-axis*pixel)-z;
    return smoothstep(.011,.062,(a+b)/z);
   }
   float cavity(float z){
    float m=2.*z*pixel.y*frustum.y;
    float span=clamp(occlusion.x*.36/m,2.,22.);
    float f=pairAO(vec2(1.,0.),z,m,span)+pairAO(vec2(0.,1.),z,m,span);
    f+=pairAO(vec2(.707,.707),z,m,span*.46)+pairAO(vec2(-.707,.707),z,m,span*.46);
    float edge=max(contour(vec2(1.,0.),z),contour(vec2(0.,1.),z));
    return min(.53,f*occlusion.y*.25+edge*pencil)*(1.-smoothstep(38.,120.,z));
   }
   // Filter across subpixel steps only where the neighbourhood has a
   // strong edge. Avoid multisample depth/stencil resolves on laptop GPUs.
   vec3 antialias(vec3 c){
    vec2 t=pixel*vec2(1.,-1.);
    vec3 a=texture2D(source,st-pixel*.52).rgb,b=texture2D(source,st+t*.52).rgb;
    vec3 d=texture2D(source,st-t*.52).rgb,e=texture2D(source,st+pixel*.52).rgb;
    vec3 luma=vec3(.28,.6,.12);
    vec4 l=vec4(dot(a,luma),dot(b,luma),dot(d,luma),dot(e,luma));
    float lo=min(min(l.x,l.y),min(l.z,l.w)),hi=max(max(l.x,l.y),max(l.z,l.w));
    if(hi-lo<.017+hi*.09)return c;
    vec2 tangent=vec2(l.z+l.w-l.x-l.y,l.x+l.z-l.y-l.w);
    tangent*=pixel/(max(abs(tangent.x),abs(tangent.y))+.002);
    vec3 edge=.5*(texture2D(source,st+tangent*.78).rgb+texture2D(source,st-tangent*.78).rgb);
    return mix(c,mix(edge,(a+b+d+e)*.25,.38),.62);
   }
   vec3 bloomAt(){
    vec2 r=pixel*7.;
    vec3 sum=texture2D(bloomMap,st).rgb*4.;
    sum+=2.*(texture2D(bloomMap,st+vec2(r.x,0)).rgb+texture2D(bloomMap,st-vec2(r.x,0)).rgb
      +texture2D(bloomMap,st+vec2(0,r.y)).rgb+texture2D(bloomMap,st-vec2(0,r.y)).rgb);
    sum+=texture2D(bloomMap,st+r).rgb+texture2D(bloomMap,st-r).rgb;
    r.y=-r.y;
    sum+=texture2D(bloomMap,st+r).rgb+texture2D(bloomMap,st-r).rgb;
    return sum*(glow/16.);
   }
   vec3 printColour(vec3 c){
    // Hue-preserving shoulder. Roll brilliant sunlight towards warm paper.
    c*=exposure;
    float p=max(c.r,max(c.g,c.b));
    if(p>.62){
     float high=p-.62;
     float roll=.62+.38*high/(high+.38);
     c=mix(c*(roll/p),vec3(roll),.43*(1.-exp(-high*.84)));
    }
    float l=dot(c,vec3(.2126,.7152,.0722));
    return max(vec3(0.),mix(vec3(l),c,chroma)+lift*(1.-smoothstep(.02,.42,l)));
   }
   void main(){
    float z=depthAt(st);
    vec3 c=antialias(texture2D(source,st).rgb);
    vec3 ray=mat3(viewBasis)*vec3((2.*st-1.)*frustum,-1.);
    if(z<clip.y*.98){
     if(z<120.)c*=1.-cavity(z)*vec3(1.,.91,.80);
     float d=z*length(ray);
     c=sunlight(viewBasis[3].xyz+z*ray,c);
     float height=max(0.,viewBasis[3].y);
     float a=1.-exp(-max(0.,d-6.)*mix(.41,1.,smoothstep(10.,127.,d))/(airDepth+height*4.));
     float warm=pow(max(0.,dot(normalize(ray),sunDir)),3.);
     c=mix(c,mix(haze,gold,.075+.59*warm),a);
    }
    c=printColour(c+bloomAt());
    float edge=dot(st-.5,st-.5);
    gl_FragColor=vec4(c*(1.018-.14*edge),1.);
    #include <colorspace_fragment>
    float paper=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor.rgb+=grain*(paper-.5);
   }`
 }));
 // Hold full detail for looking and comparing photographs. Only step
 // down after sustained movement that misses the frame budget. Keeping one
 // lower tier avoids repeatedly reallocating depth and stencil attachments.
 const previous=new T.Vector3(),orientation=new T.Quaternion();
 const {detail}=look;
 let w=1,h=1,full=1,moving=1,reduced=false,lastTime=0,lastMove=0,slow=0;
 function resolution(low:boolean){
  reduced=low;
  renderer.setDrawingBufferSize(w,h,low?moving:full);
  renderer.getDrawingBufferSize(px);
  colour.setSize(px.x,px.y);
  bright.setSize(Math.max(1,Math.ceil(px.x/4)),Math.max(1,Math.ceil(px.y/4)));
  px.set(1/px.x,1/px.y);
 }
 function adapt(seconds:number){
  const dt=seconds-lastTime;
  lastTime=seconds;
  if(previous.distanceToSquared(camera.position)>.0001||1-Math.abs(orientation.dot(camera.quaternion))>1e-6){
   lastMove=seconds;
   if(dt>0&&dt<.25)slow=Math.max(0,slow+(dt>1/detail.targetFPS?1:-1));
   if(!reduced&&slow>=8&&moving<full*.97)resolution(true);
  }else if(seconds-lastMove>.6){
   if(reduced)resolution(false);
   slow=0;
  }
  previous.copy(camera.position);orientation.copy(camera.quaternion);
 }
 return {
  resize(width:number,height:number){
   w=Math.max(1,width);h=Math.max(1,height);
   full=Math.min(devicePixelRatio,detail.pixelRatio,Math.sqrt(detail.pixelBudget/(w*h)));
   moving=Math.min(full*.82,Math.sqrt(detail.movingBudget/(w*h)));
   renderer.domElement.style.width=w+'px';renderer.domElement.style.height=h+'px';
   resolution(false);
  },
  draw(scene:T.Scene,seconds:number){
   adapt(seconds);
   // Preserve the contrast of distant banks in the long-lens comparisons.
   airDepth.value=air.distance*Math.pow(Math.max(1,walkFov/camera.fov),.8);
   projection.set(camera.aspect,1).multiplyScalar(Math.tan(T.MathUtils.degToRad(camera.fov/2)));
   renderer.setRenderTarget(colour);renderer.render(scene,camera);
   renderer.setRenderTarget(bright);extract.render(renderer);
   renderer.setRenderTarget(null);compose.render(renderer);
  }
 };
}
