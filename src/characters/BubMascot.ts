import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from '../utils/seededRandom';
import { buildMascot, createFurryPart } from './CharacterBuilder';
import { bubPalette } from './CharacterMaterials';
import type { CharacterRig } from './CharacterRig';
import { bodyFront } from './CharacterShape';

const random = seededRandom(14);

/** Faceted surface whose triangles vary in brightness, which reads as glitter. */
function glitter(geometry: THREE.BufferGeometry, base: number, sparkle: number): THREE.Mesh {
  const faceted = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = faceted.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 3) {
    color.set(base).multiplyScalar(0.8 + random() * 0.45);
    if (random() < sparkle) color.setScalar(1.6);
    for (let v = 0; v < 3; v++) color.toArray(colors, (i + v) * 3);
  }
  faceted.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    faceted,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35 }),
  );
  mesh.castShadow = true;
  return mesh;
}

function createBow(): THREE.Group {
  const bow = new THREE.Group();
  for (const side of [-1, 1]) {
    const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, 14));
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const out = (position.getX(i) + 1) / 2; // 0 at the knot, 1 at the tip
      const flare = 0.22 + 0.78 * out;
      const pinch = 1 - 0.35 * Math.max(0, out - 0.75) * 4 * Math.exp(-((position.getY(i) * 3) ** 2));
      position.setXYZ(
        i,
        side * (0.02 + out * 0.155 * pinch),
        position.getY(i) * 0.085 * flare,
        position.getZ(i) * 0.045 * flare,
      );
    }
    const loop = glitter(geometry, 0xff9fc0, 0.12);
    loop.rotation.z = side * -0.12;
    bow.add(loop);
  }
  const knot = glitter(new THREE.IcosahedronGeometry(0.037, 4), 0xff8fb4, 0.12);
  knot.position.z = 0.02;
  bow.add(knot);
  return bow;
}

function heartShape(size: number): THREE.Shape {
  const shape = new THREE.Shape();
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = (16 * Math.sin(t) ** 3) / 17;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
    if (i === 0) shape.moveTo(x * size, y * size);
    else shape.lineTo(x * size, y * size);
  }
  return shape;
}

/** Soft round light drawn behind and around the heart. */
function createHalo(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uGlow: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uGlow; varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float a = pow(max(0.0, 1.0 - d), 2.6) * uGlow;
          gl_FragColor = vec4(vec3(1.0, 0.42, 0.62) * a * 0.5, a);
        }`,
    }),
  );
}

interface Emblem {
  group: THREE.Group;
  stars: THREE.Mesh[];
  setGlow(glow: number): void;
}

function createEmblem(): Emblem {
  const group = new THREE.Group();
  const size = 0.175;
  const velvet = new THREE.Mesh(
    new THREE.ExtrudeGeometry(heartShape(size), {
      depth: 0.02,
      bevelSize: 0.012,
      bevelThickness: 0.014,
      bevelSegments: 5,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xff8fb0,
      roughness: 0.9,
      emissive: 0xff5c8f,
      emissiveIntensity: 0.18,
    }),
  );
  group.add(velvet);

  const outline = heartShape(size * 1.1).getSpacedPoints(64);
  for (const point of outline) {
    const gem = glitter(new THREE.IcosahedronGeometry(0.0125 + random() * 0.005, 0), 0xe4dde6, 0.35);
    gem.position.set(point.x, point.y, 0.022);
    gem.rotation.set(random() * 6, random() * 6, 0);
    group.add(gem);
  }

  // Four-pointed twinkles around the rim.
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 === 0 ? 0.06 : 0.007;
    const angle = (i / 8) * Math.PI * 2;
    star.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const stars = [3, 11, 21, 32, 41, 50, 59].map((i) => {
    const point = outline[i]!;
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(star),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }),
    );
    mesh.position.set(point.x, point.y, 0.05);
    group.add(mesh);
    return mesh;
  });
  const halo = createHalo();
  halo.position.z = 0.06;
  const light = new THREE.PointLight(0xff7aa5, 0, 5);
  light.position.z = 0.7;
  group.add(halo, light);
  return {
    group,
    stars,
    setGlow(glow) {
      velvet.material.emissiveIntensity = 0.18 + glow * 0.4;
      halo.material.uniforms.uGlow!.value = glow;
      light.intensity = glow * 1.3;
    },
  };
}

export interface BubRig extends CharacterRig {
  emblem: Emblem;
}

export function createBub(furLayers: number): BubRig {
  const rig = buildMascot(bubPalette, furLayers);

  for (const side of [-1, 1]) {
    const bun = createFurryPart(new THREE.SphereGeometry(0.105, 32, 24), {
      color: bubPalette.fur,
      rootColor: bubPalette.furRoot,
      rimColor: bubPalette.furRim,
      layers: Math.round(furLayers * 1.4),
      length: 0.115,
      density: 120,
      droop: 0.1,
    });
    bun.position.set(side * 0.5, 1.98, -0.02);
    bun.scale.set(0.95, 1.1, 0.95);
    bun.rotation.z = side * -0.5;

    const bow = createBow();
    bow.position.set(side * 0.385, 1.9, 0.2);
    bow.rotation.set(-0.15, side * 0.25, side * -0.62);
    rig.head.add(bun, bow);
  }

  const emblem = createEmblem();
  const y = 0.87;
  emblem.group.position.set(0, y, bodyFront(0, y) + 0.058);
  emblem.group.rotation.x = -0.03;
  rig.body.add(emblem.group);
  return { ...rig, emblem };
}
