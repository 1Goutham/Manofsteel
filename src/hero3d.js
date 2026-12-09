// Hero 3D scene: the MMA fighter on a gold-lit stage.
// Built with `npm run build` into assets/js/hero3d.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const canvas = document.getElementById('hero-canvas');
const stage = document.querySelector('.hero');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && stage) init();

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.1, 5.4);

  // Lighting: warm key, gold rims from behind, cool low fill
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x120d05, 0.55));
  const key = new THREE.DirectionalLight(0xfff0d0, 1.6);
  key.position.set(2.5, 3, 4);
  scene.add(key);
  const rimL = new THREE.PointLight(0xf1d38a, 30, 12, 1.6);
  rimL.position.set(-2.2, 1.4, -1.6);
  scene.add(rimL);
  const rimR = new THREE.PointLight(0xc4912c, 34, 12, 1.6);
  rimR.position.set(2.4, 0.6, -1.4);
  scene.add(rimR);

  const rig = new THREE.Group();
  scene.add(rig);

  // Gold dust
  const dustCount = 260;
  const dustGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(dustCount * 3);
  const seeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 6;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 3.6;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3 - 0.5;
    seeds[i] = Math.random() * 100;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `
      attribute float seed; uniform float uTime; uniform float uPx; varying float vA;
      void main(){
        vec3 p = position;
        p.y += mod(uTime*0.06 + seed, 3.6) - 1.8 - position.y*0.0;
        p.x += sin(uTime*0.3 + seed)*0.08;
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + fract(seed)*3.0) * uPx * (3.0 / -mv.z);
        vA = 0.35 + 0.65*abs(sin(uTime*0.8 + seed));
      }`,
    fragmentShader: `
      varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * 0.55;
        gl_FragColor = vec4(1.0, 0.82, 0.45, a);
      }`,
  });
  scene.add(new THREE.Points(dustGeo, dustMat));

  // Glowing floor ring
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float r = length(vUv-0.5)*2.0;
        float ring = smoothstep(0.06,0.0,abs(r-0.78)) * (0.55+0.45*sin(uTime*1.2));
        float pool = smoothstep(0.85,0.0,r)*0.35;
        vec3 c = vec3(0.95,0.75,0.35);
        gl_FragColor = vec4(c, (ring*0.8 + pool) * smoothstep(1.0,0.9,r));
      }`,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -1.02;
  rig.add(ring);

  // Fighter
  let fighter = null;
  const loader = new GLTFLoader();
  loader.load(
    canvas.dataset.model || 'assets/models/fighter.glb',
    (gltf) => {
      fighter = gltf.scene;
      fighter.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        m.metalness = 0.2;
        m.roughness = 0.5;
        // Gold fresnel rim baked into the standard shader
        m.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.2);
            outgoingLight += vec3(1.0, 0.76, 0.32) * fres * 0.5;
            #include <opaque_fragment>`
          );
        };
        m.needsUpdate = true;
      });
      const box = new THREE.Box3().setFromObject(fighter);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const s = 2.05 / size.y;
      fighter.scale.setScalar(s);
      fighter.position.set(-center.x * s, -center.y * s, -center.z * s);
      const holder = new THREE.Group();
      holder.add(fighter);
      rig.add(holder);
      fighter = holder;
      fighter.userData.intro = 0;
      stage.classList.add('model-ready');
    },
    undefined,
    () => stage.classList.add('model-failed')
  );

  // Interaction
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  // Drag to spin
  let drag = null, spin = 0, spinVel = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    const dx = e.clientX - drag; drag = e.clientX;
    spinVel = dx * 0.01;
    spin += spinVel;
  });
  const endDrag = () => (drag = null);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function resize() {
    const r = canvas.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    // keep the figure large on tall/narrow screens
    camera.position.z = camera.aspect < 0.8 ? 6.4 : 5.4;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(stage);

  const t0 = performance.now();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = (performance.now() - t0) / 1000;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const scrollP = Math.min(window.scrollY / window.innerHeight, 1);

    dustMat.uniforms.uTime.value = t;
    ringMat.uniforms.uTime.value = t;

    if (fighter) {
      fighter.userData.intro = Math.min(fighter.userData.intro + 0.012, 1);
      const k = 1 - Math.pow(1 - fighter.userData.intro, 3);
      if (drag === null) { spinVel *= 0.94; spin += spinVel; }
      const idle = reduceMotion ? 0 : Math.sin(t * 0.45) * 0.35;
      fighter.rotation.y = (1 - k) * -1.4 + idle + pointer.x * 0.45 + spin + scrollP * 1.2;
      fighter.position.y = (1 - k) * -0.4 + (reduceMotion ? 0 : Math.sin(t * 1.4) * 0.015);
    }
    rig.rotation.x = pointer.y * 0.06;
    rig.position.y = scrollP * 0.4;
    rimL.intensity = 26 + Math.sin(t * 0.9) * 6;
    renderer.render(scene, camera);
  }
  frame();
}
