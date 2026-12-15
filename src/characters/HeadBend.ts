import * as THREE from 'three';

/** Height of the neck, which the head turns around. */
export const NECK = 1.02;

export interface HeadUniform {
  value: THREE.Matrix4;
}

/**
 * Head and torso are one soft shape, like the reference. This turns only the part above
 * the neck and blends the join, so the mascots can nod, tilt and look at each other.
 */
export function bendWithHead(shader: THREE.WebGLProgramParametersWithUniforms, head: HeadUniform): void {
  shader.uniforms.uHead = head;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform mat4 uHead;')
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      float headWeight = smoothstep(${(NECK - 0.12).toFixed(2)}, ${(NECK + 0.24).toFixed(2)}, position.y);
      objectNormal = normalize(mix(objectNormal, mat3(uHead) * objectNormal, headWeight));`,
    )
    .replace(
      '#include <project_vertex>',
      'transformed = mix(transformed, (uHead * vec4(transformed, 1.0)).xyz, headWeight);\n#include <project_vertex>',
    );
}

/** Depth material for the shadow of a bent body. */
export function createBentDepthMaterial(head: HeadUniform): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHead = head;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uHead;')
      .replace(
        '#include <project_vertex>',
        `float headWeight = smoothstep(${(NECK - 0.12).toFixed(2)}, ${(NECK + 0.24).toFixed(2)}, position.y);
        transformed = mix(transformed, (uHead * vec4(transformed, 1.0)).xyz, headWeight);
        #include <project_vertex>`,
      );
  };
  material.customProgramCacheKey = () => 'bent-depth';
  return material;
}
