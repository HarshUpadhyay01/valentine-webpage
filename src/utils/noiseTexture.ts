import * as THREE from 'three';
import { seededRandom } from './seededRandom';

const SIZE = 64;

function createNoiseTexture(): THREE.Data3DTexture {
  const random = seededRandom(1409);
  const data = Uint8Array.from({ length: SIZE ** 3 }, () => random() * 256);
  const texture = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/** Tiling 3D noise shared by fur, stone and bark. Reading it is far cheaper than computing it. */
export const noiseUniform = { value: createNoiseTexture() };

export const noiseGlsl = /* glsl */ `
  uniform highp sampler3D uNoise;
  float noise3(vec3 p) { return texture(uNoise, p / ${SIZE}.0).r; }
`;
