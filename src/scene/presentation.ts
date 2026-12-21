import type {SummerLook} from "./summerLook";
import {morningSky} from "./summerSky";
import {summerPrint} from "./summerPrint";
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {waterTime} from './materials';
export function setupPresentation(scene:THREE.Scene,renderer:THREE.WebGLRenderer){
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.72;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.fog=new THREE.FogExp2('#cbd7d3',.00065);
  const sky=new Sky();sky.scale.setScalar(4500);scene.add(sky);
  const u=sky.material.uniforms;u.turbidity.value=5;u.rayleigh.value=1.5;u.mieCoefficient.value=.003;u.mieDirectionalG.value=.8;u.sunPosition.value.set(-.55,.7,.35);
  const environment=new THREE.Scene();const envSky=sky.clone();environment.add(envSky);
  const pmrem=new THREE.PMREMGenerator(renderer);const environmentMap=pmrem.fromScene(environment,.03,.1,6000);scene.environment=environmentMap.texture;scene.environmentIntensity=.025;pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xc7dfef,0x807353,.8));
  const sun=new THREE.DirectionalLight(0xffecd0,2.6);sun.position.set(-80,140,60);sun.target.position.set(25,0,-40);scene.add(sun,sun.target);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-130,right:130,top:130,bottom:-130,near:1,far:450});sun.shadow.bias=-.0007;sun.shadow.normalBias=.15;
  return {update:(seconds:number)=>{waterTime.value=seconds;},refreshShadows:()=>{renderer.shadowMap.needsUpdate=true;}};
}

// The masterplan covers more than a kilometre. Keep one local shadow map
// around the visitor, refreshing its snapped origin only after a long step.
export function setupSummerPresentation(scene:THREE.Scene,renderer:THREE.WebGLRenderer,
 camera:THREE.PerspectiveCamera,look:SummerLook){
 const {sun,skylight,shadow}=look;
 const direction=new THREE.Vector3().fromArray(sun.direction).normalize();
 const key=new THREE.DirectionalLight(sun.colour,sun.intensity);
 const hemisphere=new THREE.HemisphereLight(skylight.sky,skylight.ground,skylight.intensity);
 let reflections:THREE.Texture|null=null;
 const dome=morningSky(look,direction);
 // Integrate the same sky once for reflected light on zinc, glazing and river.
 if(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')){
  const skyScene=new THREE.Scene();skyScene.add(dome);
  const pmrem=new THREE.PMREMGenerator(renderer);
  reflections=pmrem.fromScene(skyScene,.035,.1,20).texture;
  pmrem.dispose();
 }
 scene.add(hemisphere,key,key.target,dome);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;key.castShadow=true;
 key.shadow.mapSize.setScalar(shadow.resolution);
 key.shadow.bias=shadow.bias;key.shadow.normalBias=shadow.normalBias;key.shadow.radius=shadow.softness;
 const print=summerPrint(renderer,camera,look,direction);
 let radius=0;
 function centre(){
  const at=camera.position,target=key.target.position;
  const above=Math.max(0,at.y-25),extent=above<65?shadow.extent:Math.min(820,Math.ceil(above/60)*90);
  if(extent===radius&&Math.abs(at.x-target.x)<shadow.snap&&Math.abs(at.z-target.z)<shadow.snap)return;
  radius=extent;
  const unit=shadow.snap;
  target.set(Math.round(at.x/unit)*unit,5,Math.round(at.z/unit)*unit);
  key.position.copy(target).addScaledVector(direction,extent*2.5);
  Object.assign(key.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,near:.5,far:extent*5});
  key.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate=true;
 }
 return {reflections,resize:print.resize,render(seconds:number){
  waterTime.value=seconds;centre();print.draw(scene,seconds);
 }};
}
