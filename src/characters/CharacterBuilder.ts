import * as THREE from 'three';
import type { MascotPalette } from './CharacterMaterials';
import type { CharacterRig } from './CharacterRig';
import { createBodyGeometry, createLimbGeometry, LEG_LENGTH, px, py } from './CharacterShape';
import { createFace, faceClearing } from './FaceBuilder';
import { createFur, type FurOptions } from './FurSystem';
import { bendWithHead, createBentDepthMaterial, NECK } from './HeadBend';

const ARM_LENGTH = px(246);
const ARM_RADII = [[0, 0], [0.02, px(24)], [0.14, px(44)], [0.38, px(46)], [0.68, px(44)], [0.88, px(37)], [0.98, px(18)], [1, 0]] as const;
const LEG_RADII = [[0, 0], [0.02, px(30)], [0.2, px(52)], [0.55, px(52)], [0.88, px(53)], [0.975, px(48)], [1, px(38)], [1, 0]] as const;

/** A solid core, which casts the shadow, wrapped in fur. */
export function createFurryPart(geometry: THREE.BufferGeometry, fur: FurOptions): THREE.Group {
  const { head } = fur;
  const core = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: fur.rootColor }));
  if (head) {
    core.material.onBeforeCompile = (shader) => bendWithHead(shader, head);
    core.material.customProgramCacheKey = () => 'bent-core';
    core.customDepthMaterial = createBentDepthMaterial(head);
  }
  core.castShadow = true;
  core.receiveShadow = true;
  const part = new THREE.Group();
  part.add(core, createFur(geometry, fur));
  return part;
}

export function buildMascot(palette: MascotPalette, furLayers: number): CharacterRig {
  const fur: FurOptions = {
    color: palette.fur,
    rootColor: palette.furRoot,
    rimColor: palette.furRim,
    layers: furLayers,
    length: 0.056,
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  const headBend = { value: new THREE.Matrix4() };

  // The head group turns around the neck; its children keep body coordinates.
  const head = new THREE.Group();
  const face = createFace(palette);
  head.add(face.group);
  head.matrixAutoUpdate = false;
  root.add(body);
  body.add(createFurryPart(createBodyGeometry(), { ...fur, clearFace: faceClearing, head: headBend }), head);

  const limb = (
    parent: THREE.Group,
    geometry: THREE.BufferGeometry,
    position: [number, number, number],
  ): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(...position);
    pivot.add(createFurryPart(geometry, { ...fur, length: 0.048 }));
    parent.add(pivot);
    return pivot;
  };
  const arm = (side: number) =>
    limb(body, createLimbGeometry(ARM_RADII, ARM_LENGTH, 0.92), [side * px(122), py(622), 0.07]);
  const leg = (side: number) =>
    limb(root, createLimbGeometry(LEG_RADII, LEG_LENGTH), [side * px(76), LEG_LENGTH, 0]);

  return {
    root,
    body,
    head,
    headBend,
    face,
    leftArm: arm(-1),
    rightArm: arm(1),
    leftLeg: leg(-1),
    rightLeg: leg(1),
  };
}

const rotation = new THREE.Matrix4();
const euler = new THREE.Euler();

/** Turns the head around the neck: the attached parts and the body mesh together. */
export function turnHead(rig: CharacterRig, yaw: number, nod: number, tilt: number): void {
  const matrix = rig.headBend.value;
  matrix.makeTranslation(0, NECK, 0);
  matrix.multiply(rotation.makeRotationFromEuler(euler.set(nod, yaw, tilt, 'YXZ')));
  matrix.multiply(rotation.makeTranslation(0, -NECK, 0));
  rig.head.matrix.copy(matrix);
  rig.head.matrixWorldNeedsUpdate = true;
}
