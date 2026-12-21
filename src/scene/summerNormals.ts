import * as T from 'three';

// Match the curved fallback grid in scripts/summer_mesh.py. The last sample
// on each ring duplicates the first, with a different one-sided normal.
const segments = 12, stride = segments + 1, rows = 7;
const smoothLimit = Math.cos(T.MathUtils.degToRad(38));

function updatePlanks(geometry: T.BufferGeometry) {
  // fitBathhouses raises the approaches and clips boards at the doors. Only
  // correct planar faces, retaining smooth log normals at the new cut edges.
  const {position, normal} = geometry.attributes;
  const index = geometry.index!;
  // The clipper linearly interpolates normals at added vertices.
  geometry.normalizeNormals();
  const source = normal.clone();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const old = new T.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const u = index.getX(i), v = index.getX(i + 1), w = index.getX(i + 2);
    old.fromBufferAttribute(source, u);
    if (old.distanceToSquared(b.fromBufferAttribute(source, v)) > 1e-8 ||
        old.distanceToSquared(c.fromBufferAttribute(source, w)) > 1e-8) continue;
    a.fromBufferAttribute(position, u);
    b.fromBufferAttribute(position, v).sub(a);
    c.fromBufferAttribute(position, w).sub(a);
    a.crossVectors(b, c);
    // Near-zero slivers from the cuts can flip under float rounding.
    if (a.lengthSq() < 1e-12) continue;
    a.normalize();
    normal.setXYZ(u, a.x, a.y, a.z);
    normal.setXYZ(v, a.x, a.y, a.z);
    normal.setXYZ(w, a.x, a.y, a.z);
  }
}

export function prepareSummerNormals(
  geometry: T.BufferGeometry, batch: {index: number; name: string; layer: string}
) {
  if (batch.index === 165 || batch.index === 166) updatePlanks(geometry);

  const {position: p, normal: n} = geometry.attributes;
  const a = new T.Vector3(), b = new T.Vector3();
  // Require a complete closed patch. Welding by proximity alone would blend
  // the ends of the piles into their sides and soften adjacent trim.
  for (let start = 0; start + stride * rows <= p.count; start++) {
    const end = start + stride * rows;
    let i = start;
    for (; i < end; i += stride) {
      const j = i + segments;
      if (p.getX(i) !== p.getX(j) || p.getY(i) !== p.getY(j) || p.getZ(i) !== p.getZ(j)) break;
    }
    if (i !== end) continue;
    for (i = start; i < end; i += stride) {
      const j = i + segments;
      a.fromBufferAttribute(n, i);
      b.fromBufferAttribute(n, j);
      if (a.dot(b) < smoothLimit) continue;
      a.add(b).normalize();
      n.setXYZ(i, a.x, a.y, a.z);
      n.setXYZ(j, a.x, a.y, a.z);
    }
    start += stride - 1;
  }
}
