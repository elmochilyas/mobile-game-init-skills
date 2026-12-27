import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><html><body><canvas id="game"></canvas></html>');
for (const key of Object.keys(dom.window)) {
  try {
    Object.defineProperty(globalThis, key, {
      value: dom.window[key],
      writable: true,
      configurable: true,
    });
  } catch (e) {
    // skip
  }
}
console.log('HTMLVideoElement:', typeof globalThis.HTMLVideoElement);
console.log('HTMLImageElement:', typeof globalThis.HTMLImageElement);
console.log('HTMLCanvasElement:', typeof globalThis.HTMLCanvasElement);
console.log('window:', typeof globalThis.window);
const Phaser = (await import('phaser')).default;
console.log('Phaser loaded:', Phaser.VERSION);
