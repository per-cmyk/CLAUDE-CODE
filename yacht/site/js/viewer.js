// Scene, camera, lighting and the view modes of the 3D model.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { buildYacht } from './model.js';

const VIEWS = {
  bow: { p: [21, 6.5, 15], t: [0.5, 5.5, 0] },
  profile: { p: [0, 9, 46], t: [0, 9, 0] },
  stern: { p: [-19, 7, 10.5], t: [0, 4, 0] },
  top: { p: [0.01, 44, 0], t: [0, 0, 0] },
  cockpit: { p: [-14.5, 5.2, 5.5], t: [-4.5, 2.2, 0] },
  inside: { p: [-3, 17, 10], t: [-1, 0, 0] },
};

// Cutaway renders of single areas: x-range (m from the stem) kept in view,
// camera offset from the centre of that range [fwd, up, to starboard].
export const AREAS = {
  whole: { name: 'Whole interior', x: [1.2, 17.9], off: [2.4, 15, 10.5], y: -1.6, z: 0.2 },
  owner: { name: 'Owner’s suite', x: [2.9, 6.96], off: [-1.7, 4.9, -4.3], z: 0.2 },
  ownerHead: { name: 'Owner’s head and shower', x: [5.36, 6.96], yr: [0.63, 2.8], off: [1.9, 2.7, -2.4], y: 1.4, z: 0.4 },
  guest: { name: 'Guest cabin, uppers folded down', x: [7.95, 9.92], yr: [-2.8, -0.23], off: [0.45, 2.5, 3.7], y: -1.3, z: 0.5 },
  guestHead: { name: 'Guest and day head', x: [6.95, 7.9], yr: [-2.8, -1.01], off: [-1.5, 2.3, 2.3], y: -1.7, z: 0.4 },
  crew: { name: 'Crew cabin with its own head', x: [7.42, 9.92], yr: [0.99, 2.8], off: [0.3, 2.8, -3.6], y: 1.7, z: 0.5 },
  saloon: { name: 'Deck saloon', x: [9.86, 13.34], off: [3.1, 4.8, 3.9], z: 1.0 },
  galley: { name: 'Galley', x: [11.0, 13.34], off: [-0.8, 3.8, -3.5], y: -1.2, z: 1.2 },
  nav: { name: 'Forward-facing nav station', x: [9.42, 11.4], yr: [0.6, 2.8], off: [-2.6, 1.9, -2.1], y: 1.5, z: 1.7 },
};

export function createViewer(host, labelHost) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

  // sky: a vertical gradient on a big back-facing sphere
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(0x8fb4cf) }, hor: { value: new THREE.Color(0xe6eef2) }, low: { value: new THREE.Color(0x2c4a5c) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 low; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, low, pow(-h, 0.35)); gl_FragColor = vec4(c, 1.0); }',
  }));
  scene.add(sky);

  const sun = new THREE.DirectionalLight(0xfff3e0, 2.6);
  sun.position.set(18, 34, 22); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 30, bottom: -6, near: 1, far: 90 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun, new THREE.HemisphereLight(0xdfeaf2, 0x35505f, 0.55));

  const water = new THREE.Mesh(new THREE.CircleGeometry(380, 48), new THREE.MeshPhysicalMaterial({
    color: 0x1f4a5e, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.72, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; scene.add(water);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 900);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 1.5; controls.maxDistance = 120; controls.maxPolarAngle = Math.PI * 0.93;

  let yacht = null, mode = 'exterior', opts = { sails: true, keelUp: false, labels: false }, variant = 'semi';
  const state = { goal: null };
  const studio = new THREE.Color(0xdfe5e8); let area = null;
  function setArea(key) {
    const a = AREAS[key]; if (!a) return;
    const X0 = 8.95 - a.x[1], X1 = 8.95 - a.x[0], c = new THREE.Vector3((X0 + X1) / 2, a.z, a.y || 0);
    area = { planes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), -X0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), X1)] };
    if (a.yr) area.planes.push(new THREE.Plane(new THREE.Vector3(0, 0, 1), -a.yr[0]), new THREE.Plane(new THREE.Vector3(0, 0, -1), a.yr[1]));
    mode = 'cutaway'; applyMode();
    state.goal = { p: c.clone().add(new THREE.Vector3(...a.off)), t: c };
  }

  function applyMode() {
    if (!yacht) return;
    const g = yacht.groups, M = yacht.materials;
    const walk = mode === 'walk', ext = mode === 'exterior' || walk, xr = mode === 'xray', cut = mode === 'cutaway', int = mode === 'interior' || cut;
    for (const k of ['topsides', 'antifoul', 'stripe', 'transom']) M[k].visible = !cut;
    g.appendages.visible = !cut; sky.visible = !cut; scene.background = cut ? studio : null;
    renderer.clippingPlanes = cut && area ? area.planes : [];
    // inside views keep the glazing, so the windows read as windows and not as open air or wall
    g.deck.visible = g.gear.visible = !int; g.house.visible = true; g.house.traverse((o) => { if (o.isMesh) o.visible = !int || o.material === M.glass; });
    g.rig.visible = !int; g.sails.visible = opts.sails && ext;
    g.interior.visible = !ext || walk;
    water.visible = !int;
    for (const k of ['topsides', 'antifoul', 'stripe', 'transom', 'deck', 'house']) {
      M[k].transparent = xr; M[k].opacity = xr ? 0.16 : 1; M[k].depthWrite = !xr; M[k].needsUpdate = true;
    }
    M.inner.visible = !xr;
    M.glass.opacity = xr ? 0.12 : int ? 0.36 : walk ? 0.3 : 0.82;
    M.glass.color.set(int ? 0x3f9fd0 : 0x0c141a); M.glass.metalness = int ? 0 : 0.6; M.glass.depthWrite = !int;
    M.hullglass.opacity = xr ? 0.12 : 0.9; M.hullglass.transparent = true;
    yacht.keel.position.y = opts.keelUp ? 1.65 : 0;
    renderLabels(true);
  }

  function setVariant(key) {
    variant = key;
    if (yacht) { scene.remove(yacht.root); yacht.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    yacht = buildYacht(key);
    scene.add(yacht.root);
    applyMode();
  }

  function setView(name, instant) {
    const v = VIEWS[name]; if (!v) return;
    state.goal = { p: new THREE.Vector3(...v.p), t: new THREE.Vector3(...v.t) };
    if (instant) { camera.position.copy(state.goal.p); controls.target.copy(state.goal.t); state.goal = null; }
  }

  const labelEls = []; let ptr = null;
  host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); ptr = [e.clientX - r.left, e.clientY - r.top]; });
  host.addEventListener('pointerleave', () => { ptr = null; });
  function renderLabels(rebuild) {
    if (!labelHost) return;
    if (rebuild) {
      labelHost.textContent = ''; labelEls.length = 0;
      if (yacht && mode !== 'exterior') for (const l of yacht.labels) {
        if (mode === 'cutaway' && area && area.planes.some((pl) => pl.distanceToPoint(l.pos) < 0)) continue;
        const el = document.createElement('span'); el.className = 'tag3d'; el.textContent = l.text;
        labelHost.appendChild(el); labelEls.push({ el, pos: l.pos });
      }
    }
    const w = host.clientWidth, h = host.clientHeight, v = new THREE.Vector3();
    // unless all labels are switched on, only the one nearest the pointer shows
    let near = null, best = 70 * 70;
    for (const l of labelEls) {
      v.copy(l.pos).project(camera);
      l.on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; l.sx = (v.x + 1) / 2 * w; l.sy = (1 - v.y) / 2 * h;
      if (l.on && ptr) { const d = (l.sx - ptr[0]) ** 2 + (l.sy - 14 - ptr[1]) ** 2; if (d < best) { best = d; near = l; } }
    }
    for (const l of labelEls) {
      const on = l.on && (opts.labels || l === near);
      l.el.style.display = on ? '' : 'none'; v.x = l.sx / w * 2 - 1; v.y = 1 - l.sy / h * 2;
      if (on) l.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px)`;
    }
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // keep the whole boat in frame on narrow screens
    camera.fov = w / h < 1 ? 52 : 32; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);

  renderer.domElement.addEventListener('pointerdown', () => { state.goal = null; });
  function tick() {
    if (state.goal) {
      camera.position.lerp(state.goal.p, 0.09); controls.target.lerp(state.goal.t, 0.09);
      if (camera.position.distanceTo(state.goal.p) < 0.05) state.goal = null;
    }
    controls.update(); renderer.render(scene, camera); renderLabels(false);
    requestAnimationFrame(tick);
  }

  resize(); setVariant(variant); setView('bow', true); tick();
  return {
    setVariant, setView, setArea,
    // scripted camera for renders and the walk-through film
    pose(p, t, fov) { state.goal = null; camera.position.set(...p); controls.target.set(...t); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } controls.update(); },
    get yacht() { return yacht; },
    cameraState() { return { p: camera.position.toArray(), t: controls.target.toArray() }; },
    // rotate a saved view about the vertical through its target, by degrees
    spin(base, deg, zoom = 1) { const o = new THREE.Vector3(...base.p).sub(new THREE.Vector3(...base.t)).multiplyScalar(zoom).applyAxisAngle(new THREE.Vector3(0, 1, 0), deg * Math.PI / 180); camera.position.set(...base.t).add(o); controls.target.set(...base.t); controls.update(); },
    snap() { if (state.goal) { camera.position.copy(state.goal.p); controls.target.copy(state.goal.t); state.goal = null; } },
    setMode(m) { mode = m; applyMode(); },
    setOption(k, v) { opts[k] = v; applyMode(); },
    get variant() { return variant; },
  };
}
