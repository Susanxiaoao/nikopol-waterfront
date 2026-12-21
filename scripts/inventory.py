import rhino3dm as r, json, hashlib, collections
from pathlib import Path
root=Path(__file__).resolve().parents[1]
reports=[]
for path in [root/'Nikopol_Waterfront_v09.3dm',root/'source-models/package/Nikopol_Waterfront_v09.3dm']:
 d=r.File3dm.Read(str(path)); objects=[]
 for o in d.Objects:
  g=o.Geometry;a=o.Attributes;b=g.GetBoundingBox(); meshes=[]
  if isinstance(g,r.Brep): meshes=[f.GetMesh(r.MeshType.Render) for f in g.Faces]
  objects.append(dict(id=str(a.Id),name=a.Name,layer=a.LayerIndex,type=type(g).__name__,visible=a.Visible,renderFaces=sum(m is not None and len(m.Vertices)>0 for m in meshes),faces=len(meshes),bounds=[[b.Min.X,b.Min.Y,b.Min.Z],[b.Max.X,b.Max.Y,b.Max.Z]]))
 report=dict(file=str(path.relative_to(root)),bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),units=str(d.Settings.ModelUnitSystem),layers=[dict(index=l.Index,id=str(l.Id),parent=str(l.ParentLayerId),name=l.Name,visible=l.Visible) for l in d.Layers],objects=objects)
 reports.append(report)
(root/'docs/inventory.json').write_text(json.dumps(reports,indent=2))
a,b=reports
print([(x['file'],x['sha256'],len(x['objects']),sum(o['renderFaces'] for o in x['objects'])) for x in reports])
print('terrain', [o for o in a['objects'] if o['name']=='Terrain_v09_single_C2_surface'])
print('source-only ids',len(set(o['id'] for o in a['objects'])-set(o['id'] for o in b['objects'])))
print('changed geometries',sum(x.Geometry.Encode()!=y.Geometry.Encode() for x,y in zip(r.File3dm.Read(str(root/a['file'])).Objects,r.File3dm.Read(str(root/b['file'])).Objects)))
print('key objects',[(o['name'],o['layer'],o['renderFaces']) for o in a['objects'] if o['layer'] in [4,12] or 'ramp' in o['name'].lower()][:35])
