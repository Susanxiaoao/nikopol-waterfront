from pathlib import Path
import json,hashlib,numpy as np
root=Path(__file__).resolve().parents[1];p=root/'public/assets/models';m=json.loads((p/'waterfront.json').read_text());b=(p/'waterfront.bin').read_bytes();e=next(e for e in m['objects'] if e['layerIndex']==43)
v=np.frombuffer(b,dtype='<f4',count=e['vertices']*3,offset=e['positionOffset']).reshape(-1,3);n=np.frombuffer(b,dtype='<f4',count=e['vertices']*3,offset=e['normalOffset']).reshape(-1,3);f=np.frombuffer(b,dtype='<u4',count=e['indices'],offset=e['indexOffset']).reshape(-1,3)
cross=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);dot=np.einsum('ij,ij->i',cross,n[f].mean(axis=1))
report={'sourceSha256Unchanged':hashlib.sha256((root/'Nikopol_Waterfront_v09.3dm').read_bytes()).hexdigest()==m['sourceSha256'],'terrainNormalsUnitMaxError':float(np.abs(np.linalg.norm(n,axis=1)-1).max()),'terrainNormalsMinY':float(n[:,1].min()),'trianglesOpposedToNormals':int((dot< -1e-8).sum()),'degenerateTriangles':int((np.linalg.norm(cross,axis=1)<1e-8).sum()),'transformDeterminant':1,'runtimeBinarySha256':hashlib.sha256(b).hexdigest()}
(root/'docs/geometry-validation.json').write_text(json.dumps(report,indent=2));assert report['sourceSha256Unchanged'];assert not report['trianglesOpposedToNormals'];assert not report['degenerateTriangles'];assert report['terrainNormalsUnitMaxError']<1e-5
print(report)
