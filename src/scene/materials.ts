import * as THREE from 'three';
import type {Entry} from './model';

// Presentation colours are interpretation: the reference photographs are monochrome.
const noiseGLSL = `
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
`;
export const waterTime={value:0};
export function materialKind(e:Entry):string {
  if(e.layerIndex===43)return 'terrain';
  if(e.layerIndex===3)return 'water';
  const name=e.name.toLowerCase();
  if(/roof|dome|cupola/.test(name))return 'roof';
  if(/window|glass/.test(name))return 'glass';
  if(/stone|foundation|tread|landing|ribbon|revetment/.test(name))return 'stone';
  if(/brace|support|deck|railing|post|fence|boat|beam|frame|plank|awning/.test(name))return 'wood';
  return 'plaster';
}
export function createMaterial(kind:string,filterRipples=false):THREE.MeshStandardMaterial {
  const palette:Record<string,string>={terrain:'#aba083',water:'#597b7d',roof:'#626c69',glass:'#3b5256',stone:'#a39d8c',wood:'#84725a',plaster:'#ddd5bc'};
  const m=new THREE.MeshStandardMaterial({color:palette[kind],roughness:kind==='water'?.24:kind==='glass'?.3:.94,metalness:kind==='water'?.25:kind==='roof'?.13:0,side:THREE.DoubleSide});
  m.name=`Interpretive ${kind}`;
  if(kind==='water')m.envMapIntensity=3;
  m.onBeforeCompile=shader=>{
    shader.uniforms.waterTime=waterTime;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 surfacePosition;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfacePosition=(modelMatrix*vec4(position,1.0)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 surfacePosition;uniform float waterTime;\n${noiseGLSL}`);
    let color='';
    if(kind==='terrain')color=`
      vec2 p=surfacePosition.xz;
      float broad=noise21(p*.075)*.65+noise21(p*.29)*.35;
      float grit=mix(.5,noise21(p*9.0),1.0-smoothstep(.04,.2,length(fwidth(surfacePosition))));
      float upper=smoothstep(4.0,10.5,surfacePosition.y);
      float cover=smoothstep(.37,.7,broad)*upper;
      vec3 earth=mix(vec3(.34,.30,.23),vec3(.60,.53,.40),broad);
      vec3 growth=mix(vec3(.23,.28,.14),vec3(.39,.42,.24),broad);
      diffuseColor.rgb=mix(earth,growth,cover*.82)*(0.9+grit*.2);
      // Revetment-like stone grain restricted to the local bank, not added geometry.
      float bank=(1.0-smoothstep(7.0,10.0,surfacePosition.y))*smoothstep(.4,1.2,surfacePosition.y);
      bank*=1.0-smoothstep(80.0,120.0,abs(p.y+35.0));
      float detail=1.0-smoothstep(.12,.5,length(fwidth(surfacePosition)));
      if(bank>.01&&detail>.01){
      vec2 cell=p*2.5;vec2 base=floor(cell),f=fract(cell);float nearest=10.0,second=10.0,stoneTone=.5;
      for(int ix=-1;ix<=1;ix++){for(int iy=-1;iy<=1;iy++){
        vec2 offset=vec2(float(ix),float(iy));vec2 seed=vec2(hash21(base+offset),hash21(base+offset+17.3));
        float d=length(offset+.2+seed*.6-f);
        if(d<nearest){second=nearest;nearest=d;stoneTone=seed.x;}else{second=min(second,d);}
      }}
      float seam=1.0-smoothstep(.015,.055,second-nearest);
      vec3 stones=mix(vec3(.40,.38,.32),vec3(.61,.58,.48),stoneTone)*(1.0-seam*.25);
      stones=mix(vec3(.50,.47,.39),stones,detail);
      diffuseColor.rgb=mix(diffuseColor.rgb,stones,bank*.62);
      }
    `;
    else if(kind==='water')color=`
      vec2 p=surfacePosition.xz;
      float ripples=sin(p.x*1.7+p.y*.6+noise21(p*.3)*3.0+waterTime*.8)*.55+sin(p.y*4.1-p.x*.25-waterTime*.6)*.25;
      ${filterRipples?'ripples*=1.-smoothstep(.2,.98,length(fwidth(p)));':''}
      diffuseColor.rgb*=.97+.035*ripples;
    `;
    else color=`
      float grain=noise21(surfacePosition.xz*${kind==='wood'?'vec2(30.0,1.6)':'5.0'}+surfacePosition.y*${kind==='wood'?'vec2(.3,1.4)':'vec2(1.7,1.3)'});
      grain=mix(.5,grain,1.0-smoothstep(.07,.3,length(fwidth(surfacePosition))));
      diffuseColor.rgb*=.94+.10*grain;
    `;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\n${color}`);
    if(kind==='water')shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec2 wave=vec2(cos(surfacePosition.x*2.8+surfacePosition.z*1.3+waterTime*.9),sin(surfacePosition.z*3.4-surfacePosition.x*.6-waterTime*.65));
      ${filterRipples?`
       // Filter repeating reflection bands as ripples recede below a pixel.
       float band=1.-smoothstep(.04,.68,length(fwidth(surfacePosition.xz)));
       wave*=band*(.47+.53*noise21(surfacePosition.xz*.24));
      `:''}
      normal=normalize(normal+vec3(wave.x*.025,wave.y*.025,0.0));`);
  };
  m.customProgramCacheKey=()=>`nikopol-presentation-${kind}-${filterRipples}`;
  return m;
}
