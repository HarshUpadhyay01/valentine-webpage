import * as THREE from 'three';
import type { Stagehand } from '../cinematics/Stagehand';
import { turnHead } from './CharacterBuilder';
import type { CharacterRig } from './CharacterRig';
import { LEG_LENGTH } from './CharacterShape';

const ARM_REST = 0.31;

/** Everything that can be animated about a mascot. Scenes tween these numbers only. */
const neutralPose = {
  /** Arm angles in radians: `Out` away from the body, `Fwd` towards the front. */
  leftOut: ARM_REST,
  leftFwd: 0,
  rightOut: ARM_REST,
  rightFwd: 0,
  /** Forward bow of the whole body, and sideways lean. */
  bow: 0,
  lean: 0,
  hop: 0,
  /** Head angles: turn to the side, nod down, tilt to the shoulder. */
  look: 0,
  nod: 0,
  tilt: 0,
  /** Face. `joy` above 0.5 turns the eyes into happy arcs. */
  eyes: 1,
  joy: 0,
  smile: 1,
  /** 1 while speaking. */
  talk: 0,
  /** 0 standing, 1 seated on the ground. */
  sit: 0,
  /** How freely the arms swing while walking. */
  swing: 1,
};
export type Pose = typeof neutralPose;

/** How a line is said or heard. */
export type Feeling = 'calm' | 'shy' | 'sorry' | 'happy' | 'curious' | 'tender';

const feelings: Record<Feeling, Pick<Pose, 'nod' | 'tilt' | 'eyes' | 'joy' | 'smile' | 'bow'>> = {
  calm: { nod: 0, tilt: 0, eyes: 1, joy: 0, smile: 1, bow: 0 },
  shy: { nod: 0.14, tilt: 0.1, eyes: 0.88, joy: 0, smile: 0.7, bow: 0.02 },
  sorry: { nod: 0.24, tilt: -0.05, eyes: 0.74, joy: 0, smile: -0.55, bow: 0.06 },
  happy: { nod: -0.08, tilt: 0.09, eyes: 1, joy: 1, smile: 1, bow: 0 },
  curious: { nod: -0.03, tilt: -0.17, eyes: 1.08, joy: 0, smile: 0.5, bow: 0.03 },
  tender: { nod: 0.06, tilt: 0.12, eyes: 0.95, joy: 0, smile: 1, bow: 0.02 },
};

/** Distance covered by one full walk cycle, matched to the leg swing so feet do not slide. */
const STRIDE = 0.86;

export class CharacterController {
  readonly pose: Pose = { ...neutralPose };
  /** Objects added here are held in front of the chest. */
  readonly hands = new THREE.Group();
  /** Height of the ground in the current scene. */
  groundAt: (x: number, z: number) => number = () => 0;
  onStep: () => void = () => {};

  private readonly last = new THREE.Vector2();
  private phase = 0;
  private walk = 0;

  constructor(
    readonly rig: CharacterRig,
    private readonly act: Stagehand,
    private readonly idlePhase: number,
  ) {
    this.hands.position.set(0, 0.88, 0.76);
    rig.body.add(this.hands);
    rig.root.rotation.order = 'YXZ';
  }

  get position(): THREE.Vector3 {
    return this.rig.root.position;
  }

  /** World position just above the head, where a speech bubble points. */
  crown(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.position).setY(this.position.y + 2.2 - this.pose.sit * 0.17 + this.pose.hop);
  }

  place(x: number, z: number, yaw: number): void {
    this.position.set(x, this.groundAt(x, z), z);
    this.rig.root.rotation.y = yaw;
    this.last.set(x, z);
  }

  reset(): void {
    Object.assign(this.pose, neutralPose);
    this.phase = 0;
    this.walk = 0;
    this.rig.root.visible = true;
  }

  to(pose: Partial<Pose>, duration = 0.8, ease = 'sine.inOut'): Promise<void> {
    return this.act.to(this.pose, { ...pose, duration, ease });
  }

  feel(feeling: Feeling, duration = 0.6): Promise<void> {
    return this.to(feelings[feeling], duration);
  }

  /** Returns arms, body and face to rest, still looking the same way. */
  relax(duration = 0.8): Promise<void> {
    const { sit, hop, look, talk, ...rest } = neutralPose;
    return this.to(rest, duration);
  }

  /** A small nod: "I'm listening". */
  async nod(): Promise<void> {
    const { nod } = this.pose;
    await this.to({ nod: nod + 0.13 }, 0.22);
    await this.to({ nod }, 0.32);
  }

  /** Turns by the shortest way. A yaw of 0 faces the camera. */
  turn(yaw: number, duration = 0.8): Promise<void> {
    const { rotation } = this.rig.root;
    const delta = Math.atan2(Math.sin(yaw - rotation.y), Math.cos(yaw - rotation.y));
    return this.act.to(rotation, { y: rotation.y + delta, duration });
  }

  /** Turns the head, within reason, towards a point. */
  lookAt(point: THREE.Vector3, duration = 0.7): Promise<void> {
    const angle = Math.atan2(point.x - this.position.x, point.z - this.position.z) - this.rig.root.rotation.y;
    const look = THREE.MathUtils.clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -0.68, 0.68);
    return this.to({ look }, duration);
  }

  /** Walks a smooth path through [x, z] points, facing the direction of travel. */
  walkTo(points: readonly (readonly [number, number])[], duration: number, ease = 'sine.inOut'): Promise<void> {
    const { root } = this.rig;
    const start = new THREE.Vector3(root.position.x, 0, root.position.z);
    const path = new THREE.CatmullRomCurve3([start, ...points.map(([x, z]) => new THREE.Vector3(x, 0, z))]);
    const startYaw = root.rotation.y;
    const point = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const travel = { t: 0 };
    return this.act.to(travel, {
      t: 1,
      duration,
      ease,
      onUpdate: () => {
        path.getPointAt(travel.t, point);
        path.getTangentAt(travel.t, tangent);
        root.position.set(point.x, this.groundAt(point.x, point.z), point.z);
        const yaw = Math.atan2(tangent.x, tangent.z);
        const delta = Math.atan2(Math.sin(yaw - startYaw), Math.cos(yaw - startYaw));
        root.rotation.y = startYaw + delta * Math.min(1, travel.t * 6);
      },
    });
  }

  async wave(): Promise<void> {
    await this.to({ rightOut: 2.5, rightFwd: -0.25, lean: 0.05, tilt: 0.14, joy: 1 }, 0.5);
    for (let i = 0; i < 3; i++) {
      await this.to({ rightOut: 2.15 }, 0.18);
      await this.to({ rightOut: 2.6 }, 0.18);
    }
    await this.relax(0.6);
  }

  async hop(times = 2): Promise<void> {
    for (let i = 0; i < times; i++) {
      await this.to({ hop: 0.18 }, 0.18, 'sine.out');
      await this.to({ hop: 0 }, 0.18, 'sine.in');
    }
  }

  /** Little hands held together in front. */
  holdHands(duration = 0.9): Promise<void> {
    return this.to({ leftOut: -0.22, rightOut: -0.22, leftFwd: 0.75, rightFwd: 0.75 }, duration);
  }

  /** Both arms forward: offering, reaching or holding. */
  reach(forward = 1.25, duration = 0.9): Promise<void> {
    return this.to({ leftOut: -0.3, rightOut: -0.3, leftFwd: forward, rightFwd: forward, bow: 0.04 }, duration);
  }

  /** The only place that writes to the rig's limbs, head and face. */
  update(elapsed: number, delta: number): void {
    const { rig, pose } = this;
    const { x, z } = rig.root.position;
    const distance = Math.min(0.2, Math.hypot(x - this.last.x, z - this.last.y));
    this.last.set(x, z);

    const before = Math.floor(this.phase / Math.PI);
    this.phase += (distance / STRIDE) * Math.PI * 2;
    if (Math.floor(this.phase / Math.PI) !== before) this.onStep();
    const moving = delta > 0 && distance / delta > 0.15 ? 1 : 0;
    this.walk += (moving - this.walk) * Math.min(1, delta * 9);

    const swing = Math.sin(this.phase) * 0.55 * this.walk;
    const time = elapsed + this.idlePhase;
    const breath = Math.sin(time * 1.7);
    const sway = Math.sin(time * 0.75 + this.idlePhase);
    const { talk } = pose;
    const chatter = Math.sin(time * 6.1) * talk;
    // Landing and take-off squash the plush a little.
    const squash = pose.hop * 0.35 + Math.abs(Math.cos(this.phase)) * 0.03 * this.walk;

    rig.body.scale.set(1 + breath * 0.007 - squash * 0.5, 1 + breath * 0.01 + squash + chatter * 0.006, 1 + breath * 0.009 - squash * 0.5);
    rig.body.rotation.set(pose.bow, 0, pose.lean + sway * 0.012 + Math.sin(this.phase) * 0.045 * this.walk);
    rig.body.position.y = pose.hop - 0.17 * pose.sit + Math.abs(Math.cos(this.phase)) * 0.035 * this.walk;

    turnHead(
      rig,
      pose.look + Math.sin(time * 0.53 + this.idlePhase) * 0.03,
      pose.nod + Math.sin(time * 4.3) * 0.035 * talk + breath * 0.008,
      pose.tilt + sway * 0.022 + Math.sin(time * 2.9) * 0.03 * talk,
    );

    rig.leftLeg.rotation.x = swing - pose.sit * 1.5;
    rig.rightLeg.rotation.x = -swing - pose.sit * 1.5;
    for (const leg of [rig.leftLeg, rig.rightLeg]) {
      leg.position.y = LEG_LENGTH - 0.22 * pose.sit + pose.hop;
      leg.position.z = 0.22 * pose.sit;
    }

    const armSwing = swing * 0.9 * pose.swing;
    const gesture = Math.sin(time * 3.4) * 0.07 * talk;
    rig.leftArm.rotation.set(-pose.leftFwd - armSwing - gesture, 0, -pose.leftOut - breath * 0.02);
    rig.rightArm.rotation.set(-pose.rightFwd + armSwing + gesture, 0, pose.rightOut + breath * 0.02);

    const cycle = time % 4.3;
    const blink = cycle < 0.16 ? Math.sin((cycle / 0.16) * Math.PI) : 0;
    const syllable = Math.abs(Math.sin(time * 9.5)) * (0.6 + 0.4 * Math.sin(time * 3.7));
    rig.face.express({ eyes: pose.eyes * (1 - blink), joy: pose.joy, smile: pose.smile, mouth: talk * syllable });
  }
}
