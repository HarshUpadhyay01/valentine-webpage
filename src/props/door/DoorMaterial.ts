import * as THREE from 'three';

export interface DoorUniforms {
  /** 0 is not there yet, 1 is solid. */
  uReveal: { value: number };
}

/** Wood or metal that grows out of glowing dust as `uReveal` rises. */
export function createDoorMaterial(
  uniforms: DoorUniforms,
  options: THREE.MeshStandardMaterialParameters & { grain: boolean },
): THREE.MeshStandardMaterial {
  const { grain, ...parameters } = options;
  const material = new THREE.MeshStandardMaterial(parameters);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReveal = uniforms.uReveal;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDoor;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDoor = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uReveal;
        varying vec3 vDoor;
        float doorHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        float doorNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(doorHash(i), doorHash(i + vec2(1, 0)), f.x),
                     mix(doorHash(i + vec2(0, 1)), doorHash(i + 1.0), f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float dust = doorNoise(vDoor.xy * 14.0) * 0.6 + doorNoise(vDoor.xy * 37.0) * 0.4;
        float edge = uReveal * 1.45 - (vDoor.y / 2.9 * 0.8 + dust * 0.5);
        if (edge < 0.0) discard;
        ${
          grain
            ? `float plank = floor(vDoor.x * 3.6);
        float ring = doorNoise(vec2(vDoor.x * 26.0 + plank * 9.0, vDoor.y * 1.6 + plank));
        float fibre = doorNoise(vec2(vDoor.x * 150.0, vDoor.y * 5.0));
        float seam = smoothstep(0.0, 0.035, abs(fract(vDoor.x * 3.6) - 0.5) * -1.0 + 0.5);
        diffuseColor.rgb *= mix(0.62, 1.16, ring * 0.65 + fibre * 0.35) * mix(0.5, 1.0, seam);`
            : ''
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(2.6, 1.35, 0.85) * smoothstep(0.1, 0.0, edge) * step(uReveal, 0.999);`,
      );
  };
  material.customProgramCacheKey = () => `door-${grain ? 'wood' : 'plain'}`;
  return material;
}
