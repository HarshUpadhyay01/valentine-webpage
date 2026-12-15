import type * as THREE from 'three';
import type { Face } from './FaceBuilder';
import type { HeadUniform } from './HeadBend';

/** Named pivots shared by both mascots. "Left" and "right" are as the viewer sees them. */
export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  /** Carries everything attached to the head. The body mesh bends to match it. */
  head: THREE.Group;
  headBend: HeadUniform;
  face: Face;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}
