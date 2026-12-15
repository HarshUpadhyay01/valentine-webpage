import * as THREE from 'three';
import { fbm3, lerp, smoothstep } from '../../utils/math';
import { seededRandom } from '../../utils/seededRandom';
import { createFoliageMaterial } from './foliageMaterial';
import { dryness, hillHeight, hillNormal } from './Hill';

const BLADES = 6;

function createTuft(): THREE.BufferGeometry {
  const random = seededRandom(5);
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const angle = (i / BLADES) * Math.PI * 2 + random();
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const spread = 0.1 + random() * 0.3;
    const height = 0.6 + random() * 0.5;
    const width = 0.075;
    const [bx, bz] = [c * spread, s * spread];
    positions.push(bx - s * width, -0.1, bz + c * width, bx + s * width, -0.1, bz - c * width);
    positions.push(bx + c * 0.3, height, bz + s * 0.3);
    colors.push(0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 1.35, 1.3, 1.05);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((_, i) => +(i % 3 === 1)), 3));
  return geometry;
}

export interface Clearing {
  x: number;
  z: number;
  radius: number;
}

/** Grass is kept short inside `clearing` so it never hides the mascots' feet. */
export function createGrass(count: number, clearing: Clearing): THREE.InstancedMesh {
  const random = seededRandom(21);
  const geometry = createTuft();
  const normals = new Float32Array(count * 3);
  const grass = new THREE.InstancedMesh(geometry, createFoliageMaterial('grass'), count);
  const dummy = new THREE.Object3D();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();
  const lush = new THREE.Color(0x6c7636);
  const deep = new THREE.Color(0x364522);
  const dry = new THREE.Color(0x8a7443);

  for (let i = 0; i < count; i++) {
    // Denser towards the camera, where single blades are visible.
    const distance = 1.6 + 38 * random() ** 1.5;
    const x = (random() * 2 - 1) * (3 + distance * 0.68);
    const z = 34 - distance;
    const clump = fbm3(x * 0.9, 2, z * 0.9, 3);
    const scale = (0.13 + distance * 0.0038) * (0.75 + random() * 0.5 + clump * 0.7);
    const open = smoothstep(clearing.radius * 0.6, clearing.radius * 1.3, Math.hypot(x - clearing.x, z - clearing.z));
    dummy.position.set(x, hillHeight(x, z), z);
    dummy.rotation.set((random() - 0.5) * 0.3, random() * Math.PI * 2, (random() - 0.5) * 0.3);
    dummy.scale.set(scale, scale * lerp(0.3, 1.1, open), scale);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);

    hillNormal(x, z, normal);
    normal.x += (random() - 0.5) * 0.5;
    normal.z += (random() - 0.5) * 0.5;
    normal.normalize().toArray(normals, i * 3);

    color.copy(deep).lerp(lush, Math.min(1, Math.max(0, 0.55 + clump + (random() - 0.5) * 0.5)));
    color.lerp(dry, dryness(x, z) * lerp(0.3, 0.8, random()));
    grass.setColorAt(i, color);
  }
  geometry.setAttribute('softNormal', new THREE.InstancedBufferAttribute(normals, 3));
  grass.receiveShadow = true;
  return grass;
}
