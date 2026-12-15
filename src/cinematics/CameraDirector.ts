import gsap from 'gsap';
import * as THREE from 'three';
import type { Stagehand } from './Stagehand';

/**
 * A shot is described by what it must contain, not by where the camera is. The
 * distance is worked out from the screen shape, so framing holds in portrait too.
 */
export interface Shot {
  /** Centre of interest. */
  x: number;
  y: number;
  z: number;
  /** Camera direction around and above the subject, in radians. 0 looks along -z. */
  around: number;
  above: number;
  /** Size of the area that must stay visible at the subject. */
  width: number;
  height: number;
  /** 0 steps back to fit narrow screens, 1 stays put and widens the lens. */
  lens: number;
}

const FOV = 36;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

export class CameraDirector {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1500);
  private readonly shot: Shot = { x: 0, y: 1, z: 0, around: 0, above: 0, width: 5, height: 3, lens: 0 };
  private readonly target = new THREE.Vector3();
  private aspect = 1;
  /** Lowest allowed camera height at a point, so it never enters the ground. */
  floorAt: (x: number, z: number) => number = () => 0.15;

  constructor(
    private readonly act: Stagehand,
    private readonly reducedMotion: boolean,
    /** Dips the picture to black around a cut, used for reduced motion. */
    private readonly dip: (cut: () => void) => Promise<void>,
  ) {}

  get lens(): number {
    return this.shot.lens;
  }

  cut(shot: Partial<Shot>): void {
    gsap.killTweensOf(this.shot);
    Object.assign(this.shot, shot);
  }

  move(shot: Partial<Shot>, duration: number, ease = 'sine.inOut'): Promise<void> {
    if (!this.reducedMotion) return this.act.to(this.shot, { ...shot, duration, ease });
    // Keep the beat's timing, but replace the travel with a single soft cut.
    return Promise.all([this.dip(() => this.cut(shot)), this.act.wait(duration)]).then(() => {});
  }

  /** Small reframing during a conversation. With reduced motion it is a plain cut. */
  follow(shot: Partial<Shot>, duration: number): Promise<void> {
    if (!this.reducedMotion) return this.move(shot, duration);
    this.cut(shot);
    return Promise.resolve();
  }

  resize(aspect: number): void {
    this.aspect = aspect;
  }

  update(): void {
    const { camera, shot, target } = this;
    const fill = shot.height / 2 / TAN;
    const fit = Math.max(fill, shot.width / 2 / (TAN * this.aspect));
    const distance = THREE.MathUtils.lerp(fit, fill, shot.lens);
    const wideTan = Math.max(TAN, shot.width / 2 / fill / this.aspect);

    target.set(shot.x, shot.y, shot.z);
    camera.position.set(
      shot.x + Math.sin(shot.around) * Math.cos(shot.above) * distance,
      shot.y + Math.sin(shot.above) * distance,
      shot.z + Math.cos(shot.around) * Math.cos(shot.above) * distance,
    );
    camera.position.y = Math.max(camera.position.y, this.floorAt(camera.position.x, camera.position.z));
    camera.lookAt(target);
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(THREE.MathUtils.lerp(TAN, wideTan, shot.lens))) * 2;
    camera.aspect = this.aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
