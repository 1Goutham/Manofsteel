// Inertia smooth scrolling for mouse wheels and trackpads.
// Touch screens keep the phone's native momentum scrolling.
// Built with `npm run build` into assets/js/smooth.js
import Lenis from 'lenis';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduceMotion) {
  const lenis = new Lenis({
    autoRaf: true,
    lerp: 0.09,           // how quickly the page catches up to the wheel: lower = silkier
    wheelMultiplier: 1,
    smoothWheel: true,
    anchors: { duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) },
  });
  window.__lenis = lenis;
}
