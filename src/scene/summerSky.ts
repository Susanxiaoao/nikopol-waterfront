import * as T from 'three';
import {pigment} from './summerMaterials';
import type {SummerLook} from './summerLook';

// Draw at the far plane after opaque surfaces. The sky follows the camera and
// the cloud layers share a horizon at every viewpoint, including the atlas.
export function morningSky(look:SummerLook,direction:T.Vector3){
 const sky=look.sky;
 const material=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{sunDir:{value:direction},cover:{value:sky.cloudCover},
   highBlue:{value:new T.Color(sky.zenith)},lowBlue:{value:new T.Color(sky.middle)},
   horizon:{value:new T.Color(sky.horizon)},cloudLight:{value:new T.Color(sky.cloud)},cloudShade:{value:new T.Color(sky.shadow)}},
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
  fragmentShader:`
   varying vec3 ray;
   uniform vec3 sunDir,highBlue,lowBlue,horizon,cloudLight,cloudShade;
   uniform float cover;
   ${pigment}
   float billow(vec2 p){
    mat2 spin=mat2(.8,.6,-.6,.8);
    float f=.5*wash(p);p=spin*p*2.38+10.;
    f+=.25*wash(p);p=spin*p*2.47;
    f+=.16*wash(p);p=spin*p*2.42;
    return f+.09*wash(p);
   }
   void main(){
    vec3 dir=normalize(ray);
    float h=max(0.,dir.y),mu=max(0.,dot(dir,sunDir));
    float warmth=pow(mu,5.);
    vec3 blue=mix(lowBlue,highBlue,smoothstep(.015,.54,h));
    vec3 rim=mix(vec3(.73,.88,.93),horizon,.33+.67*warmth);
    vec3 c=mix(rim,blue,1.-exp(-7.5*h));
    if(h>.005){
     vec2 p=dir.xz/(h+.025);
     vec2 q=vec2(.69*p.x-.35*p.y,1.25*p.y+.36*p.x);
     float distant=billow(q*1.65+17.);
     float bank=smoothstep(cover+.008,cover+.098,distant)*smoothstep(.02,.16,h);
     c=mix(c,mix(cloudShade,cloudLight*1.19,smoothstep(.39,.76,distant)),bank*.69);
     float f=billow(q*.97+vec2(6.1,2.08)+.22*distant);
     float deck=smoothstep(cover+.025,cover+.06,f)*smoothstep(.06,.25,h);
     float light=.18+.46*smoothstep(.32,.68,distant)+.15*smoothstep(.12,.41,h)+.2*(1.-smoothstep(cover+.05,cover+.09,f));
     c=mix(c,mix(cloudShade*.87,cloudLight*1.48,light),deck*.88);
    }
    c+=vec3(1.,.78,.44)*(.34*pow(mu,10.)+.48*pow(mu,88.)+2.2*pow(mu,850.)+4.*smoothstep(.99979,.99987,mu));
    gl_FragColor=vec4(mix(c,vec3(.18,.15,.11),smoothstep(.02,.21,-dir.y)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const skyMesh=new T.Mesh(new T.BoxGeometry(2,2,2),material);
 skyMesh.name='Morning sky';skyMesh.frustumCulled=false;skyMesh.renderOrder=10;
 return skyMesh;
}
