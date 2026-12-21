"""Export active v11 geometry in the same metre/Y-up basis as Story."""
import collections,json,re
from summer_mesh import tessellate, mainland
from export_story import ROOT, rhino as r,render_meshes,encode_group,to_three
src=ROOT/'Nikopol_Waterfront_v11_Masterplan.3dm'
doc=r.File3dm.Read(str(src))
out=ROOT/'public/assets/models/summer1912';out.mkdir(exist_ok=True)
b=bytearray();groups=[];layers={l.Index:l for l in doc.Layers}
parts=collections.defaultdict(list);instances=collections.defaultdict(list);pins=[];missing=collections.Counter()
defs={str(d.Id):d for d in doc.InstanceDefinitions}
def xyz(p):return [p.X,p.Z,-p.Y]
def emit(meshes,layer,name,**extra):
 if meshes:groups.append(dict(layer=layers[layer].FullPath,index=layer,name=name,**encode_group(meshes,b),**extra))
for obj in doc.Objects:
 a=obj.Attributes;i=a.LayerIndex;g=obj.Geometry
 if i in (226,227) and isinstance(g,(r.Point,r.TextDot)):
  pins.append([a.Name or getattr(g,'Text',''),xyz(g.Location if isinstance(g,r.Point) else g.Point)])
 if i>215 and not 299<=i<=307 or i in (72,90,115,116,159,160,161,162,163,194) or a.IsInstanceDefinitionObject or not a.Visible:continue
 if isinstance(g,r.InstanceReference):
  instances[(i,str(g.ParentIdefId))].append(g.Xform.ToFloatArray(True));continue
 meshes=[m for m in render_meshes(g) if m and len(m.Vertices)]
 if i in (3,4) and isinstance(g,r.Brep) and len(g.Faces)==1:meshes=[mainland(g)]
 if not meshes:meshes=list(tessellate(g) or [])
 if not meshes:missing[(i,type(g).__name__)]+=1;continue
 parts[i].extend(meshes)
for i,ms in parts.items():emit(ms,i,layers[i].Name)
for (i,key),transforms in instances.items():
 ms=[]
 for oid in defs[key].GetObjectIds():
  o=doc.Objects.FindId(oid);ms.extend([m for m in render_meshes(o.Geometry) if m and len(m.Vertices)] or list(tessellate(o.Geometry) or []))
 emit(ms,i,defs[key].Name,instances=transforms)
views={v.Name:[xyz(v.Viewport.CameraLocation),xyz(v.Viewport.CameraDirection)] for v in doc.NamedViews}
(out/'world.bin').write_bytes(b);(out/'world.json').write_text(json.dumps(dict(groups=groups,views=views,pins=pins),separators=(',',':')))
print('bytes',len(b),'pins',pins,'missing solids',[(k,v) for k,v in missing.items() if k[1] in ('Brep','Extrusion')])
