import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../utils/seededRandom';
import { createFlowerHead, paint, type SpeciesName } from './FlowerSpecies';

/** From the middle of the dome outwards. Size is the radius of each head. */
const ARRANGEMENT: readonly [SpeciesName, number][] = [
  ['peony', 0.125], ['blushRose', 0.108], ['creamRose', 0.104], ['anemone', 0.088], ['blushRose', 0.104],
  ['daisy', 0.074], ['creamRose', 0.1], ['peony', 0.108], ['buttercup', 0.07], ['daisy', 0.072],
  ['blushRose', 0.096], ['anemone', 0.084], ['creamRose', 0.094], ['daisy', 0.07], ['buttercup', 0.068],
  ['anemone', 0.08], ['blushRose', 0.092], ['daisy', 0.07], ['buttercup', 0.066],
];

export interface Bouquet {
  group: THREE.Group;
  update(elapsed: number): void;
}

/** A surface swept by `at(u, v)`, with u and v from 0 to 1. */
function sheet(
  columns: number, rows: number, at: (u: number, v: number) => [number, number, number],
): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...at(position.getX(i) + 0.5, position.getY(i) + 0.5));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** One layer of florist's paper: gathered at the hand, pleated and pointed at the rim. */
function createPaper(rim: number, flare: number, turn: number): THREE.BufferGeometry {
  return sheet(160, 16, (u, v) => {
    const angle = u * Math.PI * 2 + turn;
    const peaks = Math.abs(Math.sin(angle * 2.5 + turn));
    const height = -0.2 + (rim + peaks * 0.075 + 0.2) * v;
    const open = THREE.MathUtils.smoothstep(v, 0.28, 1);
    const waist = 0.036 + 0.05 * Math.abs(v - 0.3) * (v < 0.3 ? 1.8 : 0);
    const pleat = 1 + Math.sin(angle * 14) * (0.07 - 0.04 * v) + Math.sin(angle * 5 + 1) * 0.05 * v;
    const radius = (waist + open * flare) * pleat;
    return [Math.cos(angle) * radius, height, Math.sin(angle) * radius * 0.95];
  });
}

/** A satin bow at the front of the handle. */
function createRibbon(): THREE.BufferGeometry {
  const loop = (side: number) =>
    sheet(40, 4, (u, v) => {
      const t = u * Math.PI * 2;
      const full = 0.28 + 0.72 * Math.sin(u * Math.PI);
      const x = side * 0.062 * (1 - Math.cos(t));
      return [x, -0.07 + (v - 0.5) * 0.062 * full + x * side * 0.2, 0.062 + 0.026 * Math.sin(t) + 0.012 * full];
    });
  const tail = (side: number, length: number) =>
    sheet(4, 30, (u, v) => {
      const down = 1 - v;
      const notch = v < 0.05 ? (0.5 - Math.abs(u - 0.5)) * 0.03 : 0;
      return [
        side * (0.01 + down * 0.055) + (u - 0.5) * 0.034,
        -0.08 - down * length + notch,
        0.066 + Math.sin(down * 7 + side) * 0.011,
      ];
    });
  const band = sheet(48, 4, (u, v) => {
    const a = u * Math.PI * 2;
    return [Math.cos(a) * 0.052, -0.07 + (v - 0.5) * 0.046, Math.sin(a) * 0.05];
  });
  const knot = new THREE.SphereGeometry(0.021, 24, 16).scale(0.9, 1.15, 0.8).translate(0, -0.07, 0.076);
  return mergeGeometries([loop(-1), loop(1), tail(-1, 0.17), tail(1, 0.2), band, knot]);
}

/** A hand-tied bouquet. It is held at the origin and opens upwards along +y. */
export function createBouquet(): Bouquet {
  const random = seededRandom(143);
  const group = new THREE.Group();
  const heads: { mesh: THREE.Mesh; rest: THREE.Quaternion }[] = [];
  const greenery: THREE.BufferGeometry[] = [];
  const petals = new THREE.MeshPhysicalMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.62,
    sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd0da),
  });
  const geometries = new Map<SpeciesName, THREE.BufferGeometry>();

  const stem = (top: THREE.Vector3, green: number, radius = 0.0055) =>
    paint(
      new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(-top.x * 0.3, -0.27, -top.z * 0.3),
          new THREE.Vector3(top.x * 0.05, 0.04, top.z * 0.05),
          top,
        ),
        14, radius, 6,
      ),
      green,
    );
  const leaf = (length: number, width: number, droop: number, green: number) =>
    paint(
      sheet(6, 12, (u, v) => {
        const x = (u - 0.5) * 2 * (width / 2) * Math.sin(Math.PI * Math.min(0.98, 0.04 + v * 0.95)) ** 0.75;
        return [x, v * length, -droop * v * v * length + Math.abs(x) * 0.45];
      }),
      green,
    );

  ARRANGEMENT.forEach(([name, size], i) => {
    const spread = Math.sqrt((i + 0.15) / ARRANGEMENT.length);
    const angle = i * 2.39996 + 0.6;
    const top = new THREE.Vector3(
      Math.cos(angle) * spread * 0.27,
      0.4 - spread * spread * 0.14 + (random() - 0.5) * 0.03,
      Math.sin(angle) * spread * 0.25,
    );
    greenery.push(stem(top, 0x6f9455));
    let geometry = geometries.get(name);
    if (!geometry) geometries.set(name, (geometry = createFlowerHead(name)));
    const mesh = new THREE.Mesh(geometry, petals);
    mesh.position.copy(top);
    mesh.lookAt(top.x * 2.5, top.y + 0.42, top.z * 2.5 + 0.2);
    mesh.rotateZ(random() * 6.3);
    mesh.scale.setScalar(size * (0.94 + random() * 0.12));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    heads.push({ mesh, rest: mesh.quaternion.clone() });
  });

  // Eucalyptus sprigs and long leaves around the edge.
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.2;
    const lean = new THREE.Matrix4().makeRotationY(angle);
    const tilt = new THREE.Matrix4().makeRotationX(0.62 + random() * 0.18);
    const place = (geometry: THREE.BufferGeometry) =>
      geometry.applyMatrix4(tilt).translate(0, 0.08, 0.05).applyMatrix4(lean);
    if (i % 2 === 0) {
      for (let n = 0; n < 9; n++) {
        const side = n % 2 ? 1 : -1;
        const round = leaf(0.06 - n * 0.0025, 0.056 - n * 0.003, 0.3, n % 3 ? 0x8fb09a : 0xa4c2ac);
        greenery.push(place(round.rotateZ(side * -1.15).translate(0, 0.14 + n * 0.034, 0)));
      }
      greenery.push(place(paint(new THREE.CylinderGeometry(0.002, 0.004, 0.46, 5).translate(0, 0.22, 0), 0x86a087)));
    } else {
      greenery.push(place(leaf(0.4, 0.085, 0.35, 0x5f8a50)));
      greenery.push(place(leaf(0.33, 0.07, 0.5, 0x7ba266).rotateZ(0.25)));
    }
  }

  // Clouds of baby's breath between the larger flowers.
  const breath: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.39996 + 1.9;
    const spread = 0.1 + random() * 0.2;
    const centre = new THREE.Vector3(Math.cos(angle) * spread, 0.5 - spread * 0.62, Math.sin(angle) * spread);
    greenery.push(stem(centre, 0x9db88c, 0.0022));
    for (let n = 0; n < 11; n++) {
      const offset = new THREE.Vector3(random() - 0.5, random() * 0.8, random() - 0.5).multiplyScalar(0.1);
      breath.push(
        paint(new THREE.IcosahedronGeometry(0.0075 + random() * 0.005, 1).translate(...centre.clone().add(offset).toArray()), 0xfffaf4),
      );
    }
  }

  const paper = (color: number, opacity: number) =>
    new THREE.MeshPhysicalMaterial({
      color, side: THREE.DoubleSide, roughness: 0.8, transparent: opacity < 1, opacity,
      sheen: 0.4, sheenColor: new THREE.Color(0xffffff),
    });
  const outer = new THREE.Mesh(createPaper(0.235, 0.275, 0.35), paper(0xf7b9c6, 1));
  const inner = new THREE.Mesh(createPaper(0.29, 0.262, 1.2), paper(0xfff1e6, 0.9));
  const ribbon = new THREE.Mesh(
    createRibbon(),
    new THREE.MeshPhysicalMaterial({
      color: 0xf08aa6, side: THREE.DoubleSide, roughness: 0.32, sheen: 1, sheenRoughness: 0.25, sheenColor: new THREE.Color(0xffdbe5),
    }),
  );
  const leaves = new THREE.Mesh(
    mergeGeometries(greenery),
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 }),
  );
  const sprays = new THREE.Mesh(
    mergeGeometries(breath),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.08 }),
  );
  for (const mesh of [outer, inner, ribbon, leaves]) mesh.castShadow = mesh.receiveShadow = true;
  group.add(leaves, sprays, outer, inner, ribbon, ...heads.map(({ mesh }) => mesh));

  const sway = new THREE.Quaternion();
  const euler = new THREE.Euler();
  return {
    group,
    update(elapsed) {
      heads.forEach(({ mesh, rest }, i) => {
        euler.set(Math.sin(elapsed * 1.3 + i * 1.7) * 0.04, Math.sin(elapsed * 1.1 + i) * 0.04, 0);
        mesh.quaternion.copy(rest).multiply(sway.setFromEuler(euler));
      });
    },
  };
}
