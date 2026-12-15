import * as THREE from 'three';
import { seededRandom } from '../utils/seededRandom';

/**
 * A fixed pool of sparks that leaves Bub's heart, spirals through the air and
 * settles on the outline of the door. Scenes only tween `state`.
 */
export class MagicalParticles {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly state = { travel: 0, opacity: 0 };

  constructor(count: number, halfWidth: number, height: number) {
    const random = seededRandom(7);
    const seeds = new Float32Array(count * 4);
    const goals = new Float32Array(count * 3);
    const arch = height - halfWidth;
    const length = arch * 2 + Math.PI * halfWidth;
    for (let i = 0; i < count; i++) {
      seeds.set([random(), random(), random(), random()], i * 4);
      const d = random() * length;
      const side = d < arch ? 1 : -1;
      if (d < arch || d > length - arch) {
        goals.set([side * halfWidth, d < arch ? d : length - d, 0], i * 3);
      } else {
        const angle = (d - arch) / halfWidth;
        goals.set([Math.cos(angle) * halfWidth, arch + Math.sin(angle) * halfWidth, 0], i * 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(goals, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uTravel: { value: 0 },
          uOpacity: { value: 0 },
          uScale: { value: 1 },
          uHeart: { value: new THREE.Vector3() },
          uDoor: { value: new THREE.Vector3() },
        },
        vertexShader: `
          uniform float uTime, uTravel, uScale;
          uniform vec3 uHeart, uDoor;
          attribute vec4 seed;
          varying float vTwinkle, vTint;
          void main() {
            // Each spark leaves at its own moment.
            float t = smoothstep(seed.x * 0.5, 0.5 + seed.x * 0.5, uTravel);
            float angle = seed.y * 6.283 + uTime * (0.6 + seed.z) + t * 11.0;
            float lift = sin(t * 3.1416);
            float radius = mix(0.1 + seed.z * 0.45, 0.025 + seed.w * 0.07, t) + lift * (0.5 + seed.z * 0.8);
            vec3 centre = mix(uHeart, uDoor + position, t);
            centre.y += lift * (0.5 + seed.w * 0.9);
            vec3 p = centre + vec3(cos(angle), sin(angle * 0.9 + seed.x * 6.283), sin(angle)) * radius;
            vec4 view = viewMatrix * vec4(p, 1.0);
            vTwinkle = 0.55 + 0.45 * sin(uTime * (3.0 + seed.w * 5.0) + seed.y * 40.0);
            vTint = seed.z;
            gl_Position = projectionMatrix * view;
            gl_PointSize = uScale * (0.035 + seed.w * 0.06) / -view.z;
          }`,
        fragmentShader: `
          uniform float uOpacity;
          varying float vTwinkle, vTint;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float a = pow(max(0.0, 1.0 - d), 2.2) * vTwinkle * uOpacity;
            vec3 color = mix(vec3(1.0, 0.5, 0.68), vec3(1.0, 0.8, 0.46), step(0.45, vTint));
            gl_FragColor = vec4(color + pow(max(0.0, 1.0 - d), 8.0) * 0.6, a);
          }`,
      }),
    );
    this.points.frustumCulled = false; // positions are computed in the shader
  }

  setPath(heart: THREE.Vector3, door: THREE.Vector3): void {
    const { uniforms } = this.points.material;
    (uniforms.uHeart!.value as THREE.Vector3).copy(heart);
    (uniforms.uDoor!.value as THREE.Vector3).copy(door);
  }

  reset(): void {
    Object.assign(this.state, { travel: 0, opacity: 0 });
  }

  /** `pixelsPerUnit` is the size in pixels of one unit at one unit from the camera. */
  update(elapsed: number, pixelsPerUnit: number): void {
    const { uniforms } = this.points.material;
    uniforms.uTime!.value = elapsed;
    uniforms.uTravel!.value = this.state.travel;
    uniforms.uOpacity!.value = this.state.opacity;
    uniforms.uScale!.value = pixelsPerUnit;
    this.points.visible = this.state.opacity > 0.001;
  }
}
