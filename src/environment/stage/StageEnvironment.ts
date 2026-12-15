import * as THREE from 'three';
import { smoothstep } from '../../utils/math';
import { seededRandom } from '../../utils/seededRandom';

/** A floor that dissolves into the backdrop instead of ending at an edge. */
function fadedDisc(radius: number): THREE.BufferGeometry {
  const geometry = new THREE.RingGeometry(0.001, radius, 96, 40).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const distance = Math.hypot(position.getX(i), position.getZ(i));
    colors.set([1, 1, 1, 1 - smoothstep(2.2, 10, distance)], i * 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return geometry;
}

/** Seamless dusk with one large, quiet moon low behind the mascots. */
function createBackdrop(): THREE.Mesh {
  const backdrop = new THREE.Mesh(
    new THREE.SphereGeometry(90, 64, 40),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vPosition;
        void main() {
          vPosition = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      // Colours are display values, so the gradient is exactly as written.
      fragmentShader: `varying vec3 vPosition;
        float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vPosition);
          vec3 low = vec3(0.475, 0.318, 0.408);
          vec3 color = mix(low, vec3(0.318, 0.224, 0.345), smoothstep(0.0, 0.28, d.y));
          color = mix(color, vec3(0.125, 0.102, 0.2), smoothstep(0.2, 0.85, d.y));
          color = mix(color, vec3(0.29, 0.195, 0.285), smoothstep(0.02, -0.5, d.y));
          // Distance from the moon, measured on the sky.
          float m = distance(d, normalize(vec3(0.0, 0.115, -1.0)));
          color += vec3(0.36, 0.21, 0.17) * exp(-m * m * 9.0);
          float disc = smoothstep(0.205, 0.199, m);
          vec3 moon = mix(vec3(0.985, 0.858, 0.77), vec3(0.93, 0.69, 0.665), smoothstep(0.2, -0.05, d.y));
          color = mix(color, moon, disc * 0.9 * smoothstep(-0.07, 0.03, d.y));
          gl_FragColor = vec4(color + (grain(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
        }`,
    }),
  );
  backdrop.renderOrder = -2;
  return backdrop;
}

/** Out-of-focus lights drifting upwards, some far away and a few near the lens. */
function createBokeh(count: number): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const random = seededRandom(12);
  const positions = new Float32Array(count * 3);
  const traits = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * (1 + random()); // always behind the mascots
    const radius = 4.5 + random() * 11;
    positions.set([Math.cos(angle) * radius, random() * 8, Math.sin(angle) * radius], i * 3);
    traits.set([random(), i % 4 === 0 ? 0.28 + random() * 0.3 : 0.03 + random() * 0.07, random()], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('traits', new THREE.BufferAttribute(traits, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
      vertexShader: `uniform float uTime, uScale; attribute vec3 traits; varying float vAlpha, vTint, vSoft;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.05 + traits.x * 0.08), 8.0);
          p.x += sin(uTime * 0.25 + traits.x * 20.0) * 0.35;
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          float fade = smoothstep(0.0, 1.2, p.y) * smoothstep(8.0, 6.0, p.y) * smoothstep(1.5, 4.0, -view.z);
          vSoft = step(0.2, traits.y);
          vAlpha = fade * (0.6 + 0.4 * sin(uTime * 0.8 + traits.x * 30.0)) * mix(0.75, 0.1, vSoft);
          vTint = traits.z;
          gl_Position = projectionMatrix * view;
          gl_PointSize = uScale * traits.y / -view.z;
        }`,
      fragmentShader: `varying float vAlpha, vTint, vSoft;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float disc = smoothstep(1.0, 0.82, d) * (0.75 + 0.25 * d);
          float spark = pow(max(0.0, 1.0 - d), 2.0);
          vec3 color = mix(vec3(1.0, 0.72, 0.62), vec3(1.0, 0.86, 0.72), vTint);
          gl_FragColor = vec4(color, mix(spark, disc, vSoft) * vAlpha);
        }`,
    }),
  );
  points.frustumCulled = false;
  return points;
}

/** The first sequence: a quiet dusk studio with a moon, soft light and almost nothing else. */
export class StageEnvironment {
  readonly scene = new THREE.Scene();
  private readonly bokeh = createBokeh(110);

  constructor(shadowMapSize: number) {
    const floor = new THREE.Mesh(
      fadedDisc(20),
      new THREE.MeshLambertMaterial({ color: 0x9a6c80, vertexColors: true, transparent: true }),
    );
    floor.receiveShadow = true;
    floor.renderOrder = -1;

    const key = new THREE.SpotLight(0xffe9d6, 330, 0, 0.5, 1);
    key.position.set(2.5, 8, 8.5);
    key.target.position.set(0, 0.7, -0.5);
    key.castShadow = true;
    key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    key.shadow.normalBias = 0.04;
    key.shadow.bias = -0.0006;
    key.shadow.radius = 5;
    key.shadow.intensity = 0.62;
    // The moon outlines the fur from behind; a soft front fill keeps faces open.
    const moonlight = new THREE.DirectionalLight(0xffc2ab, 2.1);
    moonlight.position.set(-1.5, 3.2, -7);
    const fill = new THREE.DirectionalLight(0xffeadb, 0.85);
    fill.position.set(-5, 2, 6);
    this.scene.add(
      createBackdrop(), floor, key, key.target, moonlight, fill,
      new THREE.HemisphereLight(0xfff0e6, 0xc99a94, 1.45), this.bokeh,
    );
  }

  /** `pixelsPerUnit` is the size in pixels of one unit at one unit from the camera. */
  update(elapsed: number, pixelsPerUnit: number): void {
    const { uniforms } = this.bokeh.material;
    uniforms.uTime!.value = elapsed;
    uniforms.uScale!.value = pixelsPerUnit;
  }
}
