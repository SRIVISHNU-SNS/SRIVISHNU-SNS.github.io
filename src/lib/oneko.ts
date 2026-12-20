// oneko.js by adryd (MIT License), https://github.com/adryd325/oneko.js
// Adapted for React with clean mount/unmount and an optional persisted position.

interface OnekoOptions {
  gifUrl: string;
  persistPosition: boolean;
}

interface StoredState {
  nekoPosX: number;
  nekoPosY: number;
  mousePosX: number;
  mousePosY: number;
  frameCount: number;
  idleTime: number;
  idleAnimation: string | null;
  idleAnimationFrame: number;
  bgPos: string;
}

const STORAGE_KEY = 'oneko';
const NEKO_SPEED = 10;

const SPRITES: Record<string, Array<[number, number]>> = {
  idle: [[-3, -3]],
  alert: [[-7, -3]],
  scratchSelf: [
    [-5, 0],
    [-6, 0],
    [-7, 0],
  ],
  scratchWallN: [
    [0, 0],
    [0, -1],
  ],
  scratchWallS: [
    [-7, -1],
    [-6, -2],
  ],
  scratchWallE: [
    [-2, -2],
    [-2, -3],
  ],
  scratchWallW: [
    [-4, 0],
    [-4, -1],
  ],
  tired: [[-3, -2]],
  sleeping: [
    [-2, 0],
    [-2, -1],
  ],
  N: [
    [-1, -2],
    [-1, -3],
  ],
  NE: [
    [0, -2],
    [0, -3],
  ],
  E: [
    [-3, 0],
    [-3, -1],
  ],
  SE: [
    [-5, -1],
    [-5, -2],
  ],
  S: [
    [-6, -3],
    [-7, -2],
  ],
  SW: [
    [-5, -3],
    [-6, -1],
  ],
  W: [
    [-4, -2],
    [-4, -3],
  ],
  NW: [
    [-1, 0],
    [-1, -1],
  ],
};

function readStoredState(): Partial<StoredState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<StoredState>;
  } catch {
    return null;
  }
}

export function mountOneko({ gifUrl, persistPosition }: OnekoOptions): () => void {
  const reducedMotion =
    window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  if (reducedMotion || document.getElementById('oneko')) return () => {};

  const controller = new AbortController();
  const nekoEl = document.createElement('div');

  let nekoPosX = 32;
  let nekoPosY = 32;
  let mousePosX = 0;
  let mousePosY = 0;
  let frameCount = 0;
  let idleTime = 0;
  let idleAnimation: string | null = null;
  let idleAnimationFrame = 0;

  if (persistPosition) {
    const stored = readStoredState();
    if (stored) {
      if (Number.isFinite(stored.nekoPosX)) nekoPosX = stored.nekoPosX as number;
      if (Number.isFinite(stored.nekoPosY)) nekoPosY = stored.nekoPosY as number;
      if (Number.isFinite(stored.mousePosX)) mousePosX = stored.mousePosX as number;
      if (Number.isFinite(stored.mousePosY)) mousePosY = stored.mousePosY as number;
      if (Number.isFinite(stored.frameCount)) frameCount = stored.frameCount as number;
      if (Number.isFinite(stored.idleTime)) idleTime = stored.idleTime as number;
      if (Number.isFinite(stored.idleAnimationFrame)) {
        idleAnimationFrame = stored.idleAnimationFrame as number;
      }
      if (typeof stored.idleAnimation === 'string' || stored.idleAnimation === null) {
        idleAnimation = stored.idleAnimation ?? null;
      }
      if (typeof stored.bgPos === 'string') {
        nekoEl.style.backgroundPosition = stored.bgPos;
      }
    }
  }

  nekoEl.id = 'oneko';
  nekoEl.setAttribute('aria-hidden', 'true');
  nekoEl.style.width = '32px';
  nekoEl.style.height = '32px';
  nekoEl.style.position = 'fixed';
  nekoEl.style.pointerEvents = 'none';
  nekoEl.style.imageRendering = 'pixelated';
  nekoEl.style.left = `${nekoPosX - 16}px`;
  nekoEl.style.top = `${nekoPosY - 16}px`;
  nekoEl.style.zIndex = '2147483647';
  nekoEl.style.backgroundImage = `url(${gifUrl})`;
  document.body.appendChild(nekoEl);

  function saveState() {
    if (!persistPosition) return;
    try {
      const state: StoredState = {
        nekoPosX,
        nekoPosY,
        mousePosX,
        mousePosY,
        frameCount,
        idleTime,
        idleAnimation,
        idleAnimationFrame,
        bgPos: nekoEl.style.backgroundPosition,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable in private modes; the cat still works.
    }
  }

  function setSprite(name: string, frame: number) {
    const frames = SPRITES[name];
    if (!frames || frames.length === 0) return;
    const sprite = frames[frame % frames.length];
    nekoEl.style.backgroundPosition = `${sprite[0] * 32}px ${sprite[1] * 32}px`;
  }

  function resetIdleAnimation() {
    idleAnimation = null;
    idleAnimationFrame = 0;
  }

  function idle() {
    idleTime += 1;

    if (
      idleTime > 10 &&
      Math.floor(Math.random() * 200) === 0 &&
      idleAnimation === null
    ) {
      const available = ['sleeping', 'scratchSelf'];
      if (nekoPosX < 32) available.push('scratchWallW');
      if (nekoPosY < 32) available.push('scratchWallN');
      if (nekoPosX > window.innerWidth - 32) available.push('scratchWallE');
      if (nekoPosY > window.innerHeight - 32) available.push('scratchWallS');
      idleAnimation = available[Math.floor(Math.random() * available.length)];
    }

    switch (idleAnimation) {
      case 'sleeping':
        if (idleAnimationFrame < 8) {
          setSprite('tired', 0);
          break;
        }
        setSprite('sleeping', Math.floor(idleAnimationFrame / 4));
        if (idleAnimationFrame > 192) resetIdleAnimation();
        break;
      case 'scratchWallN':
      case 'scratchWallS':
      case 'scratchWallE':
      case 'scratchWallW':
      case 'scratchSelf':
        setSprite(idleAnimation, idleAnimationFrame);
        if (idleAnimationFrame > 9) resetIdleAnimation();
        break;
      default:
        setSprite('idle', 0);
        return;
    }
    idleAnimationFrame += 1;
  }

  function frame() {
    frameCount += 1;
    const diffX = nekoPosX - mousePosX;
    const diffY = nekoPosY - mousePosY;
    const distance = Math.sqrt(diffX ** 2 + diffY ** 2);

    if (distance < NEKO_SPEED || distance < 48) {
      idle();
      return;
    }

    idleAnimation = null;
    idleAnimationFrame = 0;

    if (idleTime > 1) {
      setSprite('alert', 0);
      idleTime = Math.min(idleTime, 7);
      idleTime -= 1;
      return;
    }

    let direction = '';
    direction += diffY / distance > 0.5 ? 'N' : '';
    direction += diffY / distance < -0.5 ? 'S' : '';
    direction += diffX / distance > 0.5 ? 'W' : '';
    direction += diffX / distance < -0.5 ? 'E' : '';
    setSprite(direction, frameCount);

    nekoPosX -= (diffX / distance) * NEKO_SPEED;
    nekoPosY -= (diffY / distance) * NEKO_SPEED;
    nekoPosX = Math.min(Math.max(16, nekoPosX), window.innerWidth - 16);
    nekoPosY = Math.min(Math.max(16, nekoPosY), window.innerHeight - 16);

    nekoEl.style.left = `${nekoPosX - 16}px`;
    nekoEl.style.top = `${nekoPosY - 16}px`;
  }

  document.addEventListener(
    'mousemove',
    (event) => {
      mousePosX = event.clientX;
      mousePosY = event.clientY;
    },
    { signal: controller.signal },
  );
  window.addEventListener('beforeunload', saveState, { signal: controller.signal });

  const interval = window.setInterval(frame, 100);

  return () => {
    saveState();
    window.clearInterval(interval);
    controller.abort();
    nekoEl.remove();
  };
}
