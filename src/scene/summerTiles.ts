import * as T from 'three';

// Rhino batches run along the entire waterfront or span several islands.
// Use small cells for dense railings and broad cells for the far bank.
const cellMetres = new Map<number, number>([
  [71, 64], [74, 96], [77, 32], [80, 80], [83, 24],
  [129, 80], [166, 24], [169, 100], [170, 250], [171, 100],
  [181, 32], [189, 96], [191, 96], [299, 480], [300, 480],
  [301, 480], [302, 480], [303, 480], [304, 480], [307, 500],
]);

function addTile(source: T.Mesh, tile: T.Mesh) {
  tile.name = source.name + ' · ' + source.children.length;
  tile.layers.mask = source.layers.mask;
  tile.castShadow = source.castShadow;
  tile.receiveShadow = source.receiveShadow;
  tile.customDepthMaterial = source.customDepthMaterial;
  tile.customDistanceMaterial = source.customDistanceMaterial;
  tile.renderOrder = source.renderOrder;
  tile.matrixAutoUpdate = false;
  // Three's default sphere can overestimate long fences and flat islands.
  // Reuse the tighter box for both the view frustum and the shadow camera.
  const bounds = tile instanceof T.InstancedMesh ? tile.boundingBox! : tile.geometry.boundingBox!;
  const worldBox = new T.Box3();
  // The r186 mesh hook is newer than the project's r183 type declarations.
  Object.assign(tile, {intersectsFrustum(f: T.Frustum) {
    return f.intersectsObject(tile) && f.intersectsBox(worldBox.copy(bounds).applyMatrix4(tile.matrixWorld));
  }});
  source.add(tile);
}

function splitTriangles(source: T.Mesh, size: number) {
  const g = source.geometry, index = g.index;
  if (!index || g.groups.length || g.drawRange.count !== Infinity) return;
  const position = g.attributes.position;
  const cells = new Map<number, number[]>();
  if (position.itemSize !== 3 || position instanceof T.InterleavedBufferAttribute) return;
  const p = position.array, ids = index.array;
  for (let i = 0; i < index.count; i += 3) {
    const a = ids[i]*3, b = ids[i+1]*3, c = ids[i+2]*3;
    // Assign once by centroid, but include all three corners in the bounds.
    const x = Math.floor((p[a]+p[b]+p[c])/(3*size));
    const z = Math.floor((p[a+2]+p[b+2]+p[c+2])/(3*size));
    const key = x + 4096*z; // the whole model is under 100 cells wide
    let cell = cells.get(key);
    if (!cell) cells.set(key, cell = []);
    cell.push(i);
  }
  if (cells.size < 2) return;
  const v = new T.Vector3();
  for (const faces of cells.values()) {
    const box = new T.Box3();
    const indices = position.count < 65536 ? new Uint16Array(faces.length*3) : new Uint32Array(faces.length*3);
    let j = 0;
    for (const first of faces) for (let k = first; k < first+3; k++) {
      const id = ids[k];
      indices[j++] = id;
      box.expandByPoint(v.fromArray(p,id*3));
    }
    const part = new T.BufferGeometry();
    for (const [name,attribute] of Object.entries(g.attributes)) part.setAttribute(name,attribute);
    part.setIndex(new T.BufferAttribute(indices, 1));
    part.boundingBox = box;
    part.boundingSphere = box.getBoundingSphere(new T.Sphere());
    addTile(source, new T.Mesh(part,source.material));
  }
}

function splitInstances(source: T.InstancedMesh, size: number) {
  const cells = new Map<number, number[]>(), matrix = new T.Matrix4(), tint = new T.Color();
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix);
    const key = Math.floor(matrix.elements[12]/size) + 4096*Math.floor(matrix.elements[14]/size);
    let cell = cells.get(key);
    if (!cell) cells.set(key, cell = []);
    cell.push(i);
  }
  if (cells.size < 2) return;
  for (const ids of cells.values()) {
    const part = new T.InstancedMesh(source.geometry, source.material, ids.length);
    ids.forEach((id,i) => {
      source.getMatrixAt(id,matrix);
      part.setMatrixAt(i,matrix);
      if (source.instanceColor) {
        source.getColorAt(id,tint);
        part.setColorAt(i,tint);
      }
    });
    part.computeBoundingBox();
    part.boundingSphere = part.boundingBox!.getBoundingSphere(new T.Sphere());
    addTile(source,part);
  }
}

/** Keep source meshes and their original indices available to the walking
 * system. Only the children take part in camera and shadow rendering. */
export function tileSummerGeometry(scene: T.Scene): void {
  for (const source of scene.children) {
    const size = cellMetres.get(source.userData.summerLayer);
    if (!size || !(source instanceof T.Mesh) || source.children.length) continue;
    if (source instanceof T.InstancedMesh) splitInstances(source,size);
    else splitTriangles(source,size);
    if (source.children.length) source.layers.disableAll();
  }
}
