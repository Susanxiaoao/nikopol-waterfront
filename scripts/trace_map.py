"""Trace filled map symbols. Deterministic, reviewed contours; never edit the Rhino source.
Run with pinned requirements-tracing.txt after placing the original screenshot at public/assets/reference/map.png.
"""
from pathlib import Path
import cv2,numpy as np,json,hashlib,rhino3dm as r
ROOT=Path(__file__).resolve().parents[1]
path=ROOT/'public/assets/reference/map.png';image=cv2.imread(str(path));gray=cv2.cvtColor(image,cv2.COLOR_BGR2GRAY)
master=r.File3dm.Read(str(ROOT/'Nikopol_Waterfront_v09.3dm'))
curve=next(o.Geometry for o in master.Objects if o.Attributes.Name=='MAP_mainland_water_edge')
coast=np.array([[(602.8976731093763-p.X)/.8,(p.Y+141.0541199996643)/.8] for p in curve.TryGetPolyline()],np.int32)
roi=np.zeros(gray.shape,np.uint8);cv2.fillPoly(roi,[np.vstack([coast,[0,0]])],255);roi[:10]=0;roi[10:70,420:755]=0
mask=((gray<145)&(roi>0)).astype(np.uint8)*255
opened=cv2.morphologyEx(mask,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
contours,_=cv2.findContours(opened,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
contours=sorted([c for c in contours if cv2.contourArea(c)>45],key=lambda c:(cv2.boundingRect(c)[1]//150,cv2.boundingRect(c)[0]))
# Reviewed against original map and labelled contact sheets. Avoid tree-ring fragments,
# boundary hatching, plot dividers, annotations and cropped shoreline marks.
rejected={i:'Tree ring / boundary / annotation, not a clear filled house' for i in [
 27,28,29,30,31,32,33,35,36,37,38,39,40,41,67,68,70,71,72,73,74,75,77,79,84,85,89,91,92,93,94,95,
 135,136,142,147,148,183,185,186,234,235,236,270,272,273,274,275,308,310,
 366,367,368,369,370,371,372,373,374,375,379,380,381,382]}
rows=[];excluded=[]
for i,c in enumerate(contours):
 if i in rejected:excluded.append(dict(id=f'fill-{i:03}',reason=rejected[i],outline=cv2.approxPolyDP(c,1.2,True).reshape(-1,2).tolist()));continue
 # Keep interior courtyards rather than filling the external contour's bounding rectangle.
 component=np.zeros(gray.shape,np.uint8);cv2.drawContours(component,[c],-1,255,-1);component=cv2.bitwise_and(component,opened)
 nested,hierarchy=cv2.findContours(component,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_SIMPLE)
 holes=[]
 if hierarchy is not None:
  for j,n in enumerate(nested):
   if hierarchy[0,j,3]>=0 and cv2.contourArea(n)>15:holes.append(cv2.approxPolyDP(n,1.2,True).reshape(-1,2).tolist())
 outline=cv2.approxPolyDP(c,1.2,True).reshape(-1,2).tolist()
 rows.append(dict(id=f'fill-{i:03}',outline=outline,holes=holes,evidence='Dark filled map region; contour reviewed on source PNG'))
# Explicit correction: lettering touching the large triangular courtyard building is not a wing.
for row in rows:
 if row['id']=='fill-260':
  row['outline']=[[507,857],[674,839],[677,852],[593,867],[591,902],[578,914],[510,889]]
  row['holes']=[[[528,875],[575,868],[576,896]]]
# Refine the formerly estimated circle centres against image rings. Search only near manually
# identified tree symbols, plus clear orchard/courtyard rows; no random tree placement.
layout=json.loads((ROOT/'src/data/map-layout.json').read_text())
manual=layout.get('treeReferencePixels',layout['treePixels'])
circles=cv2.HoughCircles(gray,cv2.HOUGH_GRADIENT,1,6,param1=35,param2=7,minRadius=4,maxRadius=10)[0]
ring_candidates=[]
for x,y,radius in circles:
 x,y,radius=float(x),float(y),float(radius)
 if not (0<=int(y)<roi.shape[0] and 0<=int(x)<roi.shape[1]) or not roi[int(y),int(x)]:continue
 xx,yy=np.meshgrid(np.arange(max(0,int(x-radius-3)),min(gray.shape[1],int(x+radius+4))),np.arange(max(0,int(y-radius-3)),min(gray.shape[0],int(y+radius+4))))
 d=np.hypot(xx-x,yy-y);v=gray[yy,xx];inner=v[d<radius*.25];ring=v[(d>radius*.45)&(d<radius*.8)]
 if len(inner)<3 or len(ring)<5 or inner.mean()<150 or inner.mean()-ring.mean()<10 or (inner<130).mean()>.2:continue
 ring_candidates.append([round(x,1),round(y,1),round(radius*.65,1)])
trees=[]
for p in manual:
 choices=[c for c in ring_candidates if np.linalg.norm(np.array(c[:2])-p)<9]
 if choices:
  c=min(choices,key=lambda c:np.linalg.norm(np.array(c[:2])-p))
  if all(np.linalg.norm(np.array(c[:2])-t[:2])>7 for t in trees):trees.append(c)
# Clear ring-only interiors. These masks deliberately exclude building bands, labels and fences.
zones=[(405,86,531,194),(461,431,584,478),(484,402,580,426),(342,746,440,823),(513,733,564,793),(652,728,688,825)]
for c in ring_candidates:
 if any(a<c[0]<b and d<c[1]<e for a,d,b,e in zones) and all(np.linalg.norm(np.array(c[:2])-t[:2])>9 for t in trees):trees.append(c)
# The northern square is particularly blurred: use individually reviewed ring centres
# rather than nearby duplicate Hough peaks at the garden fence.
trees=[c for c in trees if not (390<c[0]<558 and 78<c[1]<216)]
trees += [[x,y,5] for x,y in [(402,110),(422,105),(440,101),(459,97),(476,95),(495,91),(514,88),(400,129),(406,148),(411,166),(413,186),(416,203),(434,201),(453,197),(473,194),(491,191),(510,189),(530,188),(548,193)]]
# Ensure no circle lies inside an accepted filled footprint, including concave shapes.
def inside(p,row):return cv2.pointPolygonTest(np.array(row['outline'],np.float32),tuple(p[:2]),False)>=0 and not any(cv2.pointPolygonTest(np.array(h,np.float32),tuple(p[:2]),False)>=0 for h in row['holes'])
trees=[c for c in trees if not any(inside(c,row) for row in rows)]
result=dict(source='map.png',sourceSha256=hashlib.sha256(path.read_bytes()).hexdigest(),imageSize=[image.shape[1],image.shape[0]],method='Reviewed filled-region contours; grayscale <145; 5px opening; >45px²; 1.2px polygon tolerance; interior holes retained',buildings=rows,excluded=excluded,trees=trees)
(ROOT/'src/data/map-traces.json').write_text(json.dumps(result,indent=2)+'\n')
layout['treeReferencePixels']=manual;layout['treePixels']=[p[:2] for p in trees];layout.pop('housePixelBoxes',None)
layout['notes']='Building outlines and circle centres are traced from original PNG in map-traces.json. Existing model takes precedence. Source map registration remains provisional.'
(ROOT/'src/data/map-layout.json').write_text(json.dumps(layout,indent=2)+'\n')
# Self-contained vector review is useful even without the running game.
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {image.shape[1]} {image.shape[0]}">','<image href="/assets/reference/map.png" width="1448" height="1660"/>']
for row in rows:
 d=' '.join('M '+' L '.join(f'{x},{y}' for x,y in ring)+' Z' for ring in [row['outline']]+row['holes'])
 svg.append(f'<path d="{d}" fill="#dc593b" fill-opacity=".28" fill-rule="evenodd" stroke="#c73418" stroke-width="1"><title>{row["id"]}</title></path>')
for x,y,rad in trees:svg.append(f'<circle cx="{x}" cy="{y}" r="{rad}" fill="none" stroke="#008144" stroke-width="2"/>')
svg.append('</svg>');(ROOT/'public/assets/reference/map-trace.svg').write_text('\n'.join(svg))
print(json.dumps(dict(buildings=len(rows),excluded=len(excluded),trees=len(trees),courtyards=sum(bool(r['holes']) for r in rows))))
