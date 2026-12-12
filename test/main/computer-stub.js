// Build-time stand-in when src/computer.js doesn't exist yet: a plain full-screen "screen" with a close button.
export const css = `
.panel-computer{background:#020405;padding:0}
.panel-computer .cs-screen{width:min(92vw,960px);aspect-ratio:4/3;max-height:84vh;border-radius:18px;background:#3f6475;border:18px solid #d9ccaa;
  display:grid;place-items:center;color:#ece6d3;font:500 18px var(--f-mono);box-shadow:0 0 80px rgba(120,190,210,.25)}
`;
export function createComputerPanel({ sound, onClose }) {
  const el = document.createElement('div');
  el.className = 'panel panel-computer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'The keeper\'s computer');
  el.innerHTML = '<button class="panel-close" type="button">Back to the room</button><div class="cs-screen"><p>Stub desktop. The real one is on its way.</p></div>';
  el.querySelector('.panel-close').addEventListener('click', () => onClose && onClose());
  let open = false;
  return {
    el, fullscreen: true,
    open() { open = true; el.classList.add('open'); },
    close() { open = false; el.classList.remove('open'); },
    update() {},
    get isOpen() { return open; },
  };
}
