"""Recover v11 material boundaries lost when combining objects by Rhino layer.
Run with the same rhino3dm and Shapely environment as export_summer.py.
The master and the geometry export stay untouched.
"""
import json
from collections import defaultdict
from export_story import ROOT, rhino, render_meshes
from summer_mesh import tessellate

manifest = json.loads((ROOT/'public/assets/models/summer1912/world.json').read_text())
doc = rhino.File3dm.Read(str(ROOT/'Nikopol_Waterfront_v11_Masterplan.3dm'))
sizes = {b['index']: b['vertices'] for b in manifest['groups'] if 'instances' not in b}
counts = defaultdict(int)
runs = defaultdict(list)
for obj in doc.Objects:
    a, g = obj.Attributes, obj.Geometry
    i, name = a.LayerIndex, a.Name or ''
    if i not in (66,67,68,69,70,71,168,173,175,177,178,182,209,210) or not a.Visible or a.IsInstanceDefinitionObject:
        continue
    meshes = [m for m in render_meshes(g) if m and len(m.Vertices)] or list(tessellate(g) or [])
    size = sum(len(m.Vertices) for m in meshes)
    if not size:
        continue
    # Preserve the authored finish labels, e.g. "church | glass | lancet".
    label = name.split(' | ')[-1]
    if i == 68: label = name.split(' | ')[2]
    if i == 70: label = 'roof' if any(k in name.lower() for k in ('tile','hip','ridge')) else name
    if i == 71: label = 'wood' if 'Trunks' in name else 'leaf'
    if i in (168,173,175,177,178,182): label = name.split(' | ')[0]
    if i==209 and name.startswith('Freight_pier_pile_'): label = 'Freight_pier_pile'
    if not runs[i] or label != runs[i][-1][1]:
        runs[i].append([counts[i],label])
    counts[i] += size

for i in counts:
    if counts[i] != sizes[i]:
        raise ValueError(f'Layer {i} has {counts[i]} vertices, expected {sizes[i]}')
output = {i:dict(vertices=counts[i],runs=runs[i]) for i in sorted(runs)}
(ROOT/'src/data/summer-finishes.json').write_text(json.dumps(output,indent=2,ensure_ascii=False)+'\n')
