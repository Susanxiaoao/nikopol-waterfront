import * as THREE from 'three';

/** A navigation sign, deliberately distinct from historical source geometry. */
export function createCheckpointMarker(position: THREE.Vector3, label = 'PHOTO 01') {
  const marker = new THREE.Group();
  marker.name = label+' · navigation marker';
  marker.position.copy(position);
  marker.visible = false;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(.65, .85, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color: '#d4b873', side: THREE.DoubleSide}),
  );
  ring.position.y = .06;
  marker.add(ring);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5f3e9';
  ctx.beginPath();ctx.roundRect(12, 12, 488, 216, 28);ctx.fill();
  ctx.strokeStyle = '#d4b873';ctx.lineWidth = 8;ctx.stroke();
  ctx.fillStyle = '#244d40';ctx.fillRect(48, 72, 90, 65);ctx.fillRect(68, 58, 42, 18);
  ctx.strokeStyle = '#f5f3e9';ctx.lineWidth = 7;ctx.beginPath();ctx.arc(94, 105, 21, 0, Math.PI * 2);ctx.stroke();
  ctx.fillStyle = '#244d40';ctx.font = 'bold 44px Arial';ctx.fillText(label, 170, 105);
  ctx.font = '27px Arial';ctx.fillText('Walk closer to view', 170, 152);
  const texture = new THREE.CanvasTexture(canvas);texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({map: texture, toneMapped: false, depthWrite: false}));
  sign.position.y = 2.3;sign.scale.set(1.6, .8, 1);marker.add(sign);
  return marker;
}
