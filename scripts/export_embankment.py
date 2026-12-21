"""Export the built waterfront separately so the historical asset stays unchanged."""
from collections import defaultdict
import json
from export_story import SOURCE, OUT, rhino, render_meshes, encode_group

doc = rhino.File3dm.Read(str(SOURCE))
groups = defaultdict(list)
for obj in doc.Objects:
    layer = doc.Layers[obj.Attributes.LayerIndex]
    if not layer.FullPath.startswith(('Modern::01 ', 'Modern::02 ', 'Modern::03 ', 'Modern::04 ')):
        continue
    if layer.Index not in (*range(117, 125), 127, 128, 129, 130, 132, 137, 138, 139, 140, 141, 142):
        continue
    for mesh in render_meshes(obj.Geometry):
        if mesh is None:
            raise ValueError(f'Missing render mesh on {layer.FullPath}')
        groups[layer.Index].append(mesh)

blob = bytearray()
batches = [dict(layerIndex=i, layer=doc.Layers[i].FullPath, **encode_group(meshes, blob))
           for i, meshes in sorted(groups.items())]
(OUT / 'embankment.bin').write_bytes(blob)
(OUT / 'embankment.json').write_text(json.dumps(dict(binaryBytes=len(blob), groups=batches), indent=2))
print(len(blob), [(g['layerIndex'], g['vertices']) for g in batches])
