import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../utils/seededRandom';

const random = seededRandom(520);

interface Petal {
  length: number;
  width: number;
  /** Angle from flat (0) to upright (about 1.4). */
  rise: number;
  /** How far the tip rolls back outwards. */
  curl: number;
  /** How much the petal wraps around the flower's centre. */
  wrap: number;
  ruffle: number;
  /** Distance of the petal's foot from the centre. */
  foot: number;
  /** 1 gives a rounded petal, higher values a pointed one. */
  point: number;
}

function createPetal(petal: Petal, inner: THREE.Color, outer: THREE.Color): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 10, 12);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const seed = random() * 20;
  // Walk along the petal, turning a little at every step, to get a natural curve.
  const spine: [number, number][] = [[petal.foot, 0]];
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const angle = petal.rise - petal.curl * t * t;
    const [r, z] = spine[i - 1]!;
    spine.push([r + (Math.cos(angle) * petal.length) / 12, z + (Math.sin(angle) * petal.length) / 12]);
  }
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) * 2;
    const along = position.getY(i) + 0.5;
    const [r, z] = spine[Math.round(along * 12)]!;
    const outline = Math.sin(Math.PI * Math.min(0.96, 0.12 + along * 0.8)) ** (0.55 * petal.point);
    const half = (petal.width / 2) * outline;
    const ruffle = Math.sin(across * 5.5 + seed) * petal.ruffle * along * along * Math.abs(across);
    const bend = across * across * petal.wrap * half;
    position.setXYZ(i, across * half, r - bend * Math.sin(petal.rise) * 0.9, z + ruffle + bend * Math.cos(petal.rise) * 0.7);
    const vein = 1 - 0.05 * Math.abs(Math.sin(across * 9)) * (1 - along);
    color.copy(inner).lerp(outer, THREE.MathUtils.smoothstep(along, 0.05, 0.95)).multiplyScalar(vein);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Gives every vertex one colour, so parts can share a vertex-coloured material. */
export function paint(geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const color = new THREE.Color(hex);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Petals placed on a golden-angle spiral, tight in the middle and open at the rim. */
function spiralFlower(count: number, inner: number, outer: number, shape: (t: number) => Petal): THREE.BufferGeometry {
  const heart = new THREE.Color(inner);
  const rim = new THREE.Color(outer);
  const petals = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const tone = 0.95 + random() * 0.1;
    return createPetal(
      shape(t),
      heart.clone().multiplyScalar(tone),
      heart.clone().lerp(rim, 0.35 + t * 0.65).multiplyScalar(tone),
    ).rotateZ(i * 2.39996 + random() * 0.15);
  });
  return mergeGeometries(petals);
}

/** Rings of even petals around a seeded centre. */
function openFlower(
  rings: { count: number; petal: Petal }[], inner: number, outer: number, centre: number, centreSize: number,
): THREE.BufferGeometry {
  const parts = rings.flatMap(({ count, petal }, ring) =>
    Array.from({ length: count }, (_, i) =>
      createPetal({ ...petal, rise: petal.rise + (random() - 0.5) * 0.14 }, new THREE.Color(inner), new THREE.Color(outer))
        .rotateZ(((i + ring * 0.5) / count) * Math.PI * 2 + (random() - 0.5) * 0.1)
        .translate(0, 0, ring * 0.03),
    ),
  );
  parts.push(paint(new THREE.SphereGeometry(centreSize, 24, 14).scale(1, 1, 0.5).translate(0, 0, 0.07), centre));
  for (let i = 0; i < 46; i++) {
    const r = Math.sqrt(i / 46) * centreSize * 0.95;
    const a = i * 2.39996;
    const z = 0.07 + 0.5 * Math.sqrt(Math.max(0, centreSize ** 2 - r * r));
    const tint = new THREE.Color(centre).multiplyScalar(0.8 + random() * 0.5).getHex();
    parts.push(paint(new THREE.SphereGeometry(centreSize * 0.12, 6, 5).translate(Math.cos(a) * r, Math.sin(a) * r, z), tint));
  }
  return mergeGeometries(parts);
}

const rose = (inner: number, outer: number) => () =>
  spiralFlower(34, inner, outer, (t) => ({
    length: 0.42 + t * 0.62, width: 0.5 + t * 0.62, rise: 1.5 - t * 0.95, curl: 0.15 + t * 1.15,
    wrap: 0.95 - t * 0.55, ruffle: 0.03 + t * 0.05, foot: 0.02 + t * 0.07, point: 0.9,
  }));

const builders = {
  blushRose: rose(0xd1406c, 0xff9db4),
  creamRose: rose(0xee9a74, 0xffe2c6),
  peony: () =>
    spiralFlower(52, 0xdb4379, 0xffaac6, (t) => ({
      length: 0.5 + t * 0.55, width: 0.42 + t * 0.5, rise: 1.45 - t * 0.85, curl: 0.2 + t * 0.6,
      wrap: 0.6, ruffle: 0.12, foot: 0.03 + t * 0.1, point: 0.7,
    })),
  daisy: () =>
    openFlower(
      [
        { count: 17, petal: { length: 0.95, width: 0.26, rise: 0.14, curl: 0.22, wrap: 0.25, ruffle: 0.01, foot: 0.12, point: 1 } },
        { count: 15, petal: { length: 0.82, width: 0.24, rise: 0.3, curl: 0.25, wrap: 0.25, ruffle: 0.01, foot: 0.1, point: 1 } },
      ],
      0xfff3dc, 0xffffff, 0xf3b229, 0.25,
    ),
  buttercup: () =>
    spiralFlower(22, 0xf09614, 0xffd55c, (t) => ({
      length: 0.4 + t * 0.48, width: 0.45 + t * 0.35, rise: 1.4 - t * 0.6, curl: 0.2 + t * 0.35,
      wrap: 0.8, ruffle: 0.02, foot: 0.03 + t * 0.05, point: 0.8,
    })),
  anemone: () =>
    openFlower(
      [
        { count: 8, petal: { length: 0.95, width: 0.62, rise: 0.28, curl: 0.3, wrap: 0.35, ruffle: 0.05, foot: 0.06, point: 0.9 } },
        { count: 7, petal: { length: 0.74, width: 0.5, rise: 0.55, curl: 0.35, wrap: 0.4, ruffle: 0.05, foot: 0.05, point: 0.9 } },
      ],
      0x6f48b4, 0xb996ee, 0x4a3358, 0.17,
    ),
};

export type SpeciesName = keyof typeof builders;

/** A flower head facing +z with a radius of about 1. */
export const createFlowerHead = (name: SpeciesName): THREE.BufferGeometry => builders[name]();
