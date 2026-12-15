import * as THREE from 'three';
import { windTime } from './wind';

/**
 * Lambert material for instanced blades and leaves. Lighting uses a per-instance
 * `softNormal` so thousands of flat cards shade like one soft volume.
 */
export function createFoliageMaterial(kind: 'grass' | 'leaf'): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const sway =
    kind === 'grass'
      ? `float bend = position.y * position.y;
         float gust = sin(uTime * 1.3 + root.x * 0.35 + root.z * 0.22) + 0.5 * sin(uTime * 3.1 + root.x * 1.7 + root.z);
         transformed.x -= bend * (0.12 + 0.11 * gust);
         // Blades catch the light as the wind rolls over the hill.
         vColor.rgb *= 1.0 + bend * (0.1 + 0.13 * gust) * vec3(1.1, 1.05, 0.7);`
      : `float gust = sin(uTime * 1.1 + root.x * 0.5 + root.y * 0.4);
         float flutter = sin(uTime * 4.5 + root.x * 9.0 + root.y * 7.0 + root.z * 8.0);
         transformed += vec3(-0.25 * gust, 0.12 * flutter, 0.16 * flutter);
         vColor.rgb *= 1.0 + 0.16 * flutter * flutter * flutter; // leaves turning in the sun`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec3 softNormal;`,
      )
      .replace(
        '#include <defaultnormal_vertex>',
        'vec3 transformedNormal = normalMatrix * softNormal;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        ${sway}`,
      );
    // Both faces of a card share the soft normal, so never flip it.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
    );
  };
  material.customProgramCacheKey = () => `foliage-${kind}`;
  return material;
}
