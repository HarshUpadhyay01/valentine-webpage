import type { Stagehand } from '../cinematics/Stagehand';
import { names, type Choice, type Speaker } from '../storytelling/DialogueContent';

const icons = {
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="waves" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  restart: '<path d="M5 12a7 7 0 1 0 2.2-5.1M7.5 3.5v3.7h3.7"/>',
  next: '<path d="M6 9.5l6 6 6-6"/>',
} as const;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function iconButton(className: string, label: string, icon: keyof typeof icons, onClick: () => void): HTMLButtonElement {
  const node = button(className, '', onClick);
  node.setAttribute('aria-label', label);
  node.title = label;
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[icon]}</svg>`;
  return node;
}

export interface OverlayActions {
  onMute(muted: boolean): void;
  onVolume(volume: number): void;
  onRestart(): void;
  onAdvance(): void;
}

/** Lets the mascot talk in time with the text. */
export interface Delivery {
  onStart(): void;
  onLetter(letter: string): void;
  onEnd(): void;
}

/** All HTML on top of the 3D world: title, speech bubbles, answers and controls. */
export class Overlay {
  /** Who the visible bubble belongs to. */
  speaker?: Speaker;

  private readonly bubble = element('section', 'bubble');
  private readonly answers = element('div', 'answers');
  private readonly flashLayer = element('div', 'flash');
  /** Fills the screen while someone talks, so a tap anywhere continues. */
  private readonly tap = element('div', 'tap');
  private readonly controls = element('div', 'controls');
  private muted = false;
  private onTap: () => void = () => {};

  constructor(
    private readonly root: HTMLElement,
    private readonly act: Stagehand,
    private readonly reducedMotion: boolean,
    private readonly actions: OverlayActions,
  ) {
    this.flashLayer.style.opacity = '0';
    this.answers.tabIndex = -1;
    this.tap.addEventListener('click', () => this.onTap());

    const sound = iconButton('control', 'Mute', 'sound', () => {
      this.muted = !this.muted;
      sound.classList.toggle('muted', this.muted);
      sound.setAttribute('aria-label', this.muted ? 'Unmute' : 'Mute');
      sound.title = this.muted ? 'Unmute' : 'Mute';
      actions.onMute(this.muted);
    });
    const volume = element('input', 'volume');
    Object.assign(volume, { type: 'range', min: '0', max: '1', step: '0.05', value: '0.8' });
    volume.setAttribute('aria-label', 'Volume');
    volume.addEventListener('input', () => actions.onVolume(Number(volume.value)));
    this.controls.append(volume, sound, iconButton('control', 'Start again', 'restart', () => actions.onRestart()));
    root.replaceChildren(this.flashLayer, this.tap, this.bubble, this.answers, this.controls);
    this.clear();
  }

  clear(): void {
    this.hideBubble();
    this.hideAnswers();
    this.root.querySelector('.title')?.remove();
    this.root.querySelector('.ending')?.remove();
    this.flashLayer.style.opacity = '0';
  }

  /** The title card. Resolves on "Begin", which also lets audio start. */
  title(): Promise<void> {
    this.controls.hidden = true;
    return new Promise((resolve) => {
      const card = element('section', 'title');
      const begin = button('pill primary', 'Begin', () => {
        card.remove();
        this.controls.hidden = false;
        resolve();
      });
      card.append(element('h1', '', 'Journey to Your Heart'), element('p', '', 'A little story for Bub'), begin);
      this.root.append(card);
    });
  }

  /** Shows one line. The first tap reveals the rest of it and the next one continues. */
  say(speaker: Speaker, line: string, delivery: Delivery): Promise<void> {
    return new Promise((resolve) => {
      const next = iconButton('next', 'Continue', 'next', () => this.onTap());
      const finish = this.type(speaker, line, delivery, next);
      this.tap.hidden = false;
      this.onTap = () => {
        if (finish()) return;
        this.actions.onAdvance();
        this.hideBubble();
        resolve();
      };
      next.focus({ preventScroll: true });
    });
  }

  /** Keeps the line up and waits for a real answer. There is no timer and no default. */
  ask<T extends string>(speaker: Speaker, line: string, options: readonly Choice<T>[], delivery: Delivery): Promise<T> {
    return new Promise((resolve) => {
      const finish = this.type(speaker, line, delivery);
      this.tap.hidden = false;
      this.onTap = () => void finish();
      this.answers.replaceChildren(
        ...options.map(({ label, value }, i) =>
          button(i === 0 ? 'pill primary' : 'pill', label, () => {
            finish();
            this.actions.onAdvance();
            this.hideBubble();
            this.hideAnswers();
            resolve(value);
          }),
        ),
      );
      this.answers.hidden = false;
      this.answers.focus({ preventScroll: true }); // favours no answer
    });
  }

  ending(onReplay: () => void): void {
    const card = element('section', 'ending');
    card.append(button('pill', 'Watch again', onReplay));
    this.root.append(card);
  }

  async flash(color: string, opacity: number, duration: number): Promise<void> {
    this.flashLayer.style.backgroundColor = color;
    await this.act.to(this.flashLayer, { opacity, duration });
  }

  /** Puts the bubble above a point on screen and keeps all of it visible. */
  placeBubble(x: number, y: number): void {
    const { offsetWidth: width, offsetHeight: height } = this.bubble;
    const margin = 14;
    const left = Math.min(window.innerWidth - width - margin, Math.max(margin, x - width / 2));
    const top = Math.max(margin + 46, y - height - 14);
    this.bubble.style.translate = `${left.toFixed(1)}px ${top.toFixed(1)}px`;
    const tail = Math.min(width - 34, Math.max(34, x - left));
    this.bubble.style.setProperty('--tail', `${tail.toFixed(1)}px`);
  }

  /** Types a line into the bubble. The result shows the rest at once, and says if there was any. */
  private type(speaker: Speaker, line: string, delivery: Delivery, ...extra: HTMLElement[]): () => boolean {
    const spoken = element('p', 'visually-hidden', `${names[speaker]}: ${line}`);
    spoken.setAttribute('role', 'status');
    const visible = element('p', 'line');
    visible.setAttribute('aria-hidden', 'true');
    // The unseen remainder keeps its space, so the bubble never changes size while typing.
    const shown = element('span', '');
    const rest = element('span', 'unseen', line);
    visible.append(shown, rest);

    this.speaker = speaker;
    this.bubble.dataset.speaker = speaker;
    this.bubble.replaceChildren(element('p', 'name', names[speaker]), spoken, visible, ...extra);
    this.bubble.hidden = false;
    this.bubble.classList.remove('done');

    let count = 0;
    let done = false;
    const show = (next: number) => {
      for (; count < next; count++) if (count % 2 === 0) delivery.onLetter(line[count]!);
      shown.textContent = line.slice(0, count);
      rest.textContent = line.slice(count);
    };
    const finish = () => {
      if (done) return false;
      done = true;
      count = line.length;
      show(count);
      this.bubble.classList.add('done');
      delivery.onEnd();
      return true;
    };

    delivery.onStart();
    if (this.reducedMotion) {
      finish();
    } else {
      const typing = { count: 0 };
      void this.act
        .to(typing, {
          count: line.length,
          delay: 0.25,
          duration: 0.2 + line.length * 0.042,
          ease: 'none',
          onUpdate: () => {
            if (!done) show(Math.round(typing.count));
          },
        })
        .then(finish);
    }
    return finish;
  }

  private hideBubble(): void {
    this.speaker = undefined;
    this.bubble.hidden = true;
    this.bubble.replaceChildren();
    this.tap.hidden = true;
    this.onTap = () => {};
  }

  private hideAnswers(): void {
    this.answers.hidden = true;
    this.answers.replaceChildren();
  }
}
