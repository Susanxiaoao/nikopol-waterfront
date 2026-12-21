import * as T from 'three';

// v11 oblique ryazh, in game metres. Continue the last bay towards shore.
const end = new T.Vector3(-670.92892, 0, -558.79688);
const bay = new T.Vector3(-4, 0, -7.36);
const axis = bay.clone().normalize();

// The sloping bank meets the two crown edges at 41 and 52.5 m along
// the run. Cut the end just inside that line so the buried core doesn't
// leave a rectangular contact shadow on the beach.
const bankJoin = (across:number) => Math.min(54,48+3.25*across);
const lateral = (v:T.Vector3) => v.z*axis.x - v.x*axis.z;

export function extendRyazh(g:T.BufferGeometry) {
  const {position, normal} = g.attributes;
  const corners:T.Vector3[] = [];
  for (let i=0; i<position.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(position,i);
    // Only move the four corners of the open end, keeping the original bends.
    const local = p.clone().sub(end);
    if (Math.abs(local.dot(axis)) < .001) p.addScaledVector(axis,bankJoin(lateral(local)));
    // The original sloping faces stop 10 cm above the water. Continue their
    // planes below the surface without moving the stones or the walking line.
    if (p.y < .01) {
      const n = new T.Vector3().fromBufferAttribute(normal,i);
      const dy = -.25 - p.y;
      const shift = -dy*n.y/(n.x*n.x+n.z*n.z);
      p.set(p.x+n.x*shift, -.25, p.z+n.z*shift);
    }
    // Adjacent faces were exported separately. Join coincident corners at
    // each bend so the walking surface has no narrow transverse cracks.
    const match = corners.find(q=>q.distanceToSquared(p)<.3*.3);
    if (match) p.copy(match);
    else corners.push(p);
    position.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeVertexNormals();
}

export function extendRyazhMasonry(g:T.BufferGeometry) {
  // The masonry batch also contains the other pier. Copy whole stones from
  // the last straight stretch, in two runs, before materials and tiling.
  const {position,normal} = g.attributes;
  const vertices = Array.from(position.array), normals = Array.from(normal.array);
  const indices = Array.from(g.index!.array);
  const stoneSize = 14, stoneIndices = 24*3; // v11 indexed stone shells
  const period = 28;
  const centre = new T.Vector3(), point = new T.Vector3();
  for (let first=0; first<position.count; first+=stoneSize) {
    centre.set(0,0,0);
    for(let i=first;i<first+stoneSize;i++) centre.add(point.fromBufferAttribute(position,i));
    centre.divideScalar(stoneSize).sub(end);
    const along = centre.dot(axis) + bay.length();
    const across = lateral(centre);
    if (along > 0 || along <= -period || Math.abs(across)>3.55) continue;
    for (const distance of [period,2*period]) {
      if (along+distance > bankJoin(across)+2) continue;
      const offset = vertices.length/3-first;
      for(let i=first;i<first+stoneSize;i++){
        point.fromBufferAttribute(position,i).addScaledVector(axis,distance+bay.length());
        vertices.push(point.x,point.y,point.z);
        normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      }
      const start = first/stoneSize*stoneIndices;
      for(let i=start; i<start+stoneIndices; i++) indices.push(g.index!.getX(i)+offset);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setIndex(indices);
}
