import { choices, dialogue } from '../storytelling/DialogueContent';
import { DOOR_OPEN } from '../props/door/AnywhereDoor';
import type { SceneBeats } from './StoryContext';

/** The door stands behind the mascots, facing the audience. */
export const STAGE_DOOR = { x: 0, z: -2.6 };

export const doorScene: SceneBeats<
  'doorMaterialising' | 'doorInvitation' | 'doorOpening' | 'enteringDoor'
> = ({ act, camera, uppu, bub, door, heart, magic, ui, talk, audio }) => ({
  async doorMaterialising() {
    audio.setMood('magic');
    audio.swell();
    void camera.move({ x: 0, y: 1.35, z: -1, around: 0, above: 0.07, width: 5.8, height: 4.7 }, 4.5);
    void uppu.walkTo([[-1.75, 0.25]], 1.6).then(() => uppu.turn(Math.PI - 0.6, 1.2));
    void bub.walkTo([[1.75, 0.25]], 1.6).then(() => bub.turn(-Math.PI + 0.75, 1.2));
    await act.to(magic.state, { travel: 1, duration: 4.4, ease: 'none' });
    await act.to(door.state, { glow: 1, duration: 1 });
    void act.to(magic.state, { opacity: 0.35, duration: 3 });
    await act.to(door.state, { reveal: 1, duration: 3, ease: 'none' });
    void act.to(heart, { glow: 0.45, duration: 2 });
    await act.wait(0.9);
    return 'BEAT_COMPLETED';
  },

  async doorInvitation() {
    void bub.turn(-0.75, 1);
    await uppu.turn(0.75, 1);
    // The door stays in view between them.
    const shot = { x: 0, y: 1.5, z: -0.6, around: 0.06, above: 0.04, width: 5.8, height: 4.1 };
    await talk.play(dialogue.door, { shot });
    return talk.ask(dialogue.doorQuestion, choices.door, { shot });
  },

  async doorOpening() {
    void bub.hop(1).then(() => bub.walkTo([[2.35, -0.5]], 1.2)).then(() => bub.turn(-Math.PI + 1.15, 0.9));
    void camera.move({ x: 0, y: 1.3, z: -1.6, around: 0.03, above: 0.08, width: 6.6, height: 4.3 }, 3.4);

    const handle = door.holderAt(0);
    await uppu.walkTo([[-0.6, -0.5], [STAGE_DOOR.x + handle.x, STAGE_DOOR.z + handle.z]], 2.2);
    await uppu.turn(handle.yaw, 0.5);
    await uppu.to({ rightOut: -0.1, rightFwd: 1.5 }, 0.6);
    audio.creak();

    // Uppu walks backwards with the handle, so hand and door always move together.
    door.state.light = 1;
    void act.to(door.state, { light: 0.06, duration: 3.2 });
    await act.to(door.state, {
      angle: DOOR_OPEN,
      duration: 3,
      onUpdate: () => {
        const { x, z, yaw } = door.holderAt(door.state.angle);
        uppu.position.set(STAGE_DOOR.x + x, 0, STAGE_DOOR.z + z);
        uppu.rig.root.rotation.y = yaw;
      },
    });
    await act.wait(0.6);
    return 'BEAT_COMPLETED';
  },

  async enteringDoor() {
    const inside = STAGE_DOOR.z - 1.4;
    // He invites her to go first.
    void uppu.to({ leftOut: 1.1, leftFwd: 0.5, rightOut: 0.2, rightFwd: 1.2, bow: 0.1 }, 0.8);
    await talk.say(dialogue.afterYou, { shot: { x: -0.4, y: 1.5, z: -1.4, around: -0.36, above: 0.05, width: 6, height: 4.2 } });
    void camera.move({ x: 0, y: 1.25, z: STAGE_DOOR.z, around: 0.06, above: 0.06, width: 3.4, height: 3.9 }, 4);
    await act.wait(0.7);
    await bub.walkTo([[1.2, -0.9], [0.15, STAGE_DOOR.z + 0.7], [0, STAGE_DOOR.z], [0, inside]], 3.6);
    void uppu.relax(0.7);
    const pull = uppu.walkTo([[-2.2, -0.2], [-1.1, 0.2], [0, STAGE_DOOR.z + 0.9], [0, inside]], 3.6);
    await act.wait(1.7);
    audio.whoosh();
    void camera.move({ y: 1.35, around: 0, above: 0.01, width: 0.7, height: 0.8 }, 2.6, 'sine.in');
    void act.to(door.state, { light: 1, duration: 2.4, ease: 'power2.in' });
    await act.wait(1.5);
    await ui.flash('#fffaf2', 1, 1);
    await pull;
    return 'BEAT_COMPLETED';
  },
});
