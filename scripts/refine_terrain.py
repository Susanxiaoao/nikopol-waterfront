"""Specialized refinement of the EXISTING trimmed v09 mesh, not a general Brep mesher.
Only valid for the verified XY-parameterized v09 height sheet. Never creates
triangles outside the existing trimmed topology. Shared-edge splitting is conforming.
"""
import math

def refine(brep,mesh,tolerance=.035):
 surface=brep.Surfaces[0]
 xy=[(p.X,p.Y) for p in mesh.Vertices]
 # A mandatory gate: XY really must be the NURBS parameters for this source.
 for x,y in xy:
  p=surface.PointAt(x,y)
  if math.hypot(p.X-x,p.Y-y)>1e-5:raise ValueError('Terrain is not an XY-parametric height sheet; use native Rhino meshing.')
 points=[surface.PointAt(x,y) for x,y in xy]
 triangles=[]
 for a,b,c,d in mesh.Faces:
  triangles.append((a,b,c))
  if c!=d:triangles.append((a,c,d))
 def edge(a,b):return (min(a,b),max(a,b))
 for iteration in range(8):
  marked=set()
  for tri in triangles:
   vertices=[points[i] for i in tri]
   probes=[(sum(p.X for p in vertices)/3,sum(p.Y for p in vertices)/3,sum(p.Z for p in vertices)/3)]
   probes.extend(((points[a].X+points[b].X)/2,(points[a].Y+points[b].Y)/2,(points[a].Z+points[b].Z)/2) for a,b in zip(tri,tri[1:]+tri[:1]))
   if any(abs(surface.PointAt(x,y).Z-z)>tolerance for x,y,z in probes):marked.update(edge(a,b) for a,b in zip(tri,tri[1:]+tri[:1]))
  if not marked:break
  mids={}
  for a,b in sorted(marked):
   x=(points[a].X+points[b].X)/2;y=(points[a].Y+points[b].Y)/2
   mids[(a,b)]=len(points);points.append(surface.PointAt(x,y))
  result=[]
  for tri in triangles:
   a,b,c=tri;flags=[edge(a,b) in marked,edge(b,c) in marked,edge(c,a) in marked];n=sum(flags)
   if n==0:result.append(tri);continue
   if n==3:
    ab=mids[edge(a,b)];bc=mids[edge(b,c)];ca=mids[edge(c,a)];result.extend([(a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca)]);continue
   if n==1:
    while edge(a,b) not in marked:a,b,c=b,c,a
    ab=mids[edge(a,b)];result.extend([(a,ab,c),(ab,b,c)])
   else:
    while edge(c,a) in marked:a,b,c=b,c,a
    ab=mids[edge(a,b)];bc=mids[edge(b,c)];result.extend([(b,bc,ab),(a,ab,c),(ab,bc,c)])
  triangles=result
 else:raise ValueError('Refinement did not converge; do not publish derivative')
 positions=[];normals=[]
 for p in points:
  positions.extend([p.X,p.Z,-p.Y]);n=surface.NormalAt(p.X,p.Y);normals.extend([n.X,n.Z,-n.Y])
 return positions,normals,[i for t in triangles for i in t],iteration
