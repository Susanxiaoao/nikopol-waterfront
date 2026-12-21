import * as T from 'three';
import './summerComparison.css';

// The named v11 views supply the eye and the walking direction. These are
// separate, interpretive optical fits for the full, uncropped scans. The
// heading runs from -Z toward +X, pitch is positive up, FOV is vertical.
//                                     heading   pitch   FOV
export const photoFits:Record<string,[number,number,number]>={
 '328870': [168.15,-5.85,44.5], // cupola and spar on the moored boat
 '328401': [-66.2,  3.6, 45.0], // station piles and cathedral domes
 '335723': [-116.5,-10,  37.2], // basket, bathers and distant cathedral
 '328416': [39.5, -4.8, 46.5], // station deck and freight pier
 '328409': [9.9,  -3.15,24.7], // last two roof ridges and steamer
 '268875': [-8.0, -2.22,21.9], // crest, promenade bend and oblique ryazh
 '328903': [130.8,-6.2, 35.5], // crown of the straight ryazh and inlet
 '268876': [60.4, -8.55,41.6], // washing ledges and vanishing point
 '328898': [29.55,-9.15,31.0], // island and turn of the breakwater
 '331039': [-89.2,  1.1, 47.5], // foreground boulder and cottage
 '331043': [128, -11.25, 45.0], // path and shore behind the village
};

export function summerComparison(
 canvas:HTMLCanvasElement, camera:T.PerspectiveCamera,
 resize:(width:number,height:number)=>void, catalog:{id:string;lead:string}[]
){
 const dialog=document.querySelector('dialog')!;
 const photo=dialog.querySelector('img')!;
 const selection=dialog.querySelector<HTMLSelectElement>('#photoSelect')!;
 const actions=dialog.querySelector<HTMLElement>('.photoActions')!;
 const compare=document.createElement('button');
 const label='Compare with the modeled view';
 compare.textContent=label;
 const overlay=document.createElement('label');
 overlay.className='scanOverlay';
 overlay.innerHTML='<span></span> Photo overlay <input type="range" min="0" max="100" value="0" aria-label="Historical photograph opacity">';
 const opacity=overlay.querySelector('input')!;
 opacity.oninput=()=>dialog.style.setProperty('--scan-opacity',String(+opacity.value/100));
 actions.prepend(overlay,compare);

 const normalFov=camera.fov;
 const original=new T.Quaternion();
 let comparing=false;

 function frame(){
  const available=comparing?Math.max(1,dialog.getBoundingClientRect().top):innerHeight;
  // Derive the frame from the file so the scan and 3D projection share
  // the exact same rectangle, even in portrait or on an ultrawide display.
  const ratio=comparing&&photo.naturalHeight?photo.naturalWidth/photo.naturalHeight:innerWidth/innerHeight;
  const width=Math.min(innerWidth,available*ratio),height=width/ratio;
  const x=(innerWidth-width)/2,y=(available-height)/2;
  canvas.style.left=x+'px';
  canvas.style.top=y+'px';
  dialog.style.setProperty('--scan-x',x+'px');
  dialog.style.setProperty('--scan-y',y+'px');
  dialog.style.setProperty('--scan-w',width+'px');
  dialog.style.setProperty('--scan-h',height+'px');
  camera.aspect=ratio;
  camera.updateProjectionMatrix();
  resize(width,height);
 }

 function toggle(show:boolean){
  if(show===comparing)return;
  comparing=show;
  dialog.classList.toggle('model-comparison',show);
  compare.textContent=show?'Show historical photograph':label;
  if(show){
   original.copy(camera.quaternion);
   const number=catalog.find(p=>p.id===selection.value)!.lead;
   const fit=photoFits[number];
   if(fit){
    const [heading,pitch,vertical]=fit;
    camera.rotation.set(T.MathUtils.degToRad(pitch),-T.MathUtils.degToRad(heading),0,'YXZ');
    camera.fov=vertical;
   }
   overlay.querySelector('span')!.textContent=number;
   opacity.value='0';
   dialog.style.setProperty('--scan-opacity','0');
  }else{
   camera.fov=normalFov;
   // Closing the dialog already restored a walk, orbit or boat position.
   if(dialog.open)camera.quaternion.copy(original);
  }
  frame();
 }
 compare.onclick=()=>toggle(!comparing);
 dialog.addEventListener('close',()=>toggle(false));
 photo.addEventListener('load',()=>{if(comparing)frame()});
 addEventListener('resize',frame);
 frame();
}
