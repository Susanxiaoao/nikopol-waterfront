import type {PhotoRecord} from '../interactions/photo';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Collision, type Slope} from './collision';
import slopes from '../data/collision-slopes.json';
import checkpoints from '../data/checkpoints.json';
import {PhotoOverlay} from '../interactions/photo';
import {ProximityTrigger} from '../interactions/proximity';
import {createCheckpointMarker} from '../interactions/checkpointMarker';

export type SummerWalk = {photos:PhotoRecord[];checkpoints:typeof checkpoints;spawn:number[];direction:number[];collision:Collision; directions:Record<string,number[]>;views:Record<string,[number[],number[]]>};
export class Walk {
  readonly collision: Collision;
  readonly feet = new THREE.Vector3();
  readonly checkpoint = new THREE.Vector3();
  active = false;
  suspended = false;
  wading = false;
  fastTravel=false;
  onReset?:(photoId?:string)=>void;
  grounded = true;
  private verticalSpeed = 0;
  get acceptsWalkKeys() { return this.locked || !!this.summer; }
  get photoOpen() { return this.photo.open; }
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private savedPosition = new THREE.Vector3();
  private savedQuaternion = new THREE.Quaternion();
  private photo: PhotoOverlay;
  private photoOrigin?: {id:string;position:THREE.Vector3;gaze:THREE.Quaternion};
  private stopSelect = document.createElement('select');
  private selectedStop = 0;
  readonly stops: {config:typeof checkpoints[number];position:THREE.Vector3;trigger:ProximityTrigger;marker:THREE.Group;seen:boolean}[];
  private stopLabel(id:string){return this.summer?.photos.find(p=>p.id===id)?.image.split('/').pop()?.split('.')[0]??id.replace('photo_','PHOTO ');}
  private distanceToStop(p:THREE.Vector3){return this.summer?Math.hypot(this.feet.x-p.x,this.feet.z-p.z):this.feet.distanceTo(p);}
  private get nearestStop() { return this.stops.reduce((a,b)=>this.distanceToStop(a.position)<=this.distanceToStop(b.position)?a:b); }
  private panel = document.createElement('div');
  private prompt = document.querySelector<HTMLDivElement>('#interaction')!;
  private distanceLabel = document.createElement('span');
  private replayButton = document.createElement('button');
  private lockStatus = document.createElement('p');

  constructor(
    private camera: THREE.PerspectiveCamera,
    private orbit: OrbitControls,
    private canvas: HTMLCanvasElement,
    private app: HTMLElement,
    meshes: THREE.Mesh[],
    scene: THREE.Scene,
    private summer?:SummerWalk,
  ) {
    const points=summer?.checkpoints ?? checkpoints;
    this.collision = summer?.collision ?? new Collision(meshes, slopes as Slope[]);
    const config = points[0];
    const cp = config.localPosition;
    this.checkpoint.set(cp[0], summer?cp[1]:this.collision.height(cp[0], cp[2]), cp[2]);
    this.stops=points.map(c=>{
      const position=summer?new THREE.Vector3().fromArray(c.localPosition):new THREE.Vector3(c.localPosition[0],this.collision.height(c.localPosition[0],c.localPosition[2]),c.localPosition[2]);
      if(!Number.isFinite(position.y))throw new Error(`Photo stop ${c.photoId} has no source ground`);
      const marker=createCheckpointMarker(position,this.stopLabel(c.photoId));scene.add(marker);
      return {config:c,position,marker,trigger:new ProximityTrigger(c.activationRadius,c.exitRadius,c.dwellSeconds,c.cooldownSeconds),seen:false};
    });
    this.photo = new PhotoOverlay(config.photoId, {
      onOpen: () => this.pause(),
      onSelect: id => this.previewPhoto(id),
      onClose: id => this.finishPhoto(id),
    },summer?.photos);
    this.panel.id = 'walkPanel';
    this.panel.innerHTML = '<button id="resumeWalk">Resume walk</button><button id="resetWalk">Reset · R</button><button id="exitWalk">Inspect model</button><p class="stationAccessHint">Station upper deck: enter anywhere across the wide wooden approach on the hill side. The river stairs lead down to the water.</p>';
    this.lockStatus.id = 'lockStatus';this.lockStatus.setAttribute('role', 'status');this.lockStatus.hidden = true;
    this.panel.append(this.lockStatus);app.append(this.panel);
    this.panel.querySelector('#resumeWalk')!.addEventListener('click', () => this.lock());
    this.panel.querySelector('#resetWalk')!.addEventListener('click', () => this.reset());
    this.panel.querySelector('#exitWalk')!.addEventListener('click', () => this.exit());

    const tour=document.createElement('label');tour.className='photoTour';tour.textContent='Photo stops · Esc releases the mouse';
    const select=this.stopSelect;select.id='photoStopSelect';select.setAttribute('aria-label','Photo stop');
    points.forEach((c,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=this.stopLabel(c.photoId)+' · '+c.label;select.append(option);});
    const visit=document.createElement('button');visit.id='visitPhotoStop';visit.textContent='Go to selected stop';
    visit.onclick=()=>{this.selectedStop=Number(select.value);this.reset(true);if(summer)this.openPhoto(this.stops[this.selectedStop]);else void this.lock();};tour.append(select,visit);this.panel.append(tour);
    this.distanceLabel.className = 'checkpointDistance';
    this.replayButton.textContent = 'E · View photograph again';
    this.replayButton.onclick = () => this.openPhoto();
    const reticle = document.createElement('div');reticle.id = 'reticle';reticle.textContent = '·';app.append(reticle);

    addEventListener('keydown', e => {
      if (!this.active || this.suspended || this.photo.open) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'Escape') { this.pause(); return; }
      if (this.locked || this.summer) this.keys.add(e.code);
      if (e.code === 'Space' && !e.repeat && this.acceptsWalkKeys && this.grounded && !this.wading) {
        this.grounded = false; this.verticalSpeed = 4.5;
      }
      if (e.code === 'KeyR') this.reset();
      if (e.code === 'KeyE' && !e.repeat && (this.locked || this.summer) && this.nearPhoto) this.openPhoto();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.pause());
    addEventListener('pointerlockchange', () => {
      this.keys.clear();
      this.panel.classList.toggle('locked', this.locked);
      if (this.locked) this.lockStatus.hidden = true;
    });
    addEventListener('mousemove', e => {
      if (!this.active || this.suspended || !this.locked || this.photo.open) return;
      this.yaw -= e.movementX * .002;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * .002, -1.4, 1.4);
      this.orient();
    });
    if(summer)this.panel.querySelector('.stationAccessHint')!.textContent='F · Rent a boat at the rescue station landing. B · Bathe at a changing deck. T · Sunbathe on Orlov Island.';
    if(summer){
      this.canvas.addEventListener('pointermove',e=>{
        if(this.active && !this.suspended && !this.locked && !this.photo.open && e.buttons===1){
          this.yaw-=e.movementX*.002;this.pitch=THREE.MathUtils.clamp(this.pitch-e.movementY*.002,-1.4,1.4);this.orient();
        }
      });
    }
    this.reset();
  }

  get locked() { return document.pointerLockElement === this.canvas; }
  get checkpointDistance() { return this.distanceToStop(this.checkpoint); }
  get nearPhoto() { return this.distanceToStop(this.nearestStop.position) <= this.nearestStop.config.activationRadius; }

  private orient() { this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); }

  reset(useStop=false) {
    this.grounded = true; this.verticalSpeed = 0; this.wading=false;
    const [x, , z] = this.summer && !useStop ? this.summer.spawn : this.stops[this.selectedStop].config.walkSpawn;
    this.feet.set(x, this.collision.height(x, z), z);
    this.yaw = Math.atan2(this.feet.x - this.stops[this.selectedStop].position.x, this.feet.z - this.stops[this.selectedStop].position.z);
    this.pitch = -.08;
    const dir=this.summer && (useStop?this.summer.directions[this.stops[this.selectedStop].config.photoId]:this.summer.direction);
    if(dir){const direction=new THREE.Vector3(...dir).normalize();this.yaw=Math.atan2(-direction.x,-direction.z);this.pitch=Math.asin(direction.y);}
    this.stops.forEach(s=>s.trigger.reset(this.distanceToStop(s.position)));
    if (this.active) {
      this.camera.position.copy(this.feet).add(new THREE.Vector3(0, 1.65, 0));this.orient();
    }
    this.keys.clear();
    this.onReset?.(useStop?this.stops[this.selectedStop].config.photoId:undefined);
  }

  /** Place a grounded player after a boat landing; preserve normal input orientation. */
  relocate(position:THREE.Vector3,lookAt:THREE.Vector3) {
    this.pause();this.feet.copy(position);this.grounded=true;this.verticalSpeed=0;this.wading=false;
    this.yaw=Math.atan2(position.x-lookAt.x,position.z-lookAt.z);this.pitch=-.08;
    this.camera.position.copy(position).add(new THREE.Vector3(0,1.65,0));this.orient();
    this.stops.forEach(s=>s.trigger.reset(this.distanceToStop(s.position)));
  }

  async lock() {
    if (!this.active || this.suspended || this.photo.open) return;
    try { await this.canvas.requestPointerLock(); }
    catch {
      this.lockStatus.hidden = false;
      this.lockStatus.textContent = this.summer ? 'Drag to look · WASD to walk' : 'Mouse capture was declined. Select Resume walk to try again.';
    }
  }

  enter(useStop=false) {
    if (!this.active) { this.savedPosition.copy(this.camera.position);this.savedQuaternion.copy(this.camera.quaternion); }
    this.active = true;this.orbit.enabled = false;this.app.classList.add('walk-mode');this.stops.forEach(s=>s.marker.visible=true);
    this.prompt.replaceChildren(this.distanceLabel, this.replayButton);
    this.reset(useStop);this.updatePrompt();void this.lock();
  }

  pause() { this.keys.clear();if (document.pointerLockElement === this.canvas) document.exitPointerLock(); }

  exit() {
    this.pause();this.active = false;this.stops.forEach(s=>s.marker.visible=false);this.app.classList.remove('walk-mode');
    this.orbit.enabled = true;this.camera.position.copy(this.savedPosition);this.camera.quaternion.copy(this.savedQuaternion);
    this.prompt.replaceChildren();
    document.querySelector('#legend')!.textContent = 'DRAG Orbit · SCROLL Zoom · RIGHT DRAG Pan'+(this.summer?' · Double-click to walk':'');
  }

  inspectPhoto(photoId:string) {
    if(this.active)return;
    const stop=this.stops.find(s=>s.config.photoId===photoId);
    if(stop)this.openPhoto(stop);
  }

  showBoatPhoto(id:string){
    const stop=this.stops.find(s=>s.config.photoId===id);
    if(stop&&this.suspended&&!this.photoOpen)this.openPhoto(stop);
  }

  private openPhoto(stop=this.nearestStop) {
    if (this.photo.open || (this.active && !this.summer && !this.grounded)) return;
    const id=stop.config.photoId;
    if(this.summer){
      this.photoOrigin={id,position:this.camera.position.clone(),gaze:this.camera.quaternion.clone()};
      if(this.active)this.stopSelect.selectedIndex=this.selectedStop=this.stops.indexOf(stop);
    }
    if(this.active){
      stop.seen=true;
      // Previewing the offshore photo at the dock must not suppress the
      // actual viewpoint when the player immediately boards the boat.
      if(this.suspended || this.distanceToStop(stop.position)<=stop.trigger.radius)stop.trigger.consume();
    }
    this.photo.show(id,this.active||!!this.summer);
    this.updatePrompt();
  }

  private previewPhoto(id:string) {
    const view=this.summer?.views[id];
    if(view){
      this.camera.position.fromArray(view[0]);this.camera.lookAt(this.camera.position.clone().add(new THREE.Vector3(...view[1])));
    }
    return this.stops.find(s=>s.config.photoId===id)?.config.notes??'';
  }

  private finishPhoto(continueAt?:string) {
    this.keys.clear();
    const origin=this.photoOrigin;
    this.photoOrigin=undefined;
    if(origin){
      // Keep the precise walking position or boat journey when resuming the
      // original photo. A different photo needs its own safe walking position.
      this.camera.position.copy(origin.position);
      this.camera.quaternion.copy(origin.gaze);
      const travel=continueAt && (!this.active || continueAt!==origin.id);
      const index=travel ? this.stops.findIndex(s=>s.config.photoId===continueAt) : -1;
      if(index>=0){
        this.stopSelect.selectedIndex=this.selectedStop=index;
        this.stops[index].seen=true;
        // Reset disarms nearby photo triggers at the actual destination.
        if(!this.active)return this.enter(true);
        this.reset(true);
      }
    }
    if(this.active){
      this.updatePrompt();
      if(this.summer||continueAt)void this.lock();
    }
  }

  private updatePrompt() {
    const stop=this.nearestStop,label=this.stopLabel(stop.config.photoId);
    this.stops.forEach(s=>s.marker.visible=this.active&&!this.suspended&&!this.photo.open);
    this.distanceLabel.hidden = this.photo.open;
    const guidance=this.summer&&stop.config.photoId==='photo_02'?'Take the boat at the rescue station':this.summer&&stop.config.photoId==='photo_10'?'Wade out from the sand spit':'Walk toward the camera marker';
    this.distanceLabel.textContent = this.nearPhoto
      ? `${label} · Historical photograph`
      : `${label} · ${Math.ceil(this.distanceToStop(stop.position))} m · ${guidance}`;
    this.replayButton.hidden = this.photo.open || !this.nearPhoto;
    this.replayButton.textContent = stop.seen ? 'E · View photograph again' : 'E · View historical photograph';
  }

  update(dt: number) {
    if (!this.active) return;
    if(this.summer)this.panel.inert=this.suspended;
    if (this.suspended) { this.stops.forEach(s=>s.marker.visible=false); return; }
    const walking = (this.locked || !!this.summer) && !this.photo.open && !document.hidden;
    if (walking) {
      let forward = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
      let side = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'));
      const length = Math.hypot(forward, side) || 1;forward /= length;side /= length;
      const speed = this.wading ? 1.2 : this.fastTravel ? 14 : this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 4.8 : 2.4;
      // Small fixed-size substeps keep running/jumping from tunnelling through collision.
      const elapsed = Math.min(Math.max(dt,0),.1), steps = Math.max(1,Math.ceil(elapsed/(1/120))), step = elapsed/steps;
      for (let i=0;i<steps;i++) {
        const dx = (-Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side)*speed*step;
        const dz = (-Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side)*speed*step;
        if (this.grounded) { if(dx!==0||dz!==0)this.feet.copy(this.collision.move(this.feet,dx,dz)); }
        else {
          this.verticalSpeed -= 12*step;
          const air=this.collision.moveAir(this.feet,dx,dz,this.verticalSpeed*step);
          this.feet.copy(air.position);
          if(air.hitCeiling)this.verticalSpeed=0;
          if(air.landed){this.grounded=true;this.verticalSpeed=0;}
        }
      }
      this.camera.position.copy(this.feet).add(new THREE.Vector3(0, this.wading?1.15:1.65, 0));
    }
    const nearest=this.nearestStop;
    for(const stop of this.stops){
      if(stop.trigger.update(this.distanceToStop(stop.position),dt,walking&&(!!this.summer||this.grounded)&&stop===nearest&&!this.photo.open))this.openPhoto(stop);
    }
    this.updatePrompt();
    document.querySelector('#legend')!.textContent = this.photo.open
      ? this.summer ? 'Historical photograph · Continue at the selected stop or close to return' : 'Historical photograph · Continue walking or close to pause'
      : this.locked ? 'WASD Walk · SHIFT Run · SPACE Jump · MOUSE Look · R Reset · ESC Release mouse'
      : this.summer ? 'WASD Walk · Drag to look · SPACE Jump · E Photograph · R Reset' : 'Walk paused · Resume walk to capture mouse';
  }
}
