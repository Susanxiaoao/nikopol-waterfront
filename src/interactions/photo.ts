import photos from '../data/photos.json';

export type PhotoRecord = Pick<(typeof photos)[number], "id"|"image"|"filenameLabel"|"translation"|"date"|"captionSummary"|"attribution"|"usageStatus"|"verificationStatus"|"sourceUrl">;

interface PhotoCallbacks {
  onOpen: () => void;
  onSelect: (id:string) => string;
  onClose: (continueAt?:string) => void;
}

export class PhotoOverlay {
  private display!: (id:string)=>void;
  readonly dialog = document.createElement('dialog');

  constructor(photoId: string, private callbacks: PhotoCallbacks, catalog:PhotoRecord[]=photos) {
    const photo = catalog.find(item => item.id === photoId);
    if (!photo?.image) throw new Error(`Original image missing for checkpoint ${photoId}.`);
    this.dialog.setAttribute('aria-labelledby', 'photoTitle');
    this.dialog.innerHTML = `
      <p class="eyebrow">HISTORICAL PHOTOGRAPHS</p><label>Browse the supplied collection <select id="photoSelect" aria-label="Historical photograph"></select></label>
      <img src="${photo.image}" alt="User-supplied historical photograph of boats, bathing houses and the rescue station beside the bank">
      <p id="photoImageStatus" role="status" hidden></p>
      <h2 id="photoTitle">Rescue station & bathing houses</h2>
      <p id="photoSummary"></p>
      <p class="photoHint" id="photoDate"></p>
      <details class="photoEvidence"><summary>Source & evidence status</summary>
        <p id="photoLabel"></p><p id="photoCredit"></p><p id="photoVerification"></p>
        <p><a id="photoSource" target="_blank" rel="noreferrer">View source record</a></p>
        <p>${catalog===photos?'Numbered stops use estimated local viewpoints. Offshore and disputed views are labelled as comparison stops.':'Camera positions follow the numbered Rhino views. Each comparison uses an estimated lens and angle. Roofs, shore details and distant buildings include interpretation.'}</p>
      </details>
      <div class="photoActions"><button id="continuePhoto" autofocus>Continue walking</button><button id="closePhoto">Close photograph</button></div>
      <p id="checkpointEvidence" class="photoHint"></p><p id="photoVisitHint" class="photoHint">You can leave this stop and return to see the photograph again.</p>`;
    const image = this.dialog.querySelector('img')!;
    const select=this.dialog.querySelector<HTMLSelectElement>('#photoSelect')!;
    for(const item of catalog){const option=document.createElement('option');option.value=item.id;option.textContent=`${catalog===photos?item.id.replace('photo_','Photo '):item.image.split('/').pop()?.split('.')[0]} · ${item.translation??item.filenameLabel}`;select.append(option);}
    const display=(id:string)=>{const item=catalog.find(p=>p.id===id)!;
      image.src=item.image!;image.alt=item.translation??item.filenameLabel;
      this.dialog.querySelector('#photoTitle')!.textContent=item.translation??item.filenameLabel;
      this.dialog.querySelector('#photoSummary')!.textContent=item.captionSummary;
      this.dialog.querySelector('#photoDate')!.textContent=`Source date: ${item.date??'not supplied'}. ${catalog===photos?'Local viewpoint remains approximate.':'Rhino viewpoint with an estimated lens and angle.'}`;
      this.dialog.querySelector('#photoLabel')!.textContent=item.filenameLabel;
      this.dialog.querySelector('#photoCredit')!.textContent=item.attribution+' '+item.usageStatus;
      this.dialog.querySelector('#photoVerification')!.textContent=item.verificationStatus;
      this.dialog.querySelector<HTMLAnchorElement>('#photoSource')!.href=item.sourceUrl;
      this.dialog.querySelector<HTMLParagraphElement>('#photoImageStatus')!.hidden=true;
    };
    this.display=id=>{
      select.value=id;
      display(id);
      this.dialog.querySelector('#checkpointEvidence')!.textContent=this.callbacks.onSelect(id);
    };
    select.value=photoId;display(photoId);select.onchange=()=>this.display(select.value);

    image.addEventListener('error', () => {
      const status = this.dialog.querySelector<HTMLParagraphElement>('#photoImageStatus')!;
      status.hidden = false;
      status.textContent = 'The original photograph could not be loaded. Its source record is available below.';
    });
    document.body.append(this.dialog);
    this.dialog.querySelector('#closePhoto')!.addEventListener('click', () => this.dialog.close());
    this.dialog.querySelector('#continuePhoto')!.addEventListener('click', () => {
      this.dialog.close('continue');
      // Pointer lock must be requested within this explicit user gesture.
      this.callbacks.onClose(select.value);
    });
    this.dialog.addEventListener('close', () => {
      if (!this.dialog.open && this.dialog.returnValue!=='continue') this.callbacks.onClose();
    });
  }

  get open() { return this.dialog.open; }

  show(photoId:string, walking=true) {
    if (this.open) return;
    this.dialog.returnValue='';
    this.display(photoId);
    this.dialog.querySelector<HTMLButtonElement>('#continuePhoto')!.hidden=!walking;
    this.dialog.querySelector('#photoVisitHint')!.textContent=walking?'You can leave this stop and return to see the photograph again.':'Close the photograph to return to model inspection.';
    this.callbacks.onOpen();
    this.dialog.showModal();
  }
}
