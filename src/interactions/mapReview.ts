import traces from '../data/map-traces.json';
import layout from '../data/map-layout.json';
type Report={traceAccepted:string[];traceSkipped:{id:string;reason:string}[];sourceFootprints:number[][][]};
export function openMapReview(report:Report,trees:number[][],beforeOpen:()=>void){
 beforeOpen();document.querySelector('#mapReview')?.remove();
 const dialog=document.createElement('dialog');dialog.id='mapReview';
 const path=(rings:number[][][])=>rings.map(r=>'M'+r.map(p=>p.join(',')).join('L')+'Z').join('');
 const accepted=new Set(report.traceAccepted);
 const houses=traces.buildings.map(t=>`<path data-layer="${accepted.has(t.id)?'houses':'skipped'}" d="${path([t.outline,...t.holes])}" fill-rule="evenodd"><title>${t.id}: ${accepted.has(t.id)?'accepted':report.traceSkipped.find(s=>s.id===t.id)?.reason}</title></path>`).join('');
 const source=report.sourceFootprints.map(r=>`<path data-layer="source" d="${path([r])}"/>`).join('');
 const circles=trees.map(p=>`<circle data-layer="trees" cx="${(layout.transform.rhinoXOffset-p[0])/.8}" cy="${(-p[2]-layout.transform.rhinoYOffset)/.8}" r="5"/>`).join('');
 dialog.innerHTML=`<button id="closeMap">Close comparison ×</button><h2>Compare map traces</h2><p>Black fills → housing; hollow circles → trees. Red: accepted footprints. Green: placed trees. Blue: existing model bounds, which take priority. Amber: omitted traces. Heights are interpretive.</p><div class="map-controls">${['houses','trees','source','skipped'].map(k=>`<label><input type="checkbox" data-toggle="${k}" checked> ${k}</label>`).join('')}<label>Overlay <input id="mapOpacity" type="range" min="0" max="1" step=".05" value=".65"></label><label>Zoom <input id="mapZoom" type="range" min="1" max="3" step=".25" value="1"></label></div><p>${report.traceAccepted.length} buildings placed · ${report.traceSkipped.length} omitted · ${trees.length} trees placed. Circa-1954/55 plan is a secondary reference.</p><div class="map-viewport"><svg viewBox="0 0 1448 1660" xmlns="http://www.w3.org/2000/svg"><image href="/assets/reference/map.png" width="1448" height="1660"/><g id="mapOverlays" opacity=".65">${houses}${source}${circles}</g></svg></div>`;
 document.body.append(dialog);
 dialog.querySelector('#closeMap')!.addEventListener('click',()=>dialog.close());
 dialog.querySelectorAll<HTMLInputElement>('[data-toggle]').forEach(input=>input.onchange=()=>dialog.querySelectorAll<SVGElement>(`[data-layer="${input.dataset.toggle}"]`).forEach(e=>e.style.display=input.checked?'':'none'));
 dialog.querySelector<HTMLInputElement>('#mapOpacity')!.oninput=e=>dialog.querySelector('#mapOverlays')!.setAttribute('opacity',(e.target as HTMLInputElement).value);
 dialog.querySelector<HTMLInputElement>('#mapZoom')!.oninput=e=>dialog.querySelector('svg')!.style.width=`${Number((e.target as HTMLInputElement).value)*100}%`;
 dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
}
