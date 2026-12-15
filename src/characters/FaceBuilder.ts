import * as THREE from 'three';
import type { MascotPalette } from './CharacterMaterials';
import { bodyFront, px, py } from './CharacterShape';

const CENTRE_Y = py(518);
const HALF_WIDTH = px(114);
const HALF_HEIGHT = px(82);
const EXPONENT = 2.8;
const EYE_RADIUS = px(15.5);
const EYE_DEPTH = 0.34;

export const faceClearing = new THREE.Vector3(CENTRE_Y, HALF_WIDTH * 0.95, HALF_HEIGHT * 0.94);

const surface = (x: number, y: number, lift: number): THREE.Vector3 =>
  new THREE.Vector3(x, y, bodyFront(x, y) + lift);

/** The pale panel follows the head's curve and tucks under the fur at its edge. */
function createPanel(palette: MascotPalette): THREE.Mesh {
  const rings = 40;
  const segments = 128;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const face = new THREE.Color(palette.face);
  const blush = new THREE.Color(palette.blush);
  const shade = new THREE.Color(palette.furRoot);
  const color = new THREE.Color();

  const push = (x: number, y: number, r: number) => {
    // Little cheek pads catch the light and make the face feel soft.
    const pad = Math.hypot((Math.abs(x) - px(64)) / px(34), (y - py(548)) / px(26));
    const cheekLift = 0.012 * Math.exp(-pad * pad);
    positions.push(...surface(x, y, 0.02 * (1 - r ** 6) + 0.002 + cheekLift).toArray());
    const rosy = Math.hypot((Math.abs(x) - px(70)) / px(25), (y - py(548)) / px(18));
    color.copy(face).lerp(blush, 0.72 * Math.exp(-(rosy ** 2.2)));
    color.lerp(shade, 0.55 * THREE.MathUtils.smoothstep(r, 0.84, 1)); // shade cast by the fur rim
    colors.push(color.r, color.g, color.b);
  };
  const superellipse = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / EXPONENT);

  push(0, CENTRE_Y, 0);
  for (let ring = 1; ring <= rings; ring++) {
    const r = ring / rings;
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      push(
        superellipse(Math.cos(angle)) * HALF_WIDTH * 1.03 * r,
        CENTRE_Y + superellipse(Math.sin(angle)) * HALF_HEIGHT * 1.03 * r,
        r,
      );
      const a = 1 + (ring - 1) * segments + s;
      const b = 1 + (ring - 1) * segments + ((s + 1) % segments);
      if (ring === 1) index.push(0, a, b);
      if (ring < rings) index.push(a, a + segments, b, b, a + segments, b + segments);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const panel = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffb48c, emissiveIntensity: 0.16 }),
  );
  panel.receiveShadow = true;
  return panel;
}

/** A deep, glossy eye: dark centre, a warm glow low in the iris and two catchlights. */
function createEye(): THREE.Group {
  const ball = new THREE.SphereGeometry(EYE_RADIUS, 48, 32);
  const position = ball.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / EYE_RADIUS;
    const y = position.getY(i) / EYE_RADIUS;
    const glow = Math.exp(-(((y + 0.55) / 0.36) ** 2) - (x / 0.62) ** 2);
    color.set(0x0a0607).lerp(new THREE.Color(0x7a3f2e), glow * 0.75).toArray(colors, i * 3);
  }
  ball.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const light = (x: number, y: number, size: number) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(EYE_RADIUS * size, 16, 12), glint);
    mesh.position.set(EYE_RADIUS * x, EYE_RADIUS * y, EYE_RADIUS * EYE_DEPTH * Math.sqrt(1 - x * x - y * y));
    mesh.scale.z = 0.4;
    return mesh;
  };
  const eyeball = new THREE.Mesh(
    ball,
    new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 }),
  );
  eyeball.scale.set(1, 1.08, EYE_DEPTH);
  return new THREE.Group().add(eyeball, light(0.3, 0.42, 0.27), light(-0.34, -0.3, 0.12));
}

export interface Expression {
  /** 0 closed, 1 open. */
  eyes: number;
  /** 1 turns the eyes into happy arcs. */
  joy: number;
  /** 1 is a smile, 0 is flat, negative is a little frown. */
  smile: number;
  /** 0 is a closed mouth, 1 is wide open. */
  mouth: number;
}

export interface Face {
  group: THREE.Group;
  express(expression: Expression): void;
}

export function createFace(palette: MascotPalette): Face {
  const group = new THREE.Group();
  group.add(createPanel(palette));
  const ink = new THREE.MeshStandardMaterial({ color: 0x1d0f10, roughness: 0.35 });

  const eyes: THREE.Group[] = [];
  const arcs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = createEye();
    eye.position.copy(surface(side * px(58), py(518), 0.013));
    eye.rotation.y = side * 0.32; // follows the curve of the face
    const arc = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 9 }, (_, i) => {
            const t = (i / 8) * 2 - 1;
            return surface(side * px(58) + t * px(16), py(513) - t * t * px(12), 0.026);
          }),
        ),
        24,
        px(2.5),
        10,
      ),
      ink,
    );
    eyes.push(eye);
    arcs.push(arc);
    group.add(eye, arc);
  }

  // The mouth line bends between a smile and a frown as a morph target.
  const mouthLine = (curve: number) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        Array.from({ length: 11 }, (_, i) => {
          const t = (i / 10) * 2 - 1;
          return surface(t * px(15), py(552) + (t * t - 0.5) * px(9) * curve, 0.023);
        }),
      ),
      28,
      px(2),
      10,
    );
  const lineGeometry = mouthLine(1);
  lineGeometry.morphAttributes.position = [mouthLine(-1).getAttribute('position') as THREE.BufferAttribute];
  const line = new THREE.Mesh(lineGeometry, ink);

  const open = new THREE.Group();
  open.position.copy(surface(0, py(553), 0.0185));
  const cavity = new THREE.Mesh(
    new THREE.SphereGeometry(px(11), 32, 20),
    new THREE.MeshStandardMaterial({ color: 0x6d1f2b, roughness: 0.5 }),
  );
  cavity.scale.z = 0.22;
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(px(7), 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xff8390, roughness: 0.45 }),
  );
  tongue.position.set(0, -px(5), px(1));
  tongue.scale.set(1, 0.6, 0.3);
  open.add(cavity, tongue);
  group.add(line, open);

  return {
    group,
    express({ eyes: lids, joy, smile, mouth }) {
      const happy = joy > 0.5;
      for (const eye of eyes) {
        eye.visible = !happy;
        eye.scale.y = Math.max(0.07, lids);
      }
      for (const arc of arcs) arc.visible = happy;
      line.morphTargetInfluences![0] = (1 - smile) / 2;
      line.visible = mouth < 0.12;
      open.visible = !line.visible;
      open.scale.set(0.75 + mouth * 0.3, 0.25 + mouth * 0.85, 1);
    },
  };
}
