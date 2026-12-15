import * as THREE from 'three';
import { noiseGlsl, noiseUniform } from '../utils/noiseTexture';
import { bendWithHead, type HeadUniform } from './HeadBend';

export interface FurOptions {
  color: number;
  rootColor: number;
  /** Colour of the light caught by the fine tips around the silhouette. */
  rimColor: number;
  layers: number;
  length: number;
  /** Higher values make finer strands. */
  density?: number;
  /** Downward droop as a fraction of the fur length. */
  droop?: number;
  /** Keeps the face panel clear: centre y, half-width, half-height. */
  clearFace?: THREE.Vector3;
  head?: HeadUniform;
}

/**
 * Plush fur drawn as a stack of shells. Each instance of the geometry is pushed
 * further along its normals and keeps only the pixels where a strand exists. The
 * outermost shell is drawn first, so it hides most of the work of those below it.
 */
export function createFur(geometry: THREE.BufferGeometry, options: FurOptions): THREE.InstancedMesh {
  const { color, rootColor, rimColor, layers, length, density = 170, droop = 0.85, clearFace, head } = options;

  const furGeometry = geometry.clone();
  furGeometry.setAttribute(
    'shell',
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: layers }, (_, i) => 1 - i / (layers - 1)),
      1,
    ),
  );

  const material = new THREE.MeshLambertMaterial({ color, alphaToCoverage: true });
  material.defines = clearFace ? { CLEAR_FACE: '' } : {};
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNoise: noiseUniform,
      uLength: { value: length },
      uDroop: { value: droop },
      uDensity: { value: density },
      uRoot: { value: new THREE.Color(rootColor) },
      uRim: { value: new THREE.Color(rimColor) },
      uFace: { value: clearFace ?? new THREE.Vector3() },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float shell;
        uniform float uLength, uDroop;
        varying float vShell;
        varying vec3 vRoot;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vShell = shell;
        vRoot = position;
        transformed += normal * uLength * shell;
        transformed.y -= uLength * uDroop * shell * shell;`,
      );
    if (head) bendWithHead(shader, head);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uDensity;
        uniform vec3 uRoot, uRim, uFace;
        varying float vShell;
        varying vec3 vRoot;
        ${noiseGlsl}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        #ifdef CLEAR_FACE
          vec2 face = abs(vec2(vRoot.x, vRoot.y - uFace.x) / uFace.yz);
          if (vRoot.z > 0.0 && pow(face.x, 2.8) + pow(face.y, 2.8) < 1.0) discard;
        #endif
        // Soft clumps lean together; each strand wanders a little on its way up.
        float clump = noise3(vRoot * vec3(15.0, 11.0, 15.0));
        vec3 wander = vec3(clump - 0.5, 0.0, 0.5 - clump) * vShell * 0.022;
        vec3 p = (vRoot + wander) * uDensity * vec3(1.0, 0.62, 1.0);
        float fine = noise3(p * 1.9 + 17.3);
        float strand = mix(noise3(p), fine, 0.45);
        float cut = vShell * mix(0.56, 0.74, clump);
        float soft = min(0.1, fwidth(strand) * 0.4) + 0.004;
        float cover = vShell < 0.02 ? 1.0 : smoothstep(cut - soft, cut + soft, strand);
        if (cover < 0.08) discard;
        diffuseColor.a = cover;
        float lit = smoothstep(-0.25, 0.8, vShell);
        diffuseColor.rgb = mix(uRoot, diffuse, lit) * mix(0.93, 1.06, fine) * mix(0.96, 1.04, clump);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += uRim * pow(edge, 2.6) * vShell * 0.2;`,
      );
  };
  material.customProgramCacheKey = () => `fur-${clearFace ? 'face' : 'plain'}-${head ? 'bent' : 'stiff'}`;

  const fur = new THREE.InstancedMesh(furGeometry, material, layers);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < layers; i++) fur.setMatrixAt(i, identity);
  fur.receiveShadow = true;
  return fur;
}
