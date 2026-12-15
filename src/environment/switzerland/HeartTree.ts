import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3, smoothstep } from '../../utils/math';
import { seededRandom } from '../../utils/seededRandom';
import { addSurfaceDetail } from '../../utils/surfaceDetail';
import { createFoliageMaterial } from './foliageMaterial';
import { fromPixel } from './framing';

/** Canopy lobes traced from the reference: pixel x, pixel y, radius, depth. */
const LOBES: readonly (readonly [number, number, number, number])[] = [
  [286, 54, 1.15, 0], [284, 88, 1.35, 0.3], [312, 72, 1.6, -0.3], [316, 106, 1.6, 0.6],
  [342, 66, 1.45, 0.5], [366, 50, 1.25, -0.2], [398, 38, 1.15, 0.2], [392, 66, 1.6, 0.5],
  [346, 98, 2.1, 0.9], [386, 102, 2.4, 0.6], [420, 92, 2.0, -0.4], [446, 68, 1.2, 0.3],
  [456, 98, 1.75, 0.2], [446, 126, 1.65, 0.6], [414, 138, 1.75, 0.8], [376, 136, 1.7, -0.8],
  [342, 128, 1.1, 0.2], [400, 164, 1.0, 0.3], [366, 88, 2.1, -1.4], [424, 112, 2.0, -1.5],
];

const CROWN_CENTRE = new THREE.Vector3(0, 5.6, -0.5);

interface Lobe {
  centre: THREE.Vector3;
  radius: number;
}

const lobes: Lobe[] = LOBES.map(([x, y, radius, z]) => ({
  centre: new THREE.Vector3(...fromPixel(x, y), z),
  radius,
}));

function createLeaves(count: number): THREE.InstancedMesh {
  const random = seededRandom(77);
  const cover = Math.sqrt(60_000 / count); // fewer leaves must be larger to hide the core
  const geometry = new THREE.BufferGeometry();
  // A pointed leaf, folded slightly along its spine.
  const points = [0, -1, 0, 0.42, 0, 0.14, 0, 1, 0, -0.42, 0, 0.14];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([0.85, 0.85, 0.85, 1, 1, 1, 1.1, 1.1, 1.1, 1, 1, 1], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);

  const leaves = new THREE.InstancedMesh(geometry, createFoliageMaterial('leaf'), count);
  const normals = new Float32Array(count * 3);
  const weights = lobes.map((lobe) => lobe.radius ** 2);
  const total = weights.reduce((a, b) => a + b);
  const direction = new THREE.Vector3();
  const point = new THREE.Vector3();
  const crown = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const shade = new THREE.Color(0xb83644);
  const bright = new THREE.Color(0xff9c9c);

  for (let i = 0; i < count; ) {
    let pick = random() * total;
    const lobe = lobes[weights.findIndex((weight) => (pick -= weight) <= 0)] ?? lobes[0]!;
    // An even direction on the sphere, from the seeded source.
    const up = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - up * up);
    direction.set(Math.cos(angle) * ring, up, Math.sin(angle) * ring);
    const clump = fbm3(direction.x * 3 + lobe.centre.x, direction.y * 3 + lobe.centre.y, direction.z * 3, 3);
    const depth = random() ** 1.4 * 0.42;
    point.copy(lobe.centre).addScaledVector(direction, lobe.radius * (1.02 + clump * 0.62 - depth));
    const buried = lobes.some((o) => o !== lobe && o.centre.distanceTo(point) < o.radius * 0.72);
    if (buried) continue;

    dummy.position.copy(point);
    dummy.rotation.set(random() * 6.3, random() * 6.3, random() * 6.3);
    dummy.scale.setScalar((0.085 + random() * 0.06) * cover);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    // Blend lobe shading with the whole crown so lobes melt together.
    direction.multiplyScalar(0.55).add(crown.copy(point).sub(CROWN_CENTRE).normalize());
    direction.normalize().toArray(normals, i * 3);

    const height = smoothstep(2.8, 10.5, point.y);
    const glow = 0.2 + height * 0.35 + clump * 1.1 - depth + (random() - 0.5) * 0.35 + direction.y * 0.15;
    color.copy(shade).lerp(bright, Math.min(1, Math.max(0, glow)));
    leaves.setColorAt(i, color);
    i++;
  }
  geometry.setAttribute('softNormal', new THREE.InstancedBufferAttribute(normals, 3));
  return leaves;
}

/** Dark volumes behind the leaves. They close gaps and cast the tree's shadow. */
function createCore(): THREE.Mesh {
  const geometry = mergeGeometries(
    lobes.map(({ centre, radius }) =>
      new THREE.IcosahedronGeometry(radius * 0.55, 3).translate(centre.x, centre.y, centre.z),
    ),
  );
  const core = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x9a2c3a }));
  core.castShadow = true;
  return core;
}

/** A tube that tapers from `start` to `end` radius. */
function branch(points: [number, number, number][], start: number, end: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const tubular = 28;
  const radial = 10;
  const geometry = new THREE.TubeGeometry(curve, tubular, 1, radial);
  const position = geometry.getAttribute('position');
  const centre = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    curve.getPointAt(i / tubular, centre);
    const radius = start + (end - start) * (i / tubular) ** 0.7;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      const ridge = 1 + 0.16 * Math.sin((j / radial) * Math.PI * 8 + i * 0.35);
      vertex.fromBufferAttribute(position, k).sub(centre).multiplyScalar(radius * ridge).add(centre);
      position.setXYZ(k, vertex.x, vertex.y, vertex.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createTrunk(): THREE.Mesh {
  const parts = [
    branch([[-0.15, -0.4, 0], [0.02, 0.5, 0.1], [0.3, 1.2, 0], [0.22, 1.9, -0.1], [-0.3, 3.1, 0]], 0.34, 0.2),
    branch([[-0.3, 3.0, 0], [-1.0, 4.0, 0.2], [-2.3, 5.2, 0.2], [-4.2, 7.2, 0]], 0.2, 0.05),
    branch([[-0.1, 2.4, 0], [0.5, 3.4, 0.4], [1.3, 4.5, 0.5], [2.6, 5.8, 0]], 0.2, 0.05),
    branch([[0.2, 1.7, 0], [0.8, 2.6, 0.3], [1.6, 3.6, 0.7], [2.2, 4.4, 0.6]], 0.14, 0.04),
    branch([[-0.2, 2.8, 0], [0, 4, -0.1], [0.3, 6, 0], [0.8, 8.5, 0]], 0.18, 0.04),
    branch([[0.05, 2.2, 0.1], [-0.6, 2.9, 0.5], [-1.3, 3.8, 0.8], [-1.9, 4.7, 0.6]], 0.12, 0.03),
  ];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + 0.3;
    const reach = 0.9 + (i % 3) * 0.3;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    parts.push(
      branch([[0.06, 0.55, 0], [x * 0.35, 0.18, z * 0.35], [x * reach * 0.7, -0.02, z * reach * 0.7], [x * reach, -0.3, z * reach]], 0.2, 0.06),
    );
  }
  const trunk = new THREE.Mesh(mergeGeometries(parts), addSurfaceDetail(new THREE.MeshLambertMaterial({ color: 0x8a6058 }), [30, 6, 30], 0.04));
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  return trunk;
}

function createVines(): THREE.Mesh {
  const random = seededRandom(9);
  const vines: THREE.BufferGeometry[] = [];
  for (const pixelX of [346, 350, 357, 363, 398, 412, 418, 424, 432]) {
    const [x, top] = fromPixel(pixelX, 130);
    const length = top - 0.4 - random() * 2;
    const z = random() * 1.6 - 0.4;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, top, z),
      new THREE.Vector3(x + random() * 0.3, top - length * 0.5, z),
      new THREE.Vector3(x + random() * 0.3 - 0.1, top - length, z),
    );
    vines.push(new THREE.TubeGeometry(curve, 10, 0.013, 4));
  }
  return new THREE.Mesh(mergeGeometries(vines), new THREE.MeshLambertMaterial({ color: 0x8d7f7a }));
}

export function createHeartTree(leafCount: number): THREE.Group {
  return new THREE.Group().add(createCore(), createLeaves(leafCount), createTrunk(), createVines());
}
