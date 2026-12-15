import gsap from 'gsap';
import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { createBub } from '../characters/BubMascot';
import { CharacterController } from '../characters/CharacterController';
import { createUppu } from '../characters/UppuMascot';
import { CameraDirector } from '../cinematics/CameraDirector';
import { Stagehand } from '../cinematics/Stagehand';
import { detectQuality } from '../core/QualityManager';
import { RenderLoop } from '../core/RenderLoop';
import { createRenderer } from '../core/Renderer';
import { ResizeManager } from '../core/ResizeManager';
import { MagicalParticles } from '../effects/MagicalParticles';
import { SoftGlow } from '../effects/SoftGlow';
import { StageEnvironment } from '../environment/stage/StageEnvironment';
import { hillHeight } from '../environment/switzerland/Hill';
import { FRAME_DISTANCE } from '../environment/switzerland/Props';
import { SwitzerlandEnvironment } from '../environment/switzerland/SwitzerlandEnvironment';
import { createBouquet } from '../props/bouquet/BouquetBuilder';
import { AnywhereDoor, DOOR_HEIGHT } from '../props/door/AnywhereDoor';
import { apologyScene } from '../scenes/apologyScene';
import { doorScene, STAGE_DOOR } from '../scenes/doorScene';
import { flowerScene } from '../scenes/flowerScene';
import { openingScene } from '../scenes/openingScene';
import { HERO_HALF_WIDTH, promiseScene } from '../scenes/promiseScene';
import { SEAT, type StoryContext, type WorldName } from '../scenes/StoryContext';
import { fromDoor, HILL_DOOR, switzerlandScene } from '../scenes/switzerlandScene';
import { Conversation } from '../storytelling/Conversation';
import { StoryController } from '../storytelling/StoryController';
import { Overlay } from '../ui/Overlay';
import { disposeTree } from '../utils/dispose';

/** Builds both worlds and the cast, then lets the story direct them. */
export class Experience {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly loop: RenderLoop;
  private readonly resize: ResizeManager;
  private readonly glow = new SoftGlow();
  private readonly act = new Stagehand();
  private readonly audio = new AudioManager();
  private readonly stage: StageEnvironment;
  private readonly hill = new THREE.Scene();
  private readonly switzerland: SwitzerlandEnvironment;
  private readonly context: StoryContext;
  private readonly story: StoryController;
  private world: WorldName = 'stage';

  constructor(private readonly canvas: HTMLCanvasElement, overlay: HTMLElement) {
    const quality = detectQuality();
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = createRenderer(canvas);

    this.stage = new StageEnvironment(quality.shadowMapSize);
    this.switzerland = new SwitzerlandEnvironment(quality, { x: SEAT.x, z: SEAT.z + 0.3, radius: 1.6 });
    this.hill.add(this.switzerland.group);
    this.hill.fog = this.switzerland.fog;

    const { act, audio } = this;
    const restart = () => {
      act.cancel();
      ui.clear();
      this.story.restart();
    };
    const ui = new Overlay(overlay, act, reducedMotion, {
      onMute: (muted) => audio.setMuted(muted),
      onVolume: (volume) => audio.setVolume(volume),
      onRestart: restart,
      onAdvance: audio.press,
    });
    const camera = new CameraDirector(act, reducedMotion, async (cut) => {
      await ui.flash('#37263d', 1, 0.3);
      cut();
      await ui.flash('#37263d', 0, 0.5);
    });

    const bubRig = createBub(quality.furLayers);
    const uppu = new CharacterController(createUppu(quality.furLayers), act, 0);
    const bub = new CharacterController(bubRig, act, 1.4);
    for (const mascot of [uppu, bub]) mascot.onStep = () => audio.footstep(this.world);

    const door = new AnywhereDoor();
    const [x, z] = fromDoor(0.4, 0);
    door.portal.lookFrom(new THREE.Vector3(x, hillHeight(x, z) + 1.5, z), new THREE.Vector3(0.3, 8.2, 0));

    this.context = {
      act, audio, camera, uppu, bub, door, ui, restart,
      emblem: bubRig.emblem,
      heart: { glow: 0 },
      bouquet: createBouquet(),
      talk: new Conversation({ uppu, bub }, camera, ui, audio, act),
      magic: new MagicalParticles(Math.round(quality.petals * 2.4), 1.1, DOOR_HEIGHT + 0.1),
      enterWorld: (name) => this.enterWorld(name),
      showFrameRocks: (visible) => this.switzerland.showFrameRocks(visible),
      reset: () => this.reset(),
    };
    const { context } = this;
    this.story = new StoryController(
      {
        ...openingScene(context),
        ...apologyScene(context),
        ...flowerScene(context),
        ...doorScene(context),
        ...switzerlandScene(context),
        ...promiseScene(context),
      },
      (state) => {
        document.documentElement.dataset.story = state;
      },
    );

    this.resize = new ResizeManager(this.renderer, quality.maxPixelRatio, (aspect) => {
      camera.resize(aspect);
      const tan = Math.max(Math.tan(THREE.MathUtils.degToRad(18)), HERO_HALF_WIDTH / aspect);
      this.switzerland.fitFrame(tan * aspect * FRAME_DISTANCE);
    });
    this.loop = new RenderLoop(this.renderer, (delta, elapsed) => {
      this.resize.measure(delta);
      this.frame(delta, elapsed);
    });

    if (import.meta.env.DEV) {
      const speed = Number(new URLSearchParams(location.search).get('speed'));
      if (speed > 0) gsap.globalTimeline.timeScale(speed);
    }
  }

  async start(): Promise<void> {
    this.reset();
    await this.warmUp();
    this.loop.start();
    this.story.start();
    document.documentElement.dataset.ready = 'true';
    this.canvas.classList.add('ready');
  }

  /** Compiles and uploads everything now, so no scene change stutters later. */
  private async warmUp(): Promise<void> {
    const { door, bouquet, uppu, magic, camera } = this.context;
    Object.assign(door.state, { reveal: 1, angle: 1, glow: 1 });
    magic.state.opacity = 1;
    bouquet.group.visible = true;
    uppu.hands.add(bouquet.group);
    for (const world of ['hill', 'stage'] as const) {
      this.enterWorld(world);
      this.frame(0, 0);
      await this.renderer.compileAsync(this.scene, camera.camera);
    }
    this.reset();
  }

  private get scene(): THREE.Scene {
    return this.world === 'stage' ? this.stage.scene : this.hill;
  }

  private enterWorld(name: WorldName): void {
    this.world = name;
    const { uppu, bub, door, magic, camera } = this.context;
    const onStage = name === 'stage';
    const groundAt = onStage ? () => 0 : hillHeight;
    for (const mascot of [uppu, bub]) mascot.groundAt = groundAt;
    camera.floorAt = onStage ? () => 0.15 : (x, z) => hillHeight(x, z) + 0.55;

    const spot = onStage ? { ...STAGE_DOOR, yaw: 0 } : HILL_DOOR;
    door.group.position.set(spot.x, groundAt(spot.x, spot.z), spot.z);
    door.group.rotation.y = spot.yaw;
    this.scene.add(uppu.rig.root, bub.rig.root, door.group, magic.points);
  }

  private reset(): void {
    const { uppu, bub, door, magic, heart, bouquet, talk } = this.context;
    uppu.reset();
    bub.reset();
    door.reset();
    magic.reset();
    talk.reset();
    heart.glow = 0;
    bouquet.group.visible = false;
    this.switzerland.showFrameRocks(false);
    this.enterWorld('stage');
  }

  private frame(delta: number, elapsed: number): void {
    const { uppu, bub, emblem, heart, bouquet, door, magic, camera, ui } = this.context;
    uppu.update(elapsed, delta);
    bub.update(elapsed, delta);
    emblem.setGlow(heart.glow);
    emblem.stars.forEach((star, i) => {
      star.scale.setScalar(0.35 + 0.65 * Math.abs(Math.sin(elapsed * 1.6 + i * 1.9)));
      star.rotation.z = elapsed * 0.15 + i;
    });
    bouquet.update(elapsed);
    door.update(elapsed);
    camera.update();
    this.audio.update();

    if (magic.state.travel < 1) {
      emblem.group.getWorldPosition(this.heartPoint);
    }
    magic.setPath(this.heartPoint, this.doorPoint.copy(door.group.position).add(this.doorLift));
    const pixelsPerUnit = this.renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.camera.fov / 2));
    magic.update(elapsed, pixelsPerUnit);
    if (ui.speaker) {
      const { x, y } = this.context[ui.speaker].crown(this.bubblePoint).project(camera.camera);
      ui.placeBubble(((x + 1) / 2) * window.innerWidth, ((1 - y) / 2) * window.innerHeight);
    }

    const portalOpen = door.portalVisible;
    if (this.world === 'stage') this.stage.update(elapsed, pixelsPerUnit);
    if (this.world === 'hill' || portalOpen) this.switzerland.update(elapsed, camera.lens);
    if (this.world === 'stage' && portalOpen) door.portal.capture(this.renderer, this.hill);
    this.renderer.render(this.scene, camera.camera);
    this.glow.strength = this.world === 'stage' ? 0.34 : 0.3;
    this.glow.render(this.renderer);
  }

  private readonly bubblePoint = new THREE.Vector3();
  private readonly heartPoint = new THREE.Vector3();
  private readonly doorPoint = new THREE.Vector3();
  private readonly doorLift = new THREE.Vector3(0, 0, 0.1);

  dispose(): void {
    this.act.cancel();
    this.loop.dispose();
    this.resize.dispose();
    this.audio.dispose();
    this.context.door.portal.dispose();
    disposeTree(this.stage.scene);
    disposeTree(this.hill);
    this.glow.dispose();
    this.renderer.dispose();
  }
}
