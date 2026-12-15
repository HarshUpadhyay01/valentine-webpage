import * as THREE from 'three';

/**
 * Proportions measured from harsh-mascot-cream.png. Both mascots share them.
 * Feet stand at y = 0 and the head reaches y = 2.
 */
const PIXEL = 2 / 585;
const FLOOR = 970;
export const px = (pixels: number): number => pixels * PIXEL;
export const py = (pixelY: number): number => (FLOOR - pixelY) * PIXEL;

export const LEG_LENGTH = px(120);

/** Front-to-back depth relative to width. */
export const BODY_DEPTH = 0.84;

const silhouette = new THREE.CatmullRomCurve3(
  (
    [
      [916, 0], [914, 60], [903, 112], [882, 144], [850, 163], [810, 170], [760, 169],
      [710, 160], [660, 152], [610, 150], [565, 152], [520, 151], [475, 143], [440, 127],
      [415, 106], [397, 76], [388, 44], [385, 0],
    ] as const
  ).map(([y, halfWidth]) => new THREE.Vector3(px(halfWidth), py(y), 0)),
);
const samples = silhouette.getSpacedPoints(90);

function lathe(points: THREE.Vector2[], segments: number, depth: number): THREE.BufferGeometry {
  return new THREE.LatheGeometry(points, segments).scale(1, 1, depth);
}

export function createBodyGeometry(): THREE.BufferGeometry {
  return lathe(samples.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 72, BODY_DEPTH);
}

/** Half-width of the body at a given height. */
function bodyRadius(y: number): number {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    if (y <= b.y) return THREE.MathUtils.mapLinear(y, a.y, b.y, a.x, b.x);
  }
  return 0;
}

/** z of the body's front surface at (x, y). */
export function bodyFront(x: number, y: number): number {
  const radius = bodyRadius(y);
  return BODY_DEPTH * Math.sqrt(Math.max(0, radius * radius - x * x));
}

/** A rounded limb hanging from its pivot at the origin down to y = -length. */
export function createLimbGeometry(
  radii: readonly (readonly [along: number, radius: number])[],
  length: number,
  depth = 1,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    radii.map(([along, radius]) => new THREE.Vector3(radius, -along * length, 0)),
  );
  const points = curve
    .getSpacedPoints(32)
    .map((p) => new THREE.Vector2(Math.max(0, p.x), p.y))
    .reverse();
  return lathe(points, 32, depth);
}
