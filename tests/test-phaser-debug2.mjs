import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><html><body><canvas id="game"></canvas></html>');
const keys = Object.keys(dom.window).filter(k => k.includes('HTML') || k.includes('Element') || k === 'window' || k === 'document' || k === 'navigator');
console.log('Relevant keys:', keys);
console.log('has HTMLVideoElement:', 'HTMLVideoElement' in dom.window);
console.log('has HTMLCanvasElement:', 'HTMLCanvasElement' in dom.window);
console.log('HTMLCanvasElement type:', typeof dom.window.HTMLCanvasElement);
console.log('createElement type:', typeof dom.window.document.createElement);
const canvas = dom.window.document.createElement('canvas');
console.log('canvas tagName:', canvas.tagName);
console.log('canvas instanceof HTMLCanvasElement:', canvas instanceof dom.window.HTMLCanvasElement);
