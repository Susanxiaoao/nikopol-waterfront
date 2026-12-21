"""Extract existing Render meshes only. Does not tessellate or modify Rhino masters.
Requires Python 3.10+, rhino3dm==8.17.0, shapely==2.1.2.
"""
from pathlib import Path
import rhino3dm as r
import json, hashlib, struct, collections, math
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union
from refine_terrain import refine
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'Nikopol_Waterfront_v09.3dm'; doc=r.File3dm.Read(str(source))
OUT=ROOT/'public/assets/models'; OUT.mkdir(parents=True,exist_ok=True)
EXCLUDE={0,1,2,16,17,18,35,36,37,38,39,40,41,42}
layers={l.Index:l for l in doc.Layers}; ids={str(l.Id):l for l in doc.Layers}
def visible(l):
 if not l.Visible:return False
 p=ids.get(str(l.ParentLayerId))
 return visible(p) if p else True
def transform(p):return [p.X,p.Z,-p.Y]
blob=bytearray(); manifest=[]; skipped=[]; failures=[]; terrain_report={}
for obj in doc.Objects:
 a=obj.Attributes;g=obj.Geometry;l=layers[a.LayerIndex]
 if a.LayerIndex in EXCLUDE or not visible(l) or not a.Visible:
  skipped.append({'id':str(a.Id),'name':a.Name,'reason':'hidden or reference/legacy exclusion'});continue
 if not isinstance(g,r.Brep):
  skipped.append({'id':str(a.Id),'name':a.Name,'reason':'non-renderable '+type(g).__name__});continue
 positions=[];normals=[];indices=[]
 for face in g.Faces:
  mesh=face.GetMesh(r.MeshType.Render)
  if mesh is None or not len(mesh.Vertices):
   failures.append({'id':str(a.Id),'name':a.Name,'reason':'missing face render mesh'});continue
  base=len(positions)//3
  for p in mesh.Vertices:positions.extend(transform(p))
  for n in mesh.Normals:normals.extend(transform(n))
  for f in mesh.Faces:
   i,j,k,q=f;indices.extend([base+i,base+j,base+k])
   if k!=q:indices.extend([base+i,base+k,base+q])
 if a.Name=='Terrain_v09_single_C2_surface':
  positions,normals,indices,refinement_iterations=refine(g,g.Faces[0].GetMesh(r.MeshType.Render))
 if not positions:continue
 if len(normals)!=len(positions):raise RuntimeError('Normals missing: '+a.Name)
 entry={'id':str(a.Id),'name':a.Name,'layer':l.Name,'layerIndex':a.LayerIndex,'color':list(l.Color)[:3], 'vertices':len(positions)//3,'indices':len(indices)}
 for key,values,fmt in [('position',positions,'f'),('normal',normals,'f'),('index',indices,'I')]:
  entry[key+'Offset']=len(blob);blob.extend(struct.pack('<'+fmt*len(values),*values))
 manifest.append(entry)
 if a.Name=='Terrain_v09_single_C2_surface':
  # All terrain trim edges have straight XY projections, although Z follows the surface.
  lines=[LineString([(e.PointAtStart.X,e.PointAtStart.Y),(e.PointAtEnd.X,e.PointAtEnd.Y)]) for e in g.Edges]
  polys=list(polygonize(lines));land=max(polys,key=lambda p:p.area)
  triangles=[];max_z_error=0;normal_up=0
  for j in range(0,len(indices),3):
   vs=[positions[i*3:i*3+3] for i in indices[j:j+3]]
   tri=Polygon([(v[0],-v[2]) for v in vs]);triangles.append(tri)
   x=sum(v[0] for v in vs)/3;y=sum(-v[2] for v in vs)/3;z=sum(v[1] for v in vs)/3
   max_z_error=max(max_z_error,abs(g.Surfaces[0].PointAt(x,y).Z-z))
  cover=unary_union(triangles)
  boundaries=[list(land.exterior.coords)]+[list(i.coords) for i in land.interiors]
  terrain_report={'method':'Adaptive conforming subdivision of embedded trimmed topology; evaluate verified XY-parameterized source NURBS; 0.035 m sampled tolerance', 'refinementIterations':refinement_iterations,'vertices':entry['vertices'],'triangles':len(indices)//3,'boundaryRings':len(boundaries),'trimAreaM2':land.area,'meshAreaM2':cover.area,'symmetricDifferenceM2':cover.symmetric_difference(land).area,'maxTriangleCentroidSurfaceDeviationM':max_z_error,'boundaryXY':boundaries,'bounds':list(cover.bounds)}
  assert len(boundaries)==2,'Lake trim missing'
  assert cover.symmetric_difference(land).area<0.1,'Trim coverage failed'
assert not failures,failures
assert terrain_report,'Terrain missing'
(OUT/'waterfront.bin').write_bytes(blob)
meta={'format':1,'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'transform':'Rhino (x,y,z) -> Three (x,z,-y); metres; no origin shift','objects':manifest,'terrain':terrain_report,'binaryBytes':len(blob)}
(OUT/'waterfront.json').write_text(json.dumps(meta,separators=(',',':')))
report={'sourceSha256':meta['sourceSha256'],'exportedObjects':len(manifest),'vertices':sum(e['vertices'] for e in manifest),'triangles':sum(e['indices']//3 for e in manifest),'binaryBytes':len(blob),'excludedObjects':len(skipped),'conversionExceptions':failures,'terrain':terrain_report,'materials':'Source layer RGB; original material/texture rendering not reproduced. Neutral roughness.', 'excluded':skipped}
report['sourceMaterials']=[{'name':m.Name,'bitmapTexture':m.GetBitmapTexture().FileName if m.GetBitmapTexture() else None,'availableAtRecordedPath':Path(m.GetBitmapTexture().FileName).is_file() if m.GetBitmapTexture() else None} for m in doc.Materials]
report['objectMaterialReferences']=[{'id':str(o.Attributes.Id),'name':o.Attributes.Name,'layer':o.Attributes.LayerIndex} for o in doc.Objects if o.Attributes.MaterialIndex>=0]
(ROOT/'docs/import-report.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ['excluded','terrain']},indent=2));print({k:v for k,v in terrain_report.items() if k!='boundaryXY'})
