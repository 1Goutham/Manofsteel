// Hero 3D scene: the fighter under a real overhead gym spotlight.
// Built with `npm run build` into assets/js/hero3d.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const canvas = document.getElementById('hero-canvas');
const stage = document.querySelector('.hero');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


// ---------- helpers ----------
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOut = (t) => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
// A fluorescent/LED gym light striking: a few stutters, then steady.
function strike(t) {
  if (t <= 0) return 0;
  if (t < 0.08) return 0.55;
  if (t < 0.16) return 0.04;
  if (t < 0.22) return 0.8;
  if (t < 0.34) return 0.1;
  if (t < 0.40) return 0.65;
  if (t < 0.46) return 0.25;
  return Math.min(1, 0.25 + (t - 0.46) * 2.2);
}

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    stage.classList.add('lit');
    return;
  }
  // Adaptive resolution: start sharp, step down only if frames run long, back up when there's headroom
  const MAX_PR = Math.min(window.devicePixelRatio || 1, 2);
  const MIN_PR = 0.75; // only reached on very weak GPUs
  let pixelRatio = MAX_PR;
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const camTarget = new THREE.Vector3(0, -0.05, 0);

  // ---------- lights ----------
  // Overhead key: warm tungsten-ish spot, the only shadow caster.
  const key = new THREE.SpotLight(0xffd8a8, 0, 14, 0.42, 0.55, 1.4);
  key.position.set(0.35, 4.6, 1.4);
  key.target.position.set(0, -0.3, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 10;
  scene.add(key, key.target);
  const KEY_MAX = 95;

  // Rim lights from behind: gold on one side, cooler white on the other for separation.
  const rimGold = new THREE.SpotLight(0xf1c26a, 0, 10, 0.6, 0.8, 1.5);
  rimGold.position.set(-2.6, 2.2, -2.4);
  rimGold.target.position.set(0, 0.2, 0);
  const rimCool = new THREE.SpotLight(0xdfe6ff, 0, 10, 0.6, 0.8, 1.5);
  rimCool.position.set(2.7, 1.6, -2.2);
  rimCool.target.position.set(0, 0.1, 0);
  scene.add(rimGold, rimGold.target, rimCool, rimCool.target);
  const RIM_GOLD = 60, RIM_COOL = 34;

  // Low warm bounce from the floor, very soft.
  const bounce = new THREE.HemisphereLight(0x2a2418, 0x6b4a1a, 0);
  scene.add(bounce);

  // ---------- floor: receives the spotlight pool and the fighter's shadow ----------
  const floorAlpha = radialTexture([[0, '#fff'], [0.45, '#bbb'], [0.75, '#333'], [1, '#000']]);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 96),
    new THREE.MeshStandardMaterial({ color: 0x15120d, roughness: 0.62, metalness: 0.0, alphaMap: floorAlpha, transparent: true, envMapIntensity: 0.4 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.02;
  floor.receiveShadow = true;
  scene.add(floor);

  // Soft contact shadow right under the feet (shadow maps alone look floaty)
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.9),
    new THREE.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,0.85)'], [0.5, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false })
  );
  contact.material.map.colorSpace = THREE.SRGBColorSpace;
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -1.015;
  scene.add(contact);

  // ---------- volumetric light shaft ----------
  const shaftH = 5.2;
  const shaftGeo = new THREE.CylinderGeometry(0.08, 1.55, shaftH, 64, 1, true);
  shaftGeo.translate(0, -shaftH / 2, 0);
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uI: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){
        vY = -position.y / ${shaftH.toFixed(2)};
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uI; uniform float uTime;
      varying float vY; varying vec3 vN; varying vec3 vV;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      void main(){
        // brighter at the core of the cone, fading at its silhouette and towards the floor
        float core = pow(abs(dot(vN, vV)), 1.6);
        float fall = smoothstep(0.0, 0.08, vY) * (1.0 - smoothstep(0.55, 1.0, vY));
        float shimmer = 0.9 + 0.1 * sin(uTime * 0.7 + vY * 9.0);
        float a = core * fall * shimmer * 0.075 * uI;
        a += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.004 * uI; // dither, avoids banding
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, a);
      }`,
  });
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.position.copy(key.position);
  shaft.lookAt(key.target.position);
  shaft.rotateX(-Math.PI / 2);
  scene.add(shaft);

  // Dust motes that only glow inside the beam
  const dustCount = 420;
  const dustGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(dustCount * 3);
  const seeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 3.2;
    pos[i * 3 + 1] = Math.random() * 4.4 - 1.0;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3.0 + 0.6;
    seeds[i] = Math.random() * 100;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uI: { value: 0 },
      uApex: { value: key.position.clone() }, uAxis: { value: key.target.position.clone().sub(key.position).normalize() }, uTan: { value: Math.tan(0.36) },
    },
    vertexShader: `
      attribute float seed; uniform float uTime; uniform float uPx; uniform vec3 uApex; uniform vec3 uAxis; uniform float uTan;
      varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y - uTime * (0.03 + fract(seed) * 0.04) + 1.0, 4.4) - 1.0;
        p.x += sin(uTime * 0.25 + seed) * 0.12;
        p.z += cos(uTime * 0.21 + seed * 1.3) * 0.12;
        vec3 d = p - uApex;
        float along = dot(d, uAxis);
        float radial = length(d - uAxis * along);
        float inBeam = 1.0 - smoothstep(0.55, 1.05, radial / max(along * uTan, 0.001));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.2 + fract(seed * 7.0) * 2.4) * uPx * (3.2 / -mv.z);
        vA = inBeam * (0.35 + 0.65 * abs(sin(uTime * 0.6 + seed)));
      }`,
    fragmentShader: `
      uniform float uI; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA * 0.7 * uI;
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.66) * a, a);
      }`,
  });
  scene.add(new THREE.Points(dustGeo, dustMat));

  // ---------- fighter ----------
  const rig = new THREE.Group();
  scene.add(rig);
  let fighter = null;
  let loadedAt = 0;

  new GLTFLoader().load(
    canvas.dataset.model || 'assets/models/fighter.glb',
    (gltf) => {
      const model = gltf.scene;
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const m = o.material;
        m.metalness = 0.0;
        m.roughness = 0.48;
        m.envMapIntensity = 0.5;
        // The texture carries baked studio light; tame it so the scene lights do the shaping,
        // and add a sheen term so skin catches the rim lights like real skin.
        m.color.setRGB(0.78, 0.74, 0.7);
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uRim = rimUniform;
          shader.fragmentShader = 'uniform float uRim;\n' + shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 4.0);
            outgoingLight += vec3(1.0, 0.8, 0.5) * fres * 0.22 * uRim;
            #include <opaque_fragment>`
          );
        };
        m.needsUpdate = true;
      });
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const s = 2.05 / size.y;
      model.scale.setScalar(s);
      model.position.set(-center.x * s, -box.min.y * s - 1.02, -center.z * s);
      fighter = new THREE.Group();
      fighter.add(model);
      rig.add(fighter);
      loadedAt = performance.now();
      stage.classList.add('model-ready');
    },
    undefined,
    () => { stage.classList.add('model-failed', 'lit'); }
  );
  const rimUniform = { value: 0 };

  // Fallback: never leave the hero dark if the model is slow
  const litTimer = setTimeout(() => stage.classList.add('lit'), 3500);

  // ---------- interaction: subtle parallax only ----------
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let baseZ = 5.6;
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    // Portrait (phones): come in close so the fighter fills the stage, but keep room
    // either side for the idle turn and the rim lights.
    baseZ = camera.aspect < 0.8 ? Math.min(6.6, Math.max(4.9, 1.9 / camera.aspect)) : 5.6;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(stage);

  let lastFrame = 0, frameAvg = 16, lastChange = performance.now();
  function setPR(v) {
    pixelRatio = Math.max(MIN_PR, Math.min(MAX_PR, v));
    renderer.setPixelRatio(pixelRatio);
    dustMat.uniforms.uPx.value = pixelRatio;
    resize();
    lastChange = performance.now();
  }

  const t0 = performance.now();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) { lastFrame = 0; return; }
    const now = performance.now();
    if (lastFrame) {
      const dt = Math.min(now - lastFrame, 100);
      frameAvg += (dt - frameAvg) * 0.1;
      if (now - lastChange > 1000) {
        if (frameAvg > 20 && pixelRatio > MIN_PR) setPR(pixelRatio - 0.25);
        else if (frameAvg < 13 && pixelRatio < MAX_PR) setPR(pixelRatio + 0.25);
      }
    }
    lastFrame = now;
    const t = (now - t0) / 1000;
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    const scrollP = Math.min(window.scrollY / window.innerHeight, 1);

    // Intro timeline starts once the model is in (seconds since load)
    const it = loadedAt ? (now - loadedAt) / 1000 : 0;
    const speed = reduceMotion ? 6 : 1;
    const k = strike((it * speed - 0.15) / 1.3);           // overhead light strikes
    const rimK = easeInOut((it * speed - 1.3) / 1.2);       // rims sweep on
    const settle = easeOut((it * speed - 0.2) / 2.6);       // fighter turns into pose
    if (loadedAt && it * speed > 1.25 && !stage.classList.contains('lit')) {
      clearTimeout(litTimer);
      stage.classList.add('lit');
    }

    key.intensity = KEY_MAX * k;
    shaftMat.uniforms.uI.value = k;
    dustMat.uniforms.uI.value = k;
    rimGold.intensity = RIM_GOLD * rimK * (1 + Math.sin(t * 0.8) * 0.06);
    rimCool.intensity = RIM_COOL * rimK;
    rimUniform.value = rimK;
    bounce.intensity = 0.55 * k;
    scene.environmentIntensity = 0.35 * rimK;
    shaftMat.uniforms.uTime.value = t;
    dustMat.uniforms.uTime.value = t;

    // Rim lights orbit slightly so highlights slide over the muscles
    const orbit = reduceMotion ? 0 : Math.sin(t * 0.25) * 0.35;
    rimGold.position.x = -2.6 + orbit;
    rimCool.position.x = 2.7 + orbit;

    if (fighter) {
      const idle = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.28;
      fighter.rotation.y = (1 - settle) * -0.9 + settle * (idle + pointer.x * 0.3) + scrollP * 0.9;
      fighter.position.y = reduceMotion ? 0 : Math.sin(t * 1.3) * 0.008; // breathing
    }

    // Camera: slow dolly-in during the intro, gentle parallax afterwards
    camera.position.set(pointer.x * 0.18, 0.15 - pointer.y * 0.08 + scrollP * 0.3, baseZ + (1 - settle) * 0.9);
    camera.lookAt(camTarget);
    renderer.render(scene, camera);
  }
  frame();
}

// Run last, so the helpers above are defined before the first frame.
if (canvas && stage) init();
