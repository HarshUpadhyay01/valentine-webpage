import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../utils/seededRandom';
import { HAZE } from './framing';
import { hillHeight, hillNormal } from './Hill';
import { windTime } from './wind';

function petalGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 2);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * 2;
    const y = position.getY(i) * 2;
    const width = 0.36 * (1 - x * x) ** 0.8;
    position.setXYZ(i, x, y * width, 0.22 * x * x + 0.25 * Math.abs(y) * width);
  }
  return geometry;
}

/** Red petals carried across the shot. All motion runs on the GPU in a fixed-size loop. */
export function createFlyingPetals(count: number): THREE.InstancedMesh {
  const random = seededRandom(301);
  const geometry = petalGeometry();
  const origin = new Float32Array(count * 3);
  const traits = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // A third stream from the canopy; the rest fill the air up to the lens.
    const nearLens = i % 3 === 0;
    const depth = nearLens ? 14 + random() * 16 : -5 + random() * 22;
    origin.set([random(), 0.5 + random() * 11 * (nearLens ? 0.55 : 1), depth], i * 3);
    traits.set([random(), 0.75 + random() * 0.7, (nearLens ? 0.07 : 0.05) + random() * 0.05, random()], i * 4);
  }
  geometry.setAttribute('origin', new THREE.InstancedBufferAttribute(origin, 3));
  geometry.setAttribute('traits', new THREE.InstancedBufferAttribute(traits, 4));

  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: windTime, uHaze: { value: new THREE.Color(HAZE) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 origin;
      attribute vec4 traits; // phase, speed, size, tint
      varying float vLight, vHaze, vTint;

      mat3 turn(vec3 a) {
        vec3 s = sin(a), c = cos(a);
        return mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.)
             * mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y)
             * mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x);
      }

      void main() {
        float travel = fract(origin.x + uTime * 0.034 * traits.y);
        float t = uTime * traits.y + traits.x * 40.0;
        vec3 centre = vec3(mix(21.0, -23.0, travel), origin.y, origin.z);
        centre.y += 1.6 - travel * 3.2 + 0.55 * sin(t * 0.8) + 0.2 * sin(t * 2.3);
        centre.z += 0.9 * sin(t * 0.5);
        mat3 spin = turn(vec3(t * 1.7, t * 1.1, t * 0.9));
        float size = traits.z * smoothstep(0.0, 0.06, travel) * (1.0 - smoothstep(0.94, 1.0, travel));
        vec4 view = viewMatrix * vec4(centre + spin * position * size, 1.0);
        vLight = 0.72 + 0.42 * abs((spin * vec3(0., 0., 1.)).y);
        vHaze = smoothstep(8.0, 70.0, -view.z);
        vTint = traits.w;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHaze;
      varying float vLight, vHaze, vTint;
      void main() {
        vec3 red = mix(vec3(0.52, 0.012, 0.035), vec3(0.80, 0.07, 0.10), vTint);
        gl_FragColor = vec4(mix(red * vLight, uHaze, vHaze), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const petals = new THREE.InstancedMesh(geometry, material, count);
  petals.frustumCulled = false; // the shader moves them, so the CPU bounds are meaningless
  return petals;
}

/** Petals that have already landed on the grass. */
export function createFallenPetals(count: number): THREE.InstancedMesh {
  const random = seededRandom(88);
  const petals = new THREE.InstancedMesh(
    petalGeometry(),
    new THREE.MeshLambertMaterial({ color: 0xd8303c, side: THREE.DoubleSide }),
    count,
  );
  const dummy = new THREE.Object3D();
  const normal = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const radius = 22 * random() ** 0.7;
    const angle = random() * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius + 4;
    dummy.position.set(x, hillHeight(x, z) + 0.13, z);
    dummy.lookAt(dummy.position.clone().add(hillNormal(x, z, normal)));
    dummy.rotateZ(random() * 6.3);
    dummy.scale.setScalar(0.05 + random() * 0.04);
    dummy.updateMatrix();
    petals.setMatrixAt(i, dummy.matrix);
  }
  return petals;
}

/** The small red poppies dotted through the grass. */
export function createPoppies(count: number): THREE.InstancedMesh {
  const random = seededRandom(52);
  const cups: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.CircleGeometry(0.62, 10);
    const position = petal.getAttribute('position');
    for (let v = 0; v < position.count; v++) {
      const x = position.getX(v);
      const y = position.getY(v);
      position.setXYZ(v, x, y + 0.5, 0.35 * (x * x + (y + 0.5) ** 2));
    }
    cups.push(petal.rotateZ((i / 5) * Math.PI * 2));
  }
  const geometry = mergeGeometries(cups);
  geometry.computeVertexNormals();
  const poppies = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshLambertMaterial({ color: 0xf0352f, emissive: 0x5c0a08, side: THREE.DoubleSide }),
    count,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const distance = 6 + 24 * random() ** 1.1;
    const x = (random() * 2 - 1) * (1 + distance * 0.6);
    const z = 34 - distance;
    dummy.position.set(x, hillHeight(x, z) + 0.15 + random() * 0.06, z);
    dummy.rotation.set(-0.5 + random() * 0.9, random() - 0.5, random() * 6.3);
    dummy.scale.setScalar(0.032 + random() * 0.022);
    dummy.updateMatrix();
    poppies.setMatrixAt(i, dummy.matrix);
  }
  return poppies;
}

/** Tiny white and blush daisies in loose drifts, a little closer together on the near slope. */
export function createDaisies(count: number): THREE.InstancedMesh {
  const random = seededRandom(64);
  const paint = (geometry: THREE.BufferGeometry, hex: number) => {
    const color = new THREE.Color(hex);
    const colors = Float32Array.from({ length: geometry.getAttribute('position').count * 3 }, (_, i) => color.toArray()[i % 3]!);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  };
  const parts = Array.from({ length: 9 }, (_, i) =>
    paint(new THREE.CircleGeometry(0.3, 8).scale(0.6, 1.5, 1).translate(0, 0.62, 0).rotateX(0.22).rotateZ((i / 9) * Math.PI * 2), 0xffffff),
  );
  parts.push(paint(new THREE.CircleGeometry(0.27, 12).translate(0, 0, 0.1), 0xf2b01e));
  const daisies = new THREE.InstancedMesh(
    mergeGeometries(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a3430 }),
    count,
  );
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < count; ) {
    const distance = 5 + 25 * random() ** 1.1;
    const x = (random() * 2 - 1) * (1 + distance * 0.62);
    const z = 34 - distance;
    if (Math.sin(x * 0.8 + 1) + Math.sin(z * 0.9 + x * 0.3) < 0.35 + random()) continue;
    dummy.position.set(x, hillHeight(x, z) + 0.16 + random() * 0.07, z);
    dummy.rotation.set(-0.85 + random() * 0.6, (random() - 0.5) * 0.7, random() * 6.3);
    dummy.scale.setScalar(0.03 + random() * 0.018);
    dummy.updateMatrix();
    daisies.setMatrixAt(i, dummy.matrix);
    daisies.setColorAt(i, tint.set(random() < 0.3 ? 0xffc9d6 : 0xffffff));
    i++;
  }
  return daisies;
}
