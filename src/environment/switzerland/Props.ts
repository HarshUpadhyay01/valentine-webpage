import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3, smoothstep } from '../../utils/math';
import { seededRandom } from '../../utils/seededRandom';
import { addSurfaceDetail } from '../../utils/surfaceDetail';
import { hillHeight } from './Hill';

/** Pushes vertices along their direction from the centre and paints stone and moss. */
function weather(
  geometry: THREE.BufferGeometry,
  seed: number,
  roughness: number,
  mossAt: (x: number, y: number, z: number) => number,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const pale = new THREE.Color(0xb5aca0);
  const dark = new THREE.Color(0x5d554d);
  const moss = new THREE.Color(0x5f6c30);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const large = fbm3(x * 0.9 + seed, y * 0.7, z * 0.9, 3);
    const fine = fbm3(x * 4 + seed, y * 3, z * 4, 4);
    const push = 1 + (large + fine * 0.5) * roughness;
    position.setXYZ(i, x * push, y, z * push);
    color.copy(dark).lerp(pale, smoothstep(-0.45, 0.2, large * 0.6 + fine));
    const growth = mossAt(x, y, z) + fine * 1.1 + fbm3(x * 14, y * 14, z * 14, 2) * 0.5;
    color.multiplyScalar(1 + fbm3(x * 11, y * 9, z * 11, 3) * 0.55);
    color.lerp(moss, smoothstep(0.35, 0.6, growth)).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const stone = () => addSurfaceDetail(new THREE.MeshLambertMaterial({ vertexColors: true }), [16, 11, 16], 0.05);

export function createBoulders(): THREE.Mesh {
  const random = seededRandom(33);
  // x, z, size: traced from the reference, plus a scatter of small stones.
  const spots: [number, number, number][] = [
    [2.1, 1.2, 0.5], [6.6, 5, 0.5], [-6.6, 9.5, 0.62], [-5.4, 8, 0.35], [-4.4, 9, 0.28],
    [-1.6, 9.5, 0.4], [-2.2, 10, 0.3], [-3.6, 9.8, 0.24], [-1.7, 3.4, 0.35], [-10.5, 5, 0.32], [11, 3.5, 0.4],
  ];
  for (let i = 0; i < 16; i++) {
    const x = (random() * 2 - 1) * 14;
    const z = random() * 14;
    const size = 0.1 + random() * 0.13;
    const path = 4 - Math.max(0, z - 6) * 0.45; // keep clear of the way up the hill
    if (Math.abs(x - path) > 3) spots.push([x, z, size]);
  }
  const geometry = mergeGeometries(
    spots.map(([x, z, size], i) => {
      const rock = mergeVertices(new THREE.IcosahedronGeometry(1, 7).deleteAttribute('uv').deleteAttribute('normal'));
      weather(rock, i * 7.3, 0.75, (_x, y) => (y < -0.1 ? 0.3 : -0.4));
      return rock
        .scale(size * 1.3, size * 0.75, size)
        .rotateY(random() * 6.3)
        .translate(x, hillHeight(x, z) + size * 0.22, z);
    }),
  );
  const boulders = new THREE.Mesh(geometry, stone());
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  return boulders;
}

export function createFence(): THREE.Group {
  const random = seededRandom(4);
  const posts: THREE.BufferGeometry[] = [];
  const wires: THREE.BufferGeometry[] = [];
  let previous: THREE.Vector3 | undefined;
  for (const x of [-2.9, -4.7, -6.9, -8.6, -10.4, -12.2, -14.2, -16.2]) {
    const z = 2 + Math.abs(x) * 0.2;
    const ground = hillHeight(x, z);
    const height = 1.15 + random() * 0.25;
    posts.push(
      new THREE.CylinderGeometry(0.085, 0.105, height + 0.4, 7)
        .rotateZ((random() - 0.5) * 0.14)
        .translate(x, ground + height / 2 - 0.2, z),
    );
    const top = new THREE.Vector3(x, ground + height * 0.82, z);
    if (previous) {
      for (const drop of [0, 0.38]) {
        const a = previous.clone().setY(previous.y - drop);
        const b = top.clone().setY(top.y - drop);
        const sag = a.clone().lerp(b, 0.5).setY((a.y + b.y) / 2 - 0.12);
        wires.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, sag, b), 10, 0.014, 4));
      }
    }
    previous = top;
  }
  const post = new THREE.Mesh(
    mergeGeometries(posts),
    addSurfaceDetail(new THREE.MeshLambertMaterial({ color: 0x7a675b }), [60, 5, 60], 0.02),
  );
  post.castShadow = true;
  const wire = new THREE.Mesh(mergeGeometries(wires), new THREE.MeshLambertMaterial({ color: 0x87807b }));
  return new THREE.Group().add(post, wire);
}

export interface FrameRocks {
  group: THREE.Group;
  /** Keeps a sliver of rock at each edge of the picture at any aspect ratio. */
  fit(halfWidth: number): void;
  /** 0 is the final framing. 1 slides the rocks well clear of a moving camera. */
  part(amount: number): void;
}

/** Distance of the framing rocks from the final camera. */
export const FRAME_DISTANCE = 6;

export function createFrameRocks(): FrameRocks {
  const pillar = (seed: number, moss: (x: number, y: number, z: number) => number) => {
    const geometry = mergeVertices(
      new THREE.CylinderGeometry(1, 1, 12, 110, 250, true).deleteAttribute('uv').deleteAttribute('normal'),
    );
    return new THREE.Mesh(weather(geometry, seed, 0.36, moss), stone());
  };
  const left = pillar(2, () => -0.5);
  const right = pillar(11, (x, y) => -x * 0.65 - 0.3 + (y > 0 ? 0.1 : 0));
  left.rotation.z = 0.05;
  right.rotation.z = 0.04;
  let edge = 0;
  return {
    group: new THREE.Group().add(left, right),
    fit(halfWidth) {
      edge = halfWidth;
    },
    part(amount) {
      left.position.x = -edge * 0.94 - 0.98 - amount * 8;
      right.position.x = edge * 0.93 + 0.98 + amount * 8;
    },
  };
}
