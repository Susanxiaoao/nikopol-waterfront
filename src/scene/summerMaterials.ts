import * as T from 'three';
import {createMaterial} from './materials';
import {finishFor,colourParts,type SummerBatch} from './summerFinishes';
import type {SummerLook} from './summerLook';

// Local pigment, never screen-space: the small marks stay put when walking.
// The same field is sampled at two scales and fades below a pixel.
export const pigment = /* glsl */`
float seed(vec2 p) {
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float wash(vec2 p) {
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(seed(i),seed(i+vec2(1,0)),f.x),
            mix(seed(i+vec2(0,1)),seed(i+1.),f.x),f.y);
}
`;

const surface = {
 // Close-up joints with a softly broken edge. Offset every other course,
 // vary the stone lengths and let a wide wheel track collect fine dust.
 paving:`
  vec2 path=mat2(.999,-.035,.035,.999)*pos.xz;
  vec2 p=path*vec2(4.6,3.05);
  float coarse=wash(path*.47),worn=wash(path*1.3);
  p+=.15*vec2(worn,coarse)+.065*vec2(wash(p*1.7),wash(p*1.2));
  p.y=p.y*(.88+.22*seed(vec2(floor(p.x),1.)))+floor(p.x)*.5;
  vec2 edge=abs(fract(p)-.5)*vec2(1.,1.4);
  float a=seed(floor(p)),fw=max(fwidth(path.x)*4.6,fwidth(path.y)*3.05);
  float joint=smoothstep(.43-fw*.45,.50+fw*.45,length(pow(edge/vec2(.5,.7),vec2(4.)))*.5);
  float clear=1.-smoothstep(.34,1.15,fw);
  float cobbles=clear*mix(.23,.92,smoothstep(.2,.76,coarse));
  float dust=wash(vec2(path.x*.21,path.y*1.7));
  shade+=.23*(coarse-.5)+.17*(dust-.5)+cobbles*((a-.5)*.29-.31*joint);
  shade+=.10*(worn-.5)+.11*micro;
  roughnessFactor-=.13*clear*(1.-joint)*a;
 `,
 rock:`
  float lime=wash(uvPaint*1.9),fine=wash(uvPaint*8.);
  shade+=.23*(lime-.5)+nearby*(.17*(fine-.5)+.10*micro);
  shade-=.23*(1.-smoothstep(.1,1.35,pos.y-waterline));
  roughnessFactor-=.1*lime;
 `,
 lime:`
  float pigmentField=wash(uvPaint*1.8),stain=wash(vec2(uvPaint.x*6.,pos.y*.95)+uvPaint*.18);
  shade+=.14*(pigmentField-.5)+nearby*(.06*micro-.14*smoothstep(.58,.9,stain));
  diffuseColor.rgb*=mix(vec3(.94,.87,.82),vec3(1.),smoothstep(.95,2.3,pos.y-waterline));
 `,
 earth:`
  float field=wash(pos.xz*.19)*.63+wash(pos.xz*.69)*.27+wash(pos.xz*vec2(4.7,2.2))*.1;
  float growth=smoothstep(.32,.62,field+.064*micro)*smoothstep(1.5,5.8,pos.y-waterline);
  diffuseColor.rgb=mix(diffuseColor.rgb,grassPaint,growth);
  float scrub=wash(pos.xz*vec2(8.1,3.43)+field*1.64);
  shade+=.42*(field-.5)+nearby*(.2*micro+.16*(scrub-.5)+.12*smoothstep(.77,.93,scrub));
 `,
 sand:`
  float brush=wash(pos.xz*vec2(.32,.65)),silt=wash(pos.xz*vec2(1.8,4.));
  float wet=1.-smoothstep(.03,.83+brush*.57,pos.y-waterline);
  diffuseColor.rgb=mix(diffuseColor.rgb,siltPaint,wet*.86+.12*(silt-.5));
  shade+=.21*(brush-.5)+.13*(silt-.5)-wet*.23+nearby*(.14*micro-.18*smoothstep(.84,.98,spots));
  roughnessFactor-=wet*.25;
 `,
 grass:`
  float pigmentField=wash(pos.xz*.08)*.65+wash(pos.xz*.78)*.35;
  diffuseColor.rgb=mix(siltPaint,diffuseColor.rgb,smoothstep(.2,.55,pigmentField+.09*(pos.y-waterline)));
  shade+=.38*(pigmentField-.5)+nearby*(.2*micro+.13*(spots-.5));
 `,
 leaves:`
  float crown=wash(pos.xz*.25+pos.y*.13);
  shade+=.44*(crown-.5)+.09*nearby*micro;
  diffuseColor.rgb*=mix(vec3(.73,.89,1.03),vec3(1.24,1.07,.82),crown);
 `,
 wood:`
  vec2 grain=vec2(pos.x+pos.z,pos.y);
  if(abs(wn.y)>.65)grain=pos.xz;
  grain=vec2(grain.x*13.,grain.y*.95);
  shade+=nearby*(.18*(wash(grain)-.5)+.09*micro);
  shade-=.34*(1.-smoothstep(.02,.78,pos.y-waterline));
 `,
 boards:`
  vec2 grain=pos.xz*mat2(.995,.1,-.1,.995);
  float weather=wash(grain*vec2(.61,7.3));
  float knots=wash(grain*vec2(3.2,23.));
  shade-=.21*nearby*smoothstep(.72,.97,knots);
  shade+=nearby*(.24*(weather-.5)+.15*(wash(grain*vec2(1.8,46.))-.5)+.09*micro);
  roughnessFactor-=.16*weather;
 `,
 siding:`
  vec2 board=vec2(dot(pos.xz,vec2(.981,.194)),pos.y);
  if(abs(wn.x)>abs(wn.z))board.x=dot(pos.xz,vec2(-.194,.981));
  if(verticalBoards>.5&&abs(wn.y)<.65)board=board.yx;
  if(abs(wn.y)>.65)board=pos.xz;
  float grime=wash(board*vec2(.92,6.));
  float course=board.y*5.65;
  float joint=1.-smoothstep(.012,.044+fwidth(course),abs(fract(course+.5)-.5));
  if(verticalBoards>.5&&abs(wn.y)>.65)joint=0.;
  shade+=nearby*(.16*(wash(board*vec2(1.2,33.))-.5)+.08*micro+.23*(grime-.5));
  shade+=(1.-smoothstep(.1,.68,fwidth(course)))*(.29*(seed(vec2(floor(course),1.))-.5)-.35*joint);
  shade-=.22*(1.-smoothstep(.9,1.75,pos.y-waterline));
  roughnessFactor-=.12*grime;
 `,
 sheet:`
  float patina=wash(uvPaint*2.);
  shade+=.16*(patina-.5)+.07*nearby*micro;
  roughnessFactor+=.12*(patina-.5);
 `,
 tile:`shade+=.19*(wash(uvPaint*4.)-.5)+.14*nearby*micro;`,
 glass:`
  float reflectance=1.-abs(dot(normal,normalize(vViewPosition)));
  vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  float skyRay=reflection.y+.034*(wash(uvPaint*4.)-.5);
  diffuseColor.rgb*=.75+.16*wash(uvPaint);
  totalEmissiveRadiance+=vec3(.19,.32,.41)*(.065+.65*reflectance+.53*smoothstep(-.09,.23,skyRay));
 `,
 plain:`shade+=nearby*.08*micro;`,
 metal:`roughnessFactor+=.19*nearby*micro;`
};

export function summerMaterials(look:SummerLook){
 const cache=new Map<string,T.MeshStandardMaterial>();
 const common={
  shadowDirection:{value:new T.Vector3().fromArray(look.sun.direction).normalize()},
  grassPaint:{value:new T.Color(look.paint.grass)},siltPaint:{value:new T.Color(look.paint.silt)},
  waterline:{value:look.air.shore},fadeRange:{value:new T.Vector2(look.detail.fadeStart,look.detail.fadeEnd)},
  weathering:{value:look.detail.weathering}
 };
 return (batch:SummerBatch,geometry:T.BufferGeometry)=>{
  const i=batch.index;
  if(i===1){
   // Retain the existing ripple model and hull stencil, filter distant highlights for narrow lenses.
   const river=createMaterial('water',true);river.color.set(look.paint.river);river.roughness=.4;river.metalness=.13;
   return river;
  }
  const [base,grain,roughness,metalness=0]=finishFor(batch);
  const parts=colourParts(geometry,batch,look,base);
  const vertical=[137,138,165,166].includes(i);
  const flat=grain==='leaves'||[77,169,171,181,188,189,146,168,197,214].includes(i);
  const key=[base,grain,parts,flat,vertical,roughness,metalness].join('-');
  const cached=cache.get(key);if(cached)return cached;
  const m=new T.MeshStandardMaterial({color:parts?'#ffffff':look.paint[base],roughness,metalness,
   side:T.DoubleSide,flatShading:flat,vertexColors:parts});
  m.name='Summer · '+base+' · '+grain;
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,common,{verticalBoards:{value:vertical?1:0}});
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 paintPos; uniform vec3 shadowDirection;')
    .replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 localPaint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        localPaint=instanceMatrix*localPaint;
      #endif
      paintPos=(modelMatrix*localPaint).xyz;`)
    // Many v11 board tops and soffits have identical winding. Three flips
    // two-sided diffuse normals per fragment, but offsets shadow tests per
    // vertex. Orient only that offset into the light, after vNormal is saved.
    .replace('#include <shadowmap_vertex>',`
      transformedNormal=normalize(transformedNormal);
      if(dot(transformedNormal,mat3(viewMatrix)*shadowDirection)<0.)transformedNormal*=-1.;
      #include <shadowmap_vertex>`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
    #include <common>
    varying vec3 paintPos;
    uniform vec3 grassPaint,siltPaint;
    uniform vec2 fadeRange;
    uniform float waterline,weathering,verticalBoards;
    ${pigment}`).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 wn=inverseTransformDirection(normal,viewMatrix);
    vec3 pos=paintPos;
    vec2 uvPaint=abs(wn.y)>.7?pos.xz:vec2(abs(wn.x)>abs(wn.z)?pos.z:pos.x,pos.y);
    float nearby=1.-smoothstep(fadeRange.x,fadeRange.y,length(vViewPosition));
    float spots=wash(uvPaint*21.);
    float micro=(spots-.5)*(1.-smoothstep(.02,.09,max(fwidth(uvPaint.x),fwidth(uvPaint.y))));
    float shade=1.;
    ${surface[grain]}
    diffuseColor.rgb*=max(.28,1.+(shade-1.)*weathering);
    roughnessFactor=clamp(roughnessFactor,.14,1.);`);
  };
  m.customProgramCacheKey=()=> 'summer-d2-'+grain;
  cache.set(key,m);return m;
 };
}
