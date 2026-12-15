import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createDoorMaterial, type DoorUniforms } from './DoorMaterial';
import { PortalEffect } from './PortalEffect';

const HALF = 1;
const STRAIGHT = 1.85;
const ARCH = 0.82;
export const DOOR_HEIGHT = STRAIGHT + ARCH;
export const DOOR_OPEN = THREE.MathUtils.degToRad(112);

/** An upright arch, grown or shrunk by `inset` on every side. */
function archPoints(inset: number, bottom = 0): THREE.Vector2[] {
  const half = HALF - inset;
  const points = [new THREE.Vector2(half, bottom)];
  for (let i = 0; i <= 40; i++) {
    const angle = (i / 40) * Math.PI;
    points.push(new THREE.Vector2(Math.cos(angle) * half, STRAIGHT + Math.sin(angle) * (ARCH - inset)));
  }
  points.push(new THREE.Vector2(-half, bottom));
  return points;
}

/** An original arched timber door. Its front faces +z and its hinge is on the left. */
export class AnywhereDoor {
  readonly group = new THREE.Group();
  readonly portal: PortalEffect;
  /** Tween these from scenes. */
  readonly state = { reveal: 0, angle: 0, glow: 0, light: 0 };

  private readonly uniforms: DoorUniforms = { uReveal: { value: 0 } };
  private readonly visuals = new THREE.Group();
  private readonly hinge = new THREE.Group();
  private readonly trim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly lamp = new THREE.PointLight(0xffd9a8, 0, 9);

  constructor() {
    const frameWood = createDoorMaterial(this.uniforms, { color: 0x8a5a38, roughness: 0.72, grain: true });
    const leafWood = createDoorMaterial(this.uniforms, { color: 0xc48a5a, roughness: 0.62, grain: true });
    const brass = createDoorMaterial(this.uniforms, { color: 0xe9bd62, roughness: 0.28, metalness: 0.35, grain: false });
    const bevel = { bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 };

    const surround = new THREE.Shape(archPoints(-0.2, -0.06));
    surround.holes.push(new THREE.Path(archPoints(0.02, 0)));
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(surround, { depth: 0.26, ...bevel }).translate(0, 0, -0.2),
      frameWood,
    );

    // The leaf turns around its left edge, so its geometry starts at the hinge.
    const leaf = new THREE.Mesh(
      mergeGeometries([
        new THREE.ExtrudeGeometry(new THREE.Shape(archPoints(0.05, 0.03)), { depth: 0.06, ...bevel }),
        ...[-1, 1].map((side) =>
          new THREE.ExtrudeGeometry(
            new THREE.Shape([
              new THREE.Vector2(side * 0.42 - 0.3, 0.25), new THREE.Vector2(side * 0.42 + 0.3, 0.25),
              new THREE.Vector2(side * 0.42 + 0.3, 0.95), new THREE.Vector2(side * 0.42 - 0.3, 0.95),
            ]),
            { depth: 0.025, ...bevel },
          ).translate(0, 0, 0.07),
        ),
        this.heartRelief(),
      ]).translate(HALF, 0, 0),
      leafWood,
    );
    const metal = new THREE.Mesh(
      mergeGeometries([
        new THREE.SphereGeometry(0.06, 24, 16).translate(1.78, 1.08, 0.19),
        new THREE.CylinderGeometry(0.022, 0.03, 0.12, 16).rotateX(Math.PI / 2).translate(1.78, 1.08, 0.12),
        new THREE.CylinderGeometry(0.075, 0.075, 0.016, 24).rotateX(Math.PI / 2).translate(1.78, 1.08, 0.088),
        ...[0.45, 1.65].flatMap((y) => [
          new THREE.BoxGeometry(0.34, 0.05, 0.016).translate(0.2, y, 0.088),
          new THREE.CylinderGeometry(0.03, 0.03, 0.17, 14).translate(0.02, y, 0.09),
        ]),
      ]),
      brass,
    );
    this.hinge.position.set(-HALF, 0, 0);
    this.hinge.add(leaf, metal);

    const outline = new THREE.CatmullRomCurve3(
      archPoints(-0.02, 0.02).map((p) => new THREE.Vector3(p.x, p.y, 0.09)),
      false,
      'catmullrom',
      0.05,
    );
    this.trim = new THREE.Mesh(
      new THREE.TubeGeometry(outline, 160, 0.014, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, toneMapped: false }),
    );

    this.portal = new PortalEffect(
      new THREE.ShapeGeometry(new THREE.Shape(archPoints(0.01))).translate(0, 0, -0.08),
      HALF * 2,
      DOOR_HEIGHT,
    );
    this.lamp.position.set(0, 2.5, 0.75);
    for (const mesh of [frame, leaf, metal]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    this.visuals.add(frame, this.hinge, this.trim, this.portal.mesh);
    // The lamp stays in the scene: changing the number of lights recompiles every material.
    this.group.add(this.visuals, this.lamp);
    this.update(0);
  }

  private heartRelief(): THREE.BufferGeometry {
    const points = Array.from({ length: 60 }, (_, i) => {
      const t = (i / 60) * Math.PI * 2;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return new THREE.Vector2((16 * Math.sin(t) ** 3 * 0.34) / 17, 1.72 + (y * 0.34) / 17);
    });
    return new THREE.ExtrudeGeometry(new THREE.Shape(points), {
      depth: 0.03, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4,
    }).translate(0, 0, 0.07);
  }

  get portalVisible(): boolean {
    return this.visuals.visible && this.portal.mesh.visible;
  }

  /** Where someone holding the handle stands, in the door's own space, for a door angle. */
  holderAt(angle: number): { x: number; z: number; yaw: number } {
    const reach = 1.5;
    const gap = 0.98;
    return {
      x: -HALF + Math.cos(angle) * reach - Math.sin(angle) * gap,
      z: Math.sin(angle) * reach + Math.cos(angle) * gap,
      yaw: Math.PI - angle,
    };
  }

  reset(): void {
    Object.assign(this.state, { reveal: 0, angle: 0, glow: 0, light: 0 });
    this.update(0);
  }

  update(elapsed: number): void {
    const { reveal, angle, glow, light } = this.state;
    this.visuals.visible = reveal > 0 || glow > 0;
    this.uniforms.uReveal.value = reveal;
    this.hinge.rotation.y = -angle;
    this.trim.material.opacity = glow * (0.8 + 0.2 * Math.sin(elapsed * 2.2));
    this.trim.visible = glow > 0.01;
    this.lamp.intensity = glow * 3 + Math.min(1, angle) * reveal * 3;
    const { uniforms } = this.portal.mesh.material;
    uniforms.uTime!.value = elapsed;
    uniforms.uLight!.value = light;
    uniforms.uOpacity!.value = reveal;
    this.portal.mesh.visible = angle > 0.001 && reveal > 0.01;
  }
}
