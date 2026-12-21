import * as T from 'three';

// The sun shadow map is baked once. Keep small soft contact shadows with
// moving objects without re-rendering the entire town into it every frame.
let shadowMaterial: T.MeshBasicMaterial;
export function contact(parent:T.Object3D, x:number, z:number, width:number, depth:number, y=.015) {
  if (!shadowMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'rgba(0,0,0,0.42)');
    gradient.addColorStop(.54,'rgba(0,0,0,0.2)');
    gradient.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,64,64);
    shadowMaterial = new T.MeshBasicMaterial({
      map:new T.CanvasTexture(canvas), transparent:true, depthWrite:false, toneMapped:false,
    });
  }
  const mesh = new T.Mesh(new T.PlaneGeometry(width,depth),shadowMaterial);
  mesh.position.set(x,y,z);
  mesh.rotation.x = -Math.PI/2;
  mesh.renderOrder=2;
  parent.add(mesh);
  return mesh;
}
