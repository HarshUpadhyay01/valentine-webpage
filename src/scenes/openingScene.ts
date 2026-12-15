import { dialogue } from '../storytelling/DialogueContent';
import type { SceneBeats } from './StoryContext';

/** Where the two stand while they talk, half-turned to the audience. */
export const MARK = { x: 1.06, z: 0, yaw: 0.62 };

export const openingScene: SceneBeats<'opening' | 'uppuEntrance' | 'bubEntrance'> = ({
  camera, uppu, bub, ui, talk, audio, reset,
}) => ({
  async opening() {
    reset();
    uppu.place(-9, 0, Math.PI / 2);
    bub.place(9, 0, -Math.PI / 2);
    camera.cut({ x: 0, y: 1.75, z: 0, around: 0, above: 0.03, width: 6, height: 5.6, lens: 0 });
    if (document.documentElement.dataset.ready) void camera.move({ height: 4.8, width: 5.2 }, 16, 'none');
    await ui.title();
    await audio.unlock();
    audio.setMood('stage');
    return 'BEGIN';
  },

  async uppuEntrance() {
    void camera.move({ x: -1.1, y: 1.35, around: 0.25, above: 0.02, width: 3.4, height: 3.4 }, 4.2);
    await uppu.walkTo([[-4, 0.2], [-MARK.x, MARK.z]], 4.2, 'sine.out');
    await uppu.turn(0.2, 0.5);
    await uppu.wave();
    void uppu.turn(MARK.yaw, 0.8);
    await talk.say(dialogue.psst, { shot: false });
    return 'BEAT_COMPLETED';
  },

  async bubEntrance() {
    void camera.move({ x: 0, y: 1.35, around: 0, above: 0.05, width: 4.6, height: 3.7 }, 3.4);
    void uppu.to({ look: 0.45, joy: 0 }, 1);
    await bub.walkTo([[4, 0.2], [MARK.x, MARK.z]], 4, 'sine.out');
    await bub.turn(-MARK.yaw, 0.6);
    await talk.play(dialogue.hello);
    return 'BEAT_COMPLETED';
  },
});
