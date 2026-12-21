"""Faceted preview tessellation for v11 faces without stored render meshes."""
import rhino3dm as r
from shapely.geometry import LineString
from shapely.ops import polygonize,unary_union
from shapely import constrained_delaunay_triangles

def tessellate(g):
 if isinstance(g,r.Extrusion):g=g.ToBrep(True)
 if not isinstance(g,r.Brep):return
 m=r.Mesh()
 for f in g.Faces:
  face=f.DuplicateFace(False);edges=list(face.Edges)
  if not edges:continue
  if f.IsPlanar():
   normal=f.NormalAt(f.Domain(0).T0,f.Domain(1).T0)
   coords=list((abs(normal.X),abs(normal.Y),abs(normal.Z)));drop=coords.index(max(coords))
   lines=[];lookup={}
   for e in edges:
    count=1 if e.IsLinear() else 16
    xy=[]
    for j in range(count+1):
     p=e.PointAt(e.Domain.T0+(e.Domain.T1-e.Domain.T0)*j/count);v=(p.X,p.Y,p.Z)
     q=tuple(round(v[k],5) for k in range(3) if k!=drop);lookup[q]=v;xy.append(q)
    if len(set(xy))>1:lines.append(LineString(xy))
   polys=list(polygonize(lines))
   if not polys:continue
   for t in constrained_delaunay_triangles(max(polys,key=lambda a:a.area)).geoms:
    ids=[m.Vertices.Add(*lookup[q]) for q in list(t.exterior.coords)[:3]];m.Faces.AddFace(*ids)
  else:
   u,v=f.Domain(0),f.Domain(1);base=len(m.Vertices)
   for j in range(7):
    for i in range(13):
     p=f.PointAt(u.T0+(u.T1-u.T0)*i/12,v.T0+(v.T1-v.T0)*j/6);m.Vertices.Add(p.X,p.Y,p.Z)
   for j in range(6):
    for i in range(12):
     k=base+j*13+i;m.Faces.AddFace(k,k+1,k+14,k+13)
 if len(m.Faces):m.Normals.ComputeNormals();yield m

def mainland(g):
 """Clip a 10 m XY grid to the surveyed trim before sampling the NURBS height."""
 import math
 from shapely.geometry import box
 f=g.Faces[0];u,v=f.Domain(0),f.Domain(1)
 origin=f.PointAt(u.T0,v.T0);pu=f.PointAt(u.T1,v.T0);pv=f.PointAt(u.T0,v.T1)
 ax,ay=pu.X-origin.X,pu.Y-origin.Y;bx,by=pv.X-origin.X,pv.Y-origin.Y
 det=ax*by-ay*bx
 lines=[]
 for e in g.Edges:
  n=1 if e.IsLinear() else 24
  pts=[e.PointAt(e.Domain.T0+(e.Domain.T1-e.Domain.T0)*i/n) for i in range(n+1)]
  lines.append(LineString([(round(p.X,5),round(p.Y,5)) for p in pts]))
 land=max(polygonize(lines),key=lambda p:p.area)
 m=r.Mesh();cache={}
 def vertex(x,y):
  key=(round(x,6),round(y,6))
  if key not in cache:
   du=((x-origin.X)*by-(y-origin.Y)*bx)/det;dv=(ax*(y-origin.Y)-ay*(x-origin.X))/det
   p=f.PointAt(u.T0+du*(u.T1-u.T0),v.T0+dv*(v.T1-v.T0));cache[key]=m.Vertices.Add(x,y,p.Z)
  return cache[key]
 x0,y0,x1,y1=land.bounds
 for x in range(math.floor(x0/10)*10,math.ceil(x1),10):
  for y in range(math.floor(y0/10)*10,math.ceil(y1),10):
   cell=land.intersection(box(x,y,x+10,y+10))
   if cell.area<=1e-7:continue
   for tri in constrained_delaunay_triangles(cell).geoms:
    ids=[vertex(a,b) for a,b in tri.exterior.coords[:3]]
    m.Faces.AddFace(*ids)
 m.Normals.ComputeNormals()
 return m
