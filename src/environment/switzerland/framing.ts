import * as THREE from 'three';

/**
 * The finale copies the framing of switzerland-environment-reference.jpg (736 x 414).
 * The tree stands at the origin, 34 units from the final camera.
 */
export const HERO = {
  position: new THREE.Vector3(-0.65, 2, 34),
  pitch: THREE.MathUtils.degToRad(7.4),
  fov: 36,
  aspect: 736 / 414,
} as const;

export const HAZE = 0xe1e7ea;

/** World units per reference pixel at the tree's distance. */
const UNIT = 0.0534;
/** Converts a reference pixel to world x, y relative to the foot of the tree. */
export const fromPixel = (x: number, y: number): [number, number] => [
  (x - 380) * UNIT,
  (228 - y) * UNIT,
];
