import * as THREE from 'three';
import photos from '../data/photos.json';

type Stop={config:{photoId:string;notes:string};position:THREE.Vector3};
/** Screen-readable thumbnails with leaders fixed to the actual source-surface checkpoints. */
export function createPhotoGallery(stops:Stop[],camera:THREE.Camera,openPhoto:(id:string)=>void,catalog:ReadonlyArray<{id:string;translation:string|null;filenameLabel:string;image:string;lead:string}>=photos){
 const gallery=document.createElement('div');gallery.id='photoGallery';gallery.setAttribute('aria-label','Photographs located in the landscape');
 const ns='http://www.w3.org/2000/svg',leaders=document.createElementNS(ns,'svg');leaders.setAttribute('aria-hidden','true');gallery.append(leaders);
 const entries=stops.map(stop=>{
  const photo=catalog.find(p=>p.id===stop.config.photoId)!;
  const button=document.createElement('button');button.type='button';button.dataset.photoId=photo.id;button.dataset.worldPosition=stop.position.toArray().join(',');
  const label=catalog===photos?photo.id.replace('photo_','Photo '):photo.lead,title=photo.translation??photo.filenameLabel;
  button.setAttribute('aria-label',`${label}: ${title}`);button.title=`${title}\n${stop.config.notes}`;
  const image=document.createElement('img');image.src=photo.image!.replace('/photos/','/photos/thumbnails/');image.alt='';image.decoding='async';image.width=96;image.height=56;
  const caption=document.createElement('span');caption.textContent=catalog===photos?label:photo.lead;
  let originalFallback=false;image.addEventListener('error',()=>{if(!originalFallback){originalFallback=true;image.src=photo.image!;return;}image.hidden=true;caption.textContent=label+' · unavailable';});
  button.append(image,caption);button.onclick=()=>openPhoto(photo.id);gallery.append(button);
  const line=document.createElementNS(ns,'line'),pin=document.createElementNS(ns,'circle');pin.setAttribute('r','4');leaders.append(line,pin);
  return {stop,button,line,pin};
 });
 const projected=new THREE.Vector3(),view=new THREE.Vector3();
 const lastCamera=new THREE.Matrix4(),lastProjection=new THREE.Matrix4();let lastWidth=0,lastHeight=0,wasVisible=false;
 const update=(visible:boolean)=>{
  gallery.hidden=!visible;if(!visible){wasVisible=false;return;}
  // No DOM/layout work for nine anchored cards while the inspection camera is still.
  if(wasVisible&&lastWidth===innerWidth&&lastHeight===innerHeight&&lastCamera.equals(camera.matrixWorldInverse)&&lastProjection.equals(camera.projectionMatrix))return;
  wasVisible=true;lastWidth=innerWidth;lastHeight=innerHeight;lastCamera.copy(camera.matrixWorldInverse);lastProjection.copy(camera.projectionMatrix);
  const width=innerWidth,height=innerHeight,w=100,h=78,placed:{x:number;y:number}[]=[];
  leaders.setAttribute('viewBox',`0 0 ${width} ${height}`);
  for(const {stop,button,line,pin} of entries){
   view.copy(stop.position).applyMatrix4(camera.matrixWorldInverse);
   projected.copy(stop.position).project(camera);
   const show=view.z<0&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1&&projected.z>=-1&&projected.z<=1;
   button.hidden=!show;line.style.display=pin.style.display=show?'':'none';if(!show)continue;
   const px=(projected.x+1)*width/2,py=(1-projected.y)*height/2;
   // Separate overlapping cards in screen space only; the pin and checkpoint never move.
   let x=px-w/2,y=py-h-16;
   search:for(const radius of [0,90,160,230,300])for(const angle of [-Math.PI/2,0,Math.PI,Math.PI/2,-Math.PI/4,-3*Math.PI/4,Math.PI/4,3*Math.PI/4]){
    x=Math.max(width>850?325:8,Math.min(width-w-12,px-w/2+Math.cos(angle)*radius));
    y=Math.max(110,Math.min(height-h-65,py-h-16+Math.sin(angle)*radius));
    if(x>width-310&&y<220)continue;
    if(!placed.some(p=>x<p.x+w+10&&x+w+10>p.x&&y<p.y+h+10&&y+h+10>p.y))break search;
   }
   placed.push({x,y});button.style.transform=`translate(${x}px,${y}px)`;
   for(const [key,value] of Object.entries({x1:px,y1:py,x2:Math.max(x,Math.min(x+w,px)),y2:Math.max(y,Math.min(y+h,py))}))line.setAttribute(key,String(value));
   pin.setAttribute('cx',String(px));pin.setAttribute('cy',String(py));
  }
 };
 return {element:gallery,update};
}
