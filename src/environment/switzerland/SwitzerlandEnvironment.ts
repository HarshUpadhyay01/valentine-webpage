import * as THREE from 'three';
import type { QualitySettings } from '../../core/QualityManager';
import { createMountains, createSky } from './Backdrop';
import { HAZE, HERO } from './framing';
import { createGrass, type Clearing } from './Grass';
import { createHeartTree } from './HeartTree';
import { createHill, hillHeight } from './Hill';
import { createDaisies, createFallenPetals, createFlyingPetals, createPoppies } from './Petals';
import { createBoulders, createFence, createFrameRocks, FRAME_DISTANCE } from './Props';
import { windTime } from './wind';

/** Our Switzerland: the red heart tree on its hill, rebuilt from switzerland-environment-reference.jpg. */
export class SwitzerlandEnvironment {
  readonly group = new THREE.Group();
  readonly fog = new THREE.Fog(HAZE, 13, 112);
  private readonly frameRocks = createFrameRocks();

  constructor(quality: QualitySettings, clearing: Clearing) {
    const tree = createHeartTree(quality.leaves);
    tree.position.y = hillHeight(0, 0);

    const rocks = this.frameRocks.group;
    rocks.position.copy(HERO.position);
    rocks.position.y += Math.tan(HERO.pitch) * FRAME_DISTANCE;
    rocks.position.z -= FRAME_DISTANCE;

    this.group.add(
      createSky(),
      createMountains(),
      createHill(),
      createGrass(quality.grassTufts, clearing),
      tree,
      createFence(),
      createBoulders(),
      createPoppies(90),
      createDaisies(260),
      createFallenPetals(700),
      createFlyingPetals(quality.petals),
      rocks,
      ...this.createLights(quality.shadowMapSize),
    );
  }

  private createLights(shadowMapSize: number): THREE.Object3D[] {
    const sun = new THREE.DirectionalLight(0xffeed2, 2.7);
    sun.position.set(17, 27, 15);
    sun.target.position.set(0, 4, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 1, far: 70 });
    sun.shadow.normalBias = 0.03;
    sun.shadow.bias = -0.0004;
    sun.shadow.intensity = 0.75;
    return [sun, sun.target, new THREE.HemisphereLight(0xe6eff6, 0x8f8a6c, 2.3)];
  }

  /** The rocks only belong to the last frame, so earlier shots hide them. */
  showFrameRocks(visible: boolean): void {
    this.frameRocks.group.visible = visible;
  }

  /** `halfWidth` is half the visible width at FRAME_DISTANCE from the final camera. */
  fitFrame(halfWidth: number): void {
    this.frameRocks.fit(halfWidth);
  }

  /** `finalShot` runs from 0 to 1 as the camera settles into the last frame. */
  update(elapsed: number, finalShot: number): void {
    this.frameRocks.part(1 - finalShot);
    windTime.value = elapsed;
  }
}
