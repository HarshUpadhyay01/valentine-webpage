import * as THREE from 'three';
import { fbm3, smoothstep } from '../../utils/math';

export function hillHeight(x: number, z: number): number {
  const reach = z > 0 ? 330 : 160;
  const dome = 6.5 * Math.exp(-((x * x) / 200 + (z * z) / reach)) - 1.2;
  const brow = 1.5 * Math.exp(-(((z - 27) / 6) ** 2) - ((x + 2) / 24) ** 2);
  const fromTree = smoothstep(0.5, 5, Math.hypot(x, z));
  const fromCamera = smoothstep(2, 8, Math.hypot(x, z - 34));
  const lumps = fbm3(x * 0.2 + 3, 0, z * 0.2, 4) * 0.75 * fromTree * fromCamera;
  return dome + brow + lumps;
}

export function hillNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  const e = 0.15;
  return target
    .set(hillHeight(x - e, z) - hillHeight(x + e, z), 2 * e, hillHeight(x, z - e) - hillHeight(x, z + e))
    .normalize();
}

/** 0 for lush grass, 1 for the drier, browner patches. */
export const dryness = (x: number, z: number): number =>
  smoothstep(-0.05, 0.4, fbm3(x * 0.24, 7, z * 0.34, 3));

/** Flat valley floor that carries the hill off into the haze. */
function createValley(): THREE.Mesh {
  const valley = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x46562c }),
  );
  valley.position.y = -1.9;
  return valley;
}

export function createHill(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(110, 90, 260, 220).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const lush = new THREE.Color(0x33421c);
  const dry = new THREE.Color(0x4d3d25);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, hillHeight(x, z));
    color.copy(lush).lerp(dry, dryness(x, z) * 0.8).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const hill = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  hill.receiveShadow = true;
  hill.add(createValley());
  return hill;
}
