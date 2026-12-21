import * as T from 'three';
import records from '../data/summer-finishes.json';
import type {Paint,SummerLook} from './summerLook';

export type SummerBatch={index:number;name:string;layer:string;instances?:number[][]};
type Grain='wood'|'boards'|'siding'|'lime'|'rock'|'earth'|'sand'|'grass'|'leaves'|'paving'|'tile'|'sheet'|'glass'|'metal'|'plain';
export type Finish=[Paint,Grain,number,number?];
const byLayer=new Map<number,Finish>();
function use(ids:number[],...finish:Finish){for(const id of ids)byLayer.set(id,finish)}
// v11 parts with an explicit finish. The full path contains parent words like
// "canopy", "mill" and "boat" even on the awning, gears and moving hardware.
use([2,3,5,76],'loam','earth',.98);
use([4,81],'road','paving',.94);
use([74,299,305],'sand','sand',.99);
use([300,306],'grass','grass',.97);
use([73,78,79,82,92,108,171,181,188,203,204,205],'stone','rock',.95);
use([77,169,189],'rock','rock',.95);
use([75,186,187,192,193],'lime','paving',.94);
use([9,10,11,17,49,64,80,119,121,122,126,133,134,135,141,142,143,144,145,148,154,155,191,215],'oak','wood',.85);
use([12,16,41,47,93,120,123,124,157,175,209],'deck','boards',.86);
use([13,14,15,18,21,22,28,29,31,32,36,99,100,113],'ivory','wood',.77);
use([19,20,42,43],'paleSage','siding',.79);
use([23,25,30,96,98,110,131,136],'teal','wood',.71);
use([24,97,112,132],'glass','glass',.2,.35);
use([26,27,101,102,109,146],'zinc','sheet',.63,.18);
use([33],'patina','sheet',.48,.29);
use([35,149,152],'brass','metal',.58,.46);
use([37,87],'canvas','plain',.94);
use([38,40,83,86,111,129],'iron','metal',.62,.46);
use([39,88,103],'red','plain',.86);
use([52,53,55,57,59,61,63,118,127,150,151,190],'pine','wood',.86);
use([54,58,62,156,173,211],'hearth','wood',.83);
use([66,71,170,198,302,303,304,307],'leaf','leaves',.94);
use([301],'bark','wood',.95);
use([67,68,70,94,95,107,168,197,212,214],'plaster','lime',.95);
use([69,179,183],'cloth','plain',.87);
use([85,104],'sage','wood',.81);
use([128,182],'stone','rock',.91);
use([137,138,165,166],'timber','siding',.88);
use([177],'rope','sand',.94);
use([210,174],'dark','wood',.8);
export function finishFor({index,name}:SummerBatch):Finish{
 const known=byLayer.get(index);
 if(known)return known;
 if(/glass|glazing|window lights/i.test(name))return ['glass','glass',.22,.32];
 if(/roof|tile/i.test(name))return ['clay','tile',.83];
 if(/plaster|masonry|plinth/i.test(name))return ['plaster','lime',.93];
 return ['timber','wood',.87];
}
const tags:Record<string,Paint>={
 leaf:'willow',leaf2:'olive',wood:'oak',slab:'stone',plaster:'plaster',trim:'ivory',glass:'glass',
 shingle:'clay',roof:'clay',church:'ivory',metal:'patina',iron:'iron',horse:'horse',pale:'linen',
 'Stone plinth':'stone','Rendered wall':'butter','Recessed end door':'teal','Nikitin Rog':'ivory',
 'Bank masonry':'stone','Cape gardens':'oak','Gabled bluff houses and eaves':'plaster','Bluff skyline':'sage',
 'Freight_shed_roof':'zinc','Freight_pier_shed':'timber','Freight_pier_pile':'oak',
 'Paid baths':'deck','Seasonal bath roof':'canvas','Hemp painter':'rope','Orlov':'sand','Upper bank garden line behind the stone wall':'leaf',
 'Pryamoy':'oak','Steamship_white_superstructure':'ivory','Steamship_upper_deck':'pine','Steamship_deck':'timber',
 'Steamship_funnel':'red','Steamship_NURBS_hull':'dark'
};
const runs:Record<number,{vertices:number;runs:(string|number)[][]}>=records;

// The export puts each set of scale figures in one material. The first
// five Orlov figures sit, and the first five on the ryazh include a ledge.
// Keep the v11 poses and pick out the contrasting clothes in 335723/268876.
function figureFinish(layer:number,j:number):Paint {
 const ledge=layer===183&&j<5*336;
 const seated=layer===179&&j<5*248;
 const offset=ledge?j%336-88:(j-(layer===183?5*88:0))%248;
 if(offset<0)return offset< -80?'oak':'rock';
 const index=ledge?Math.floor(j/336):Math.floor((j-(layer===183?5*88:0))/248);
 const shirt:Paint[]=['linen','paleSage','blue','ivory','linen','red'];
 const coat=shirt[index%shirt.length];
 const lower=index%3===0?'dark':'zinc';
 if(seated&&offset>=144){
  if(offset<166||offset>=210&&offset<228)return 'timber';
  return offset>=188&&offset<210?lower:coat;
 }
 if(!seated&&offset<104){
  if(offset<20||offset>=60&&offset<82)return coat;
  return offset>=38&&offset<60?lower:'timber';
 }
 const limb=(seated?offset:offset-104)%72;
 if(seated)return limb<14?'timber':limb<28?coat:limb<58?'timber':lower;
 return limb<28?lower:limb<44?'tar':limb<58?coat:'timber';
}

// Different finishes can share a Rhino layer. Keep the draw call intact and
// restore the object ranges from summer_finishes.py, checked against the export.
export function colourParts(g:T.BufferGeometry,b:SummerBatch,look:SummerLook,base:Paint){
 const i=b.index,{position:p,normal:n}=g.attributes,record=runs[i];
 const figures=(i===179&&p.count===3472)||(i===183&&p.count===2672);
 if(!figures&&!record&&![77,137,165,166,197,214,302,303,304,307,198,170,178,189].includes(i))return false;
 const rgb=new Uint8Array(p.count*3),colour=new T.Color();
 const attr=new T.Uint8BufferAttribute(rgb,3,true);
 let run=0,tag='',paint:Paint=base;
 const labels=record?.vertices===p.count?record.runs:[];
 // Each fieldstone is an indexed island. A single pigment shift per stone
 // avoids the plastic gradients created by smoothing unrelated facets.
 let end=-1,face=0,variation=1;
 const idx=g.index!;
 for(let j=0;j<p.count;j++){
  if(run<labels.length&&j===labels[run][0]){
   tag=String(labels[run++][1]);
   paint=tags[tag]??(i===70||i===67?'ivory':base);
  }
  let k=figures?figureFinish(i,j):paint;
  const y=p.getY(j),ny=Math.abs(n.getY(j));
  if(i===69&&tag==='roof')k='blue';
  if(i===77&&j>end){
   end=j;
   while(face<idx.count&&idx.getX(face)<=end){
    end=Math.max(end,idx.getX(face),idx.getX(face+1),idx.getX(face+2));face+=3;
   }
   variation=.76+.47*((j*7919%1021)/1021);
   paint=k=j%5===0?'stone':'rock';
  }
  if(i===165||i===166){
   // The bathhouses are anonymous solids. Identify the light roof, cladding
   // and wet substructure relative to their actual floating decks.
   const z=p.getZ(j);
   const deck=i===165?.976:z<-757?1.406:z<-734?.719:.842;
   // The two end houses have lower eaves and lighter siding in 328409.
   const eaves=i===166&&z> -734?2.98:deck+2.43;
   const siding=i===165?'timber':z> -734?'ivory':z> -757?'paleSage':'hearth';
   k=y<deck-.11?'tar':y<deck+.12?'deck':y>eaves&&ny>.72?'zinc':ny>.82?'pine':siding;
  }
  if(i===197||i===214||i===168&&tag==='Nikitin Rog')k=ny>.67?'clay':'plaster';
  if(i===137)k=y<1.43?'oak':'pine';
  if(b.instances&&[198,170,307].includes(i))k=j<10?'bark':'willow';
  if(i===302||i===303||i===304)k=i===302?'willow':i===303?'leaf':'scrub';
  colour.set(look.paint[k]).multiplyScalar(variation);
  attr.setXYZ(j,colour.r,colour.g,colour.b);
 }
 g.setAttribute('color',attr);return true;
}
