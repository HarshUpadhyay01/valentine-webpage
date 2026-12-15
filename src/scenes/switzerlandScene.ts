import { hillHeight } from '../environment/switzerland/Hill';
import { dialogue } from '../storytelling/DialogueContent';
import { SEAT, type SceneBeats } from './StoryContext';

/** The door stands at the foot of the slope and opens towards the tree. */
export const HILL_DOOR = { x: -0.5, z: 16.6, yaw: Math.PI - 0.42 };

/** A point in front of the door: `out` steps from it, `side` to the walker's right. */
export function fromDoor(out: number, side: number): [number, number] {
  const [fx, fz] = [Math.sin(HILL_DOOR.yaw), Math.cos(HILL_DOOR.yaw)];
  return [HILL_DOOR.x + fx * out - fz * side, HILL_DOOR.z + fz * out + fx * side];
}

const WALK = 8.5;

export const switzerlandScene: SceneBeats<
  'switzerlandReveal' | 'walkingTogether' | 'treeApproach'
> = ({ act, camera, uppu, bub, door, magic, ui, talk, audio, enterWorld }) => ({
  async switzerlandReveal() {
    enterWorld('hill');
    magic.state.opacity = 0;
    Object.assign(door.state, { light: 1, glow: 1 });
    uppu.place(...fromDoor(0.1, 0), HILL_DOOR.yaw);
    bub.place(...fromDoor(0.1, 0), HILL_DOOR.yaw);
    uppu.rig.root.visible = false;
    bub.rig.root.visible = false;
    audio.setMood('hill');

    // High over the hill first, with the heart tree as the hero.
    camera.cut({ x: 0, y: 10.2, z: 0, around: 0.5, above: 0.2, width: 17, height: 15, lens: 0.6 });
    void ui.flash('#fffaf2', 0, 2.6);
    void camera.move({ x: 0.2, y: 8.6, around: 0.2, above: 0.13, width: 15, height: 13.5 }, 5, 'sine.out');
    await act.wait(4.2);

    // Then low in the grass, facing the door as they step out side by side.
    const ground = hillHeight(...fromDoor(2, 0));
    const [x, z] = fromDoor(1.7, 0);
    const welcome = { x, y: ground + 1.5, z, around: HILL_DOOR.yaw - 0.3, above: 0.06, width: 5.4, height: 4.2, lens: 0 };
    camera.cut({ ...welcome, width: 6.6, height: 5.2 });
    void camera.follow(welcome, 5);
    bub.rig.root.visible = true;
    void bub.walkTo([fromDoor(1.2, 0.2), fromDoor(2.3, 0.95)], 2.6);
    await act.wait(1.6);
    uppu.rig.root.visible = true;
    await uppu.walkTo([fromDoor(1.2, -0.2), fromDoor(2.3, -0.95)], 2.6);
    void bub.turn(HILL_DOOR.yaw + 0.3, 0.8);
    await uppu.turn(HILL_DOOR.yaw - 0.3, 0.8);
    await talk.play(dialogue.arrival, { shot: false });
    return 'BEAT_COMPLETED';
  },

  async walkingTogether() {
    for (const mascot of [uppu, bub]) void mascot.to({ look: 0, nod: 0, tilt: 0, joy: 0, talk: 0, bow: 0 }, 0.8);
    void act.to(door.state, { light: 1, glow: 0, duration: 2.5 });
    void act.to(door.state, { reveal: 0, duration: 3, ease: 'none' });
    const middle = hillHeight(1.4, 11);
    void camera
      .move({ x: 1.5, y: middle + 1.5, z: 11, around: 2.2, above: 0.16, width: 5.2, height: 4.3 }, WALK / 2, 'sine.in')
      .then(() =>
        camera.move(
          { x: SEAT.x, y: hillHeight(SEAT.x, SEAT.z) + 1.5, z: SEAT.z + 0.4, around: 2.45, above: 0.12, width: 5, height: 4.2 },
          WALK / 2,
          'sine.out',
        ),
      );
    await Promise.all([
      uppu.walkTo([[0.5, 12.4], [1.8, 9.2], [SEAT.x - SEAT.gap / 2, SEAT.z]], WALK),
      bub.walkTo([[2.1, 12.9], [3.4, 9.6], [SEAT.x + SEAT.gap / 2, SEAT.z]], WALK),
    ]);
    return 'BEAT_COMPLETED';
  },

  async treeApproach() {
    const ground = hillHeight(SEAT.x, SEAT.z);
    void camera.move({ x: SEAT.x, y: ground + 1.35, z: SEAT.z, around: 0.1, above: 0.05, width: 4.6, height: 4 }, 6);
    void bub.turn(-0.16, 2.6);
    await uppu.turn(0.16, 2.6);
    await act.wait(2.8);
    return 'BEAT_COMPLETED';
  },
});
