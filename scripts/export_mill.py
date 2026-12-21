"""Export the historical assembly and recover its rotation line from the two hubs."""
from collections import defaultdict
from hashlib import sha256
import json
import math
import rhino3dm as r
from export_story import ROOT, OUT, render_meshes, encode_group, to_three

source = ROOT / 'OLD_SHIPMILL_new.3dm'
doc = r.File3dm.Read(str(source))
assert doc.Settings.ModelUnitSystem == r.UnitSystem.Meters
objects = {o.Attributes.Id: o for o in doc.Objects}
layers = {l.Index: l.FullPath for l in doc.Layers}
groups = defaultdict(list)
instances = defaultdict(list)
hubs = []
grooves = []
blob = bytearray()
entries = []


def gather(geometry, transform=None):
    if isinstance(geometry, r.InstanceReference):
        definition = doc.InstanceDefinitions.FindId(geometry.ParentIdefId)
        matrix = geometry.Xform if transform is None else r.Transform.Multiply(transform, geometry.Xform)
        for oid in definition.GetObjectIds():
            yield from gather(objects[oid].Geometry, matrix)
        return
    for mesh in render_meshes(geometry):
        assert mesh is not None
        if transform is not None:
            mesh = mesh.Duplicate()
            mesh.Transform(transform)
        yield mesh


def motion_and_cutaway(layer, name, geometry):
    if layer in (32, 33, 34, 35):
        return 'drive', None
    if layer == 17:
        number = int(name.rsplit(' ', 1)[1])
        return ('spindle' if number <= 13 else 'drive'), None
    if layer == 16:
        if name.endswith('014'):
            return 'runner', None
        if name.endswith('013'):
            return None, 'casing'
    if layer in (7, 8, 9, 10, 12, 52, 54):
        return None, 'floor'
    if layer in (19, 20, 27, 28, 29, 40, 41, 42, 43):
        center = geometry.GetBoundingBox().Center
        if center.Y < 9.6 or center.X > 4.8:
            return None, 'wall'
    return None, None


for obj in objects.values():
    layer = obj.Attributes.LayerIndex
    if obj.Attributes.IsInstanceDefinitionObject or layer in (4, 5):
        continue
    geometry = obj.Geometry
    if layer == 35:
        hubs.append(to_three(geometry.GetBoundingBox().Center))
    if layer == 32:
        axle = to_three(geometry.GetBoundingBox().Center)
    if layer == 17 and obj.Attributes.Name.endswith('003'):
        spindle = to_three(geometry.GetBoundingBox().Center)
    if layer == 16 and isinstance(geometry, r.LineCurve):
        grooves.extend((to_three(geometry.PointAtStart), to_three(geometry.PointAtEnd)))
        continue
    if layer == 33 and obj.Attributes.Name.endswith('001'):
        paddle = to_three(geometry.GetBoundingBox().Center)
        tracked = list(gather(geometry))
        continue
    if layer in (47, 49) and isinstance(geometry, r.InstanceReference):
        matrix = geometry.Xform
        instances[layer, geometry.ParentIdefId].append(matrix.ToFloatArray(True))
    else:
        motion, cutaway = motion_and_cutaway(layer, obj.Attributes.Name, geometry)
        groups[layer, motion, cutaway].extend(gather(geometry))


def add(layer, meshes, *, motion=None, cutaway=None, transforms=None):
    if meshes:
        entries.append(dict(encode_group(meshes, blob), layer=layers[layer], index=layer,
                            motion=motion, cutaway=cutaway, transforms=transforms))


add(33, tracked, motion='drive')
entries[-1]["tracked"] = True
for (layer, motion, cutaway), meshes in groups.items():
    add(layer, meshes, motion=motion, cutaway=cutaway)
for (layer, definition_id), transforms in instances.items():
    definition = doc.InstanceDefinitions.FindId(definition_id)
    meshes = [mesh for oid in definition.GetObjectIds() for mesh in gather(objects[oid].Geometry)]
    add(layer, meshes, transforms=transforms)
left, right = sorted(hubs)
assert all(math.dist(center[1:], axle[1:]) < 1e-6 for center in hubs)
axis = [(b - a) / math.dist(left, right) for a, b in zip(left, right)]
pivot = [(a + b) / 2 for a, b in zip(left, right)]
assert math.dist(spindle[::2], (1.5, pivot[2])) < 1e-6
# Six spokes, a hub, rim, and shaft are part of the crown wheel in addition to its 36 teeth.
parts = [o for o in objects.values() if o.Attributes.LayerIndex == 17]
teeth = sum(14 <= int(o.Attributes.Name[-3:]) <= 39 or int(o.Attributes.Name[-3:]) >= 49 for o in parts)
staves = sum(4 <= int(o.Attributes.Name[-3:]) <= 11 for o in parts)
meta = dict(groups=entries, pivot=pivot, axis=axis, paddle=paddle, waterline=0,
            spindle=spindle, runnerGrooves=grooves, teeth=teeth, staves=staves,
            sourceSha256=sha256(source.read_bytes()).hexdigest(), binaryBytes=len(blob))
(OUT / 'mill.bin').write_bytes(blob)
(OUT / 'mill.json').write_text(json.dumps(meta, separators=(',', ':')))
print(pivot, axis, paddle, len(blob), [e['index'] for e in entries])
