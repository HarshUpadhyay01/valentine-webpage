import type * as THREE from 'three';
import { noiseGlsl, noiseUniform } from './noiseTexture';

/** Adds fine grain, cracks and bumps to a plain material, finer than its geometry can hold. */
export function addSurfaceDetail<T extends THREE.Material>(
  material: T, scale: readonly [number, number, number], bump: number,
): T {
  const stretch = scale.map((n) => n.toFixed(2)).join(', ');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = noiseUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGrain;
        ${noiseGlsl}
        float grain() {
          vec3 p = vGrain * vec3(${stretch});
          return noise3(p) * 0.5 + noise3(p * 2.3 + 9.0) * 0.28 + noise3(p * 5.1 + 4.0) * 0.16 + noise3(p * 11.0) * 0.06;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float grainHeight = grain();
        diffuseColor.rgb *= mix(0.62, 1.22, smoothstep(0.28, 0.66, grainHeight));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        vec3 rx = cross(sy, normal), ry = cross(normal, sx);
        float area = dot(sx, rx);
        vec3 slope = sign(area) * (dFdx(grainHeight) * rx + dFdy(grainHeight) * ry) * ${bump.toFixed(3)};
        normal = normalize(abs(area) * normal - slope);`,
      );
  };
  material.customProgramCacheKey = () => `grain-${stretch}-${bump}`;
  return material;
}
