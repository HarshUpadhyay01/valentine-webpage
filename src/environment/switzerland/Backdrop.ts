import * as THREE from 'three';
import { fbm3, smoothstep } from '../../utils/math';
import { HAZE } from './framing';
import { windTime } from './wind';

/** Pale, luminous sky with slow, barely visible cloud. Colours are display values. */
export function createSky(): THREE.Mesh {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTime: windTime },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vDirection;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
        }
        float fbm(vec2 p) {
          float sum = 0.0, a = 0.5;
          for (int i = 0; i < 5; i++) { sum += a * noise(p); p = p * 2.07 + 3.1; a *= 0.5; }
          return sum;
        }
        void main() {
          vec3 d = normalize(vDirection);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 color = mix(vec3(0.886, 0.906, 0.914), vec3(0.765, 0.827, 0.875), smoothstep(0.02, 0.5, h));
          vec2 p = d.xz / (h + 0.28) * vec2(1.5, 2.6) + vec2(uTime * 0.006, 0.0);
          float cloud = smoothstep(0.46, 0.78, fbm(p * 1.6)) * smoothstep(0.0, 0.14, h);
          color = mix(color, vec3(0.945, 0.952, 0.953), cloud * 0.75);
          color += vec3(0.045, 0.038, 0.028) * exp(-6.0 * distance(d, normalize(vec3(-0.35, 0.2, -1.0))));
          gl_FragColor = vec4(color, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}

/** Two hazy ridgelines on every side. Peaks are [x, height, width], placed as in the reference. */
export function createMountains(): THREE.Group {
  const ridge = (z: number, tint: number, peaks: [number, number, number][], seed: number) => {
    const columns = 400;
    const width = 420;
    const positions: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    const rock = new THREE.Color(tint);
    const haze = new THREE.Color(HAZE);
    const color = new THREE.Color();
    const rows = 14;
    for (let i = 0; i <= columns; i++) {
      const x = (i / columns - 0.5) * width;
      let height = 4 + fbm3(x * 0.05, seed, 0, 5) * 5;
      for (const [px, h, w] of peaks) height += h * Math.exp(-(Math.abs((x - px) / w) ** 1.35));
      for (let r = 0; r <= rows; r++) {
        const up = r / rows;
        const y = -6 + (height + 6) * up;
        positions.push(x, y, z);
        const gully = fbm3(x * 0.16 + y * 0.12, y * 0.1, seed, 4) * 0.5;
        color.copy(haze).lerp(rock, smoothstep(-2, 15, y) * (0.72 + gully));
        colors.push(color.r, color.g, color.b);
        if (i < columns && r < rows) {
          const a = i * (rows + 1) + r;
          index.push(a, a + rows + 1, a + 1, a + 1, a + rows + 1, a + rows + 2);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    return new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }),
    );
  };
  const view = new THREE.Group().add(
    ridge(-150, 0xb3bfc4, [[38, 9, 16], [86, 7, 20], [-70, 2, 22]], 3),
    ridge(-105, 0xa2aeb0, [[78, 8, 22], [58, 3.5, 12], [-72, 2, 18]], 8),
  );
  // The story also looks sideways, so the same range continues round the valley.
  const range = new THREE.Group().add(view);
  for (const quarter of [1, 2, 3]) {
    const side = view.clone();
    side.rotation.y = (quarter * Math.PI) / 2;
    range.add(side);
  }
  return range;
}
