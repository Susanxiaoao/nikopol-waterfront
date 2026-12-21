import * as THREE from 'three';
import {Walk} from '../player/walk';
import island from '../data/island.json';

/** Optional seated beach pause, not a claim about a documented historical facility. */
export class BeachVisit {
 resting=false;
 readonly position=new THREE.Vector3(...island.sunbath);
 private panel=document.createElement('section');
 private button=document.createElement('button');
 private message=document.createElement('p');
 private startFeet=new THREE.Vector3();
 private look=new THREE.Vector3();
 private seconds=0;
 constructor(private walk:Walk,private camera:THREE.Camera,scene:THREE.Scene,spot?:number[],private town=[2,3,-30]){
  if(spot)this.position.fromArray(spot);
  this.position.y=walk.collision.height(this.position.x,this.position.z);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#f6eed8';ctx.fillRect(0,0,512,128);ctx.fillStyle='#315446';ctx.textAlign='center';ctx.font='bold 45px Arial';ctx.fillText('BEACH · SUNBATHE',256,82);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const marker=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false,toneMapped:false}));marker.position.copy(this.position).add(new THREE.Vector3(0,1.5,0));marker.scale.set(3.2,.8,1);scene.add(marker);
  this.panel.id='beachPanel';const title=document.createElement('strong');title.textContent='ORLOV · Open beach';
  this.button.id='sunbatheAction';this.button.onclick=()=>this.resting?this.stand(true):this.sit();
  const note=document.createElement('small');note.textContent='An interpretive beach visit. Photo 03 looks back toward Nikopol.';
  if(spot)note.textContent='An interpretive beach visit. Photograph 335723 looks back toward Nikopol.';this.panel.append(title,this.message,this.button,note);document.querySelector('#app')!.append(this.panel);
  addEventListener('keydown',e=>{if(e.repeat||!walk.active||walk.photoOpen)return;const target=e.target;if(target instanceof HTMLElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))return;if(e.code==='KeyT'&&(this.resting||walk.acceptsWalkKeys)){e.preventDefault();this.resting?this.stand(true):this.sit();}if(e.code==='Escape'&&this.resting)this.stand();});
  this.marker=marker;this.update(0);
 }
 private marker:THREE.Sprite;
 get near(){return this.walk.feet.distanceTo(this.position)<island.sunbathRadius;}
 sit(){if(!this.walk.active||this.walk.suspended||!this.walk.grounded||!this.near||this.walk.photoOpen)return;this.resting=true;this.seconds=0;this.startFeet.copy(this.walk.feet);this.camera.getWorldDirection(this.look);this.walk.pause();this.walk.suspended=true;this.update(0);}
 stand(resume=false,restoreView=true){if(!this.resting)return;this.resting=false;this.walk.suspended=false;if(this.walk.active&&restoreView){this.camera.position.copy(this.walk.feet).add(new THREE.Vector3(0,1.65,0));this.camera.lookAt(this.camera.position.clone().add(this.look));}if(resume)void this.walk.lock();}
 update(dt:number){
  if(this.resting&&(!this.walk.active||this.walk.feet.distanceTo(this.startFeet)>1))this.stand(false,false);
  this.marker.visible=this.walk.active&&!this.walk.photoOpen&&this.walk.feet.distanceTo(this.position)<140;
  this.panel.hidden=!this.walk.active||this.walk.photoOpen||(!this.resting&&(!this.near||this.walk.suspended));
  if(this.resting){if(!document.hidden)this.seconds+=dt;this.camera.position.copy(this.startFeet).add(new THREE.Vector3(0,.6,0));this.camera.lookAt(new THREE.Vector3().fromArray(this.town));}
  const message=this.resting?`Resting on the beach · ${Math.floor(this.seconds)} s. Take your time, then stand to explore or return to the boat.`:'Press T to sit and sunbathe. Follow the camera marker or return to the boat landing.';
  if(this.message.textContent!==message)this.message.textContent=message;
  this.button.textContent=this.resting?'Stand up · T':'Sunbathe · T';
 }
}
