import * as T from 'three';

/** Close only the exposed seams at the Khersonska turn. The source terrace
 * and its collision surface stay intact. All coordinates are from v11. */
export function addSummerVerge(scene: T.Scene) {
  const layer = (id: number) => scene.children.find(o => o.userData.summerLayer === id) as T.Mesh | undefined;
  const terrace = layer(76), wall = layer(82), curb = layer(75);
  if (!terrace || !wall || !curb) return;
  const p = terrace.geometry.attributes.position;
  const w = wall.geometry.attributes.position;
  const c = curb.geometry.attributes.position;
  const point = (a: typeof p, i: number) => new T.Vector3().fromBufferAttribute(a,i);
  // The curved cut in the upper terrace ends at the same points as the
  // single straight edge on the retaining wall. Guard against a new export.
  if (p.count !== 13038 || w.count !== 182 || c.count !== 91 ||
      point(p,6179).distanceTo(point(w,79)) > .001 ||
      point(p,6199).distanceTo(point(w,78)) > .001 ||
      point(p,245).distanceTo(point(c,84)) > .001 ||
      point(p,325).distanceTo(point(c,90)) > .001) return;

  const points: T.Vector3[] = [], indices: number[] = [];
  const centre = new T.Vector3();
  for (let i = 6179; i <= 6199; i++) {
    const v = point(p,i);
    points.push(v);
    centre.add(v);
  }
  const count = points.length;
  points.push(centre.divideScalar(count));
  for (let i = 0; i < count; i++) indices.push(i,(i+1)%count,count);

  // Across the street the curb has six straight edges where the terrace
  // has eighty. Match both borders without flattening the descending path.
  const verge = points.length;
  for (let i = 245; i <= 325; i++) points.push(point(p,i));
  const sidewalk = points.length;
  for (let i = 84; i <= 90; i++) points.push(point(c,i));
  const edge = (i: number) => verge + Math.round(i*80/6);
  for (let i = 0; i < 6; i++) {
    const a = sidewalk+i, b = a+1, mid = Math.floor((edge(i)+edge(i+1))/2);
    indices.push(a,b,mid);
    for (let j = edge(i); j < edge(i+1); j++) {
      const anchor = j < mid ? a : b;
      const u = points[j+1].clone().sub(points[anchor]);
      const v = points[j].clone().sub(points[anchor]);
      if (u.cross(v).y > 0) indices.push(anchor,j+1,j);
    }
  }
  const geometry = new T.BufferGeometry().setFromPoints(points);
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const infill = new T.Mesh(geometry,terrace.material);
  infill.name = 'Khersonska · terrace seams';
  infill.receiveShadow = true;
  scene.add(infill);
}
