import { Experience } from './Experience';

export async function bootstrap(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene');
  const overlay = document.querySelector<HTMLElement>('#overlay');
  if (!canvas || !overlay) throw new Error('index.html must contain #scene and #overlay');

  try {
    const experience = new Experience(canvas, overlay);
    import.meta.hot?.dispose(() => experience.dispose());
    await experience.start();
  } catch (error) {
    console.error(error);
    const message = document.createElement('p');
    message.className = 'fatal-error';
    message.setAttribute('role', 'alert');
    message.textContent = 'This story could not start. Please try an up-to-date browser.';
    overlay.replaceChildren(message);
  }
}
