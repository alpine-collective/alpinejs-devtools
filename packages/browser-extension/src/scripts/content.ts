import { CONTENT, ALPINE_DEVTOOLS_PROXY_SOURCE } from '../devtools/ports';
import {
  ALPINE_DETECTED_EVENT,
  BACKGROUND_TO_CONTENT_MESSAGES,
  CONTENT_TO_BACKGROUND_MESSAGES,
  PANEL_TO_BACKEND_MESSAGES,
} from '../lib/constants';

function loadScriptInRealWorld(path: string) {
  return new Promise(async (resolve, reject) => {
    const script = document.createElement('script');

    const scriptPath = chrome.runtime.getURL(path);
    if (scriptPath.startsWith('chrome-extension://')) {
      script.src = chrome.runtime.getURL(path);
    } else {
      // On Firefox, loading from the extension path causes issues with
      // with CSPs, see:
      // https://github.com/alpine-collective/alpinejs-devtools/issues/445
      script.innerHTML = await fetch(scriptPath).then((res) => res.text());
    }

    script.type = 'module';

    script.addEventListener('error', (err) => reject(err));
    script.addEventListener('load', () => resolve(undefined));

    /* The script should execute as soon as possible */
    const mount = document.head || document.documentElement;
    mount.appendChild(script);
  }).catch((err) => console.warn(`[alpine-devtools] error injecting "${path}"`, err));
}

const port = chrome.runtime.connect({ name: CONTENT });
let disconnected = false;
if (import.meta.env.DEV) {
  port.onMessage.addListener((e) => {
    console.log('[alpine-devtools] CONTENT port onMessage', e);
  });
}

port.onDisconnect.addListener((e) => {
  if (import.meta.env.DEV) {
    console.log('[alpine-devtools] onDisconnect', e);
  }
  disconnected = true;
  document.removeEventListener(ALPINE_DETECTED_EVENT, handleAlpineDetected);
});

function handleAlpineDetected() {
  if (!disconnected) {
    if (import.meta.env.DEV) {
      console.log('[alpine-devtools] detector -> content: Alpine.js detected');
    }
    port.postMessage({
      type: CONTENT_TO_BACKGROUND_MESSAGES.ALPINE_DETECTED,
      alpineDetected: true,
    });
  } else {
    console.warn('[alpine-devtools] CONTENT port disconnected, skipping message send');
  }
}
// document is shared with detector.ts
document.addEventListener(ALPINE_DETECTED_EVENT, handleAlpineDetected);

let rightClickTarget: Element | null = null;
document.addEventListener('contextmenu', (e) => {
  if (rightClickTarget) {
    rightClickTarget.removeAttribute('data-alpine-devtools-right-click');
  }
  rightClickTarget = e.target as Element;
  rightClickTarget?.setAttribute('data-alpine-devtools-right-click', '');
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === BACKGROUND_TO_CONTENT_MESSAGES.INSPECT_RIGHT_CLICKED_ELEMENT) {
    window.postMessage(
      {
        source: ALPINE_DEVTOOLS_PROXY_SOURCE,
        payload: { action: PANEL_TO_BACKEND_MESSAGES.INSPECT_RIGHT_CLICKED_ELEMENT },
      },
      '*',
    );
  }
});

loadScriptInRealWorld('./detector.js');
