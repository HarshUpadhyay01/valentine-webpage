import { choices, dialogue } from '../storytelling/DialogueContent';
import { MARK } from './openingScene';
import type { SceneBeats } from './StoryContext';

const TILT = 0.3;

export const flowerScene: SceneBeats<
  'bouquetPresentation' | 'flowerChoice' | 'flowerNotYet' | 'flowerAccepted'
> = ({ act, camera, uppu, bub, bouquet, heart, magic, talk, audio }) => ({
  async bouquetPresentation() {
    const { group } = bouquet;
    await talk.say(dialogue.surprise);
    void camera.move({ x: 0, y: 1.3, around: -0.15, width: 4, height: 3.2 }, 1.4);
    // Bub closes her eyes and covers them with her little hands.
    await bub.to({ eyes: 0, leftFwd: 1.95, rightFwd: 1.95, leftOut: -0.38, rightOut: -0.38, tilt: 0.08 }, 0.7);

    uppu.hands.add(group);
    group.position.set(0, -0.1, 0);
    group.rotation.set(TILT, 0, 0);
    group.scale.setScalar(0.001);
    group.visible = true;
    void uppu.turn(0.95, 0.8);
    audio.shimmer();
    void act.to(group.scale, { x: 1.2, y: 1.2, z: 1.2, duration: 1.1, ease: 'back.out(1.5)' });
    await uppu.reach(1.15, 1);

    const [open, forMe, win] = dialogue.reveal;
    await talk.say(open);
    void camera.move({ x: 0.1, y: 1.22, around: 0.05, above: 0.1, width: 2.9, height: 2.5 }, 1.6);
    await bub.relax(0.6);
    void bub.hop(1);
    await talk.say(forMe);
    await talk.say(win);
    return 'BEAT_COMPLETED';
  },

  async flowerChoice() {
    void uppu.reach(1.25, 0.6);
    return talk.ask(dialogue.flowerQuestion, choices.flowers, {
      shot: { x: 0, y: 1.32, around: 0.12, width: 4.1, height: 3.3 },
    });
  },

  async flowerNotYet() {
    void uppu.reach(0.85, 1);
    return talk.ask(dialogue.flowersNotYet, choices.ready);
  },

  async flowerAccepted() {
    const { group } = bouquet;
    await talk.say(dialogue.flowersYes);
    void camera.move({ x: 0.1, y: 1.15, around: 0, above: 0.07, width: 2.9, height: 2.5 }, 1.4);
    void bub.turn(-Math.PI / 2 + 0.35, 0.8);
    void uppu.reach(1.25, 0.8);
    await bub.reach(1.3, 0.9);

    // The same bouquet changes hands: keep its place in the world, then settle into Bub's grip.
    bub.hands.attach(group);
    audio.shimmer();
    void act.to(group.position, { x: -0.12, y: -0.12, z: 0, duration: 1.2 });
    void act.to(group.rotation, { x: TILT, y: 0, z: 0.16, duration: 1.2 });
    await act.wait(0.5);
    void uppu.relax(1);
    void uppu.turn(MARK.yaw, 1);
    // A happy sniff.
    await bub.to({ nod: 0.26, joy: 1 }, 0.6);
    await act.wait(0.5);

    // She lowers it to one side so her heart can be seen.
    void bub.turn(-MARK.yaw + 0.25, 1.2);
    void bub.to({ nod: 0, joy: 0, tilt: 0 }, 0.8);
    void act.to(group.position, { x: -0.4, y: -0.22, z: -0.05, duration: 1.2 });
    void act.to(group.rotation, { x: 0.12, z: 0.3, duration: 1.2 });
    await bub.to({ leftOut: 0.05, leftFwd: 1.0, rightOut: 0.28, rightFwd: 0.1, bow: 0, swing: 0.25 }, 1.2);

    void camera.move({ x: 0.75, y: 1.2, around: -0.35, above: 0.03, width: 3, height: 2.6 }, 1.8);
    magic.state.travel = 0;
    void act.to(magic.state, { opacity: 0.3, duration: 1.8 });
    audio.shimmer();
    await act.to(heart, { glow: 1, duration: 1.8 });
    await talk.play(dialogue.glowing);
    return 'BEAT_COMPLETED';
  },
});
