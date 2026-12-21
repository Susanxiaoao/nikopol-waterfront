"""Export C1 geometry from story.3dm without changing either Rhino master."""
from array import array
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import sys

import rhino3dm as rhino


ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'story.3dm'
OUT = ROOT / 'public/assets/models/story'

# Keep the modeled trunk of the fruit tree and replace its crown in Story Mode.
FRUIT_TREE_TRUNK = '6fdb183c-cf33-4a45-a543-02fd85f836df'
FRUIT_TREE_CROWN = {
    '3a60d43e-ab11-497c-a4d3-086302fcadca', 'cc13f7d7-8ad2-4e16-bbbd-accb3201e60d',
    '8002bd1e-8628-4599-ae97-2e297987e3f5', '5c5e41f6-d10e-43a2-91f4-4f0ed7169349',
    '240d6277-e2f8-43ba-9f1c-bd80921fd80d', 'ebeae1a1-1af5-44bf-a084-f67c8db5d6cd',
    '138bb540-f06e-4ccb-adcf-7ddce68fdf02', 'dcd54a7f-73cf-4540-9f93-8a5e20dc1866',
    'f62b505d-ccd1-4bb3-a1bf-f0d2d3763c6e', '4cb47f93-3977-40a3-a950-ec07e9bf23a2',
    'd31771df-aaff-441f-abe2-f52405f4750c', '6a71bd70-4a59-4cd2-962f-3c5a333f7eb1',
}


def xyz(point):
    return [point.X, point.Y, point.Z]


def to_three(point):
    return point.X, point.Z, -point.Y


def named_camera(doc, name):
    view = next(view.Viewport for view in doc.NamedViews if view.Name == name)
    return {
        'position': xyz(view.CameraLocation), 'direction': xyz(view.CameraDirection),
        'up': xyz(view.CameraUp), 'frustum': view.GetFrustum(),
    }


def render_meshes(geometry):
    if isinstance(geometry, rhino.Mesh):
        yield geometry
    elif isinstance(geometry, rhino.Brep):
        for face in geometry.Faces:
            yield face.GetMesh(rhino.MeshType.Render)
    elif isinstance(geometry, rhino.Extrusion):
        yield geometry.GetMesh(rhino.MeshType.Render)


def material(layer, attributes):
    index = layer.Index
    color = attributes.ObjectColor if str(attributes.ColorSource).endswith('ColorFromObject') else layer.Color
    if index == 78:
        return 'water', (97, 135, 147)
    if index in (18, 168):
        return 'glass', (164, 190, 187)
    if index in (77, 84) or (index == 85 and 'promenade' in attributes.Name.lower()):
        return 'ramp', (199, 191, 172)
    if index == 85:
        return 'solid', (157, 145, 125)
    if index in (76, 79):
        return 'ground', tuple(color[:3])
    if index == 67 and attributes.Name == 'Hilltop trees | wood':
        if str(attributes.Id) == FRUIT_TREE_TRUNK:
            return 'bark', (89, 64, 43)
        return 'bark', tuple(color[:3])
    return 'solid', tuple(color[:3])


def cart_parts(mesh, name):
    """Split the authored mesh islands at their original vertex boundaries.
    Each wheel keeps its rim, spokes and iron tyre. Hooves follow the matching leg.
    """
    team, finish = name.split(' | ')
    cart = 'barrel' if team.startswith('Water carrier') else 'pair'
    single = cart == 'barrel'
    n = len(mesh.Vertices)
    expected = {'wood': 2398 if single else 2312, 'iron': 1914 if single else 2010,
                'pale': 364, 'horse': 728, 'roof': 150, 'trim': 10}
    if n != expected[finish]:
        raise ValueError(f'Check cart islands for {name} ({n} vertices)')

    def sections():
        if finish == 'wood':
            for i in range(4):
                yield i * 528, f'wheel{i}', 'oak'
            yield 2112, 'body', 'oak'
            if single:
                yield 2194, 'body', 'staves'
            yield 2296 if single else 2194, 'body', 'mane'
            yield 2312 if single else 2226, 'driver', 'skin'
        elif finish == 'iron':
            for i, start in enumerate([0, 352, 720, 1072]):
                yield start, f'wheel{i}', 'iron'
                if i % 2:
                    yield start + 352, 'body', 'iron'
            for j in range(1 if single else 2):
                for i, offset in enumerate([0, 58, 116, 132, 190, 248]):
                    part = ['leg0','leg1','body','leg2','leg3','body'][i]
                    yield (1608 if single else 1440) + 264*j + offset, (
                        f'leg{4*j + int(part[-1])}' if part != 'body' else part), 'leather'
            yield n-42, 'driver', 'leather'
            if single:
                yield n-32, 'stride0', 'leather'
                yield n-16, 'stride1', 'leather'
        elif finish in ('pale', 'horse'):
            for j in range(n // 364):
                coat = 'grey' if single else ('chestnut' if j == 0 else 'bay')
                for start, part in [(0,'body'), (188,'muzzle'), (204,'body'), (220,0),
                                    (252,1), (284,'body'), (300,2), (332,3)]:
                    if isinstance(part, int):
                        yield j*364 + start, f'leg{4*j+part}', coat
                    else:
                        yield j*364 + start, 'body', 'leather' if part == 'muzzle' else coat
        elif finish == 'roof':
            yield 0, 'driver', 'coat'
            for i, start in enumerate([86,118]):
                yield start, f'stride{i}' if single else 'driver', 'trousers'
                yield start+16, 'driver', 'coat'
        else:
            yield 0, 'body', 'oak'

    cuts = list(sections()) + [(n, '', '')]
    for (start, part, surface), (end, _, _) in zip(cuts, cuts[1:]):
        piece = rhino.Mesh()
        for i in range(start, end):
            piece.Vertices.Add(*xyz(mesh.Vertices[i]))
            piece.Normals.Add(*xyz(mesh.Normals[i]))
        for face in mesh.Faces:
            if start <= face[0] < end:
                assert min(face) >= start and max(face) < end
                piece.Faces.AddFace(*(i-start for i in face))
        yield f'cart/{cart}/{part}/{surface}', piece


def encode_group(meshes, blob):
    positions, normals, indices = array('f'), array('f'), array('I')
    for mesh in meshes:
        if len(mesh.Normals) != len(mesh.Vertices):
            mesh.Normals.ComputeNormals()
        base = len(positions) // 3
        for point in mesh.Vertices:
            positions.extend(to_three(point))
        for normal in mesh.Normals:
            normals.extend(to_three(normal))
        for a, b, c, d in mesh.Faces:
            indices.extend((base + a, base + b, base + c))
            if c != d:
                indices.extend((base + a, base + c, base + d))

    offsets = {}
    for name, values in [('position', positions), ('normal', normals), ('index', indices)]:
        offsets[name + 'Offset'] = len(blob)
        if sys.byteorder != 'little':
            values.byteswap()
        blob.extend(values.tobytes())
    return dict(offsets, vertices=len(positions) // 3, indices=len(indices))


def export():
    doc = rhino.File3dm.Read(str(SOURCE))
    if doc is None or doc.Settings.ModelUnitSystem != rhino.UnitSystem.Meters:
        raise ValueError('Expected a readable story.3dm in metres.')

    layers = {layer.Index: layer for layer in doc.Layers}
    ids = {layer.Id: layer for layer in doc.Layers}
    objects = {obj.Attributes.Id: obj for obj in doc.Objects}
    trunk = next(
        obj.Geometry for oid, obj in objects.items() if str(oid) == FRUIT_TREE_TRUNK
    )
    tip = trunk.GetBoundingBox().Max.Z
    top_ring = [point for point in trunk.Vertices if point.Z >= tip - .045]
    crown_base = [sum(axis) / len(top_ring) for axis in zip(*(xyz(p) for p in top_ring))]
    batches = defaultdict(list)
    skipped = Counter()
    guide = None

    def visible(layer):
        parent = ids.get(layer.ParentLayerId)
        return layer.Visible and (parent is None or visible(parent))

    def add_object(obj, layer, transform=None):
        geometry = obj.Geometry
        if isinstance(geometry, rhino.InstanceReference):
            definition = doc.InstanceDefinitions.FindId(geometry.ParentIdefId)
            if definition is None:
                skipped['unresolved block'] += 1
                return
            local = geometry.Xform if transform is None else rhino.Transform.Multiply(transform, geometry.Xform)
            for object_id in definition.GetObjectIds():
                add_object(objects[object_id], layer, local)
            return
        had_mesh = False
        kind, color = material(layer, obj.Attributes)
        for mesh in render_meshes(geometry):
            if mesh is None or not len(mesh.Vertices):
                skipped['uncached mesh or face'] += 1
                continue
            if transform is not None:
                mesh = mesh.Duplicate()
                mesh.Transform(transform)
            if layer.Index == 70:
                for part, piece in cart_parts(mesh, obj.Attributes.Name):
                    batches[layer.Index, part, color].append(piece)
            else:
                batches[layer.Index, kind, color].append(mesh)
            had_mesh = True
        if not had_mesh and not isinstance(geometry, (rhino.Brep, rhino.Extrusion)):
            skipped[type(geometry).__name__] += 1

    for obj in objects.values():
        attrs = obj.Attributes
        layer = layers[attrs.LayerIndex]
        if str(attrs.Id) in FRUIT_TREE_CROWN:
            skipped['replaced fruit tree crown'] += 1
            continue
        if layer.Index == 98 and attrs.Name == 'Room A to waterfront':
            guide = [xyz(point) for point in obj.Geometry.TryGetPolyline()]
        if attrs.IsInstanceDefinitionObject:
            continue
        # Include the source's historical waterline explicitly for the summer opening.
        if layer.Index != 78 and (
            not attrs.Visible or not visible(layer)
            or not layer.FullPath.startswith(('Historical::', 'Shared::'))
            or '::06 Drawings and imports' in layer.FullPath
        ):
            continue
        add_object(obj, layer)

    digest = sha256()
    with SOURCE.open('rb') as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(chunk)
    source_hash = digest.hexdigest()
    blob = bytearray()
    entries = [
        dict(encode_group(meshes, blob), layer=layers[index].FullPath, layerIndex=index,
             material=kind, color=color)
        for (index, kind, color), meshes in batches.items()
    ]
    manifest = {
        'source': SOURCE.name, 'sourceSha256': source_hash, 'units': 'metres',
        'transform': 'Rhino (x,y,z) to Three (x,z,-y)',
        'binaryBytes': len(blob), 'groups': entries, 'patientGuide': guide,
        'photo2': named_camera(doc, 'photo2'), 'photo3': named_camera(doc, 'photo3'),
        'fruitTreeCrown': crown_base,
        'omissions': dict(skipped),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'story.bin').write_bytes(blob)
    (OUT / 'story.json').write_text(json.dumps(manifest, separators=(',', ':')))
    print(f'{len(entries)} batches, {len(blob):,} bytes, {sum(e["indices"] // 3 for e in entries):,} triangles')
    print(dict(skipped))


if __name__ == '__main__':
    export()
