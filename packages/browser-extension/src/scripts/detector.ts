import { ALPINE_DETECTED_EVENT } from '../lib/constants';

function detect() {
  const detector = {
    delay: 300,
    retry: 4,
  };
  doDetect();
  function doDetect() {
    setTimeout(() => {
      const alpineGlobalDetected = !!window.Alpine;
      const alpineElementDetected = !!document.querySelector('[x-data],[data-x-data]');
      if (alpineGlobalDetected || alpineElementDetected) {
        document.dispatchEvent(new CustomEvent(ALPINE_DETECTED_EVENT));
      } else if (detector.retry > 0) {
        detector.retry -= 1;
        doDetect();
      }
    }, detector.delay);
  }
}

if (document instanceof HTMLDocument) {
  detect();
}
