import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import manifest from '../assets/it-lab/asset-manifest.json';
import { nextPart } from './game.js';
import { bindLabKeyboard } from './input.js';
import { smoothCameraStep, thirdPersonView, followDelta } from './camera.js';
import { walkPose, smoothFacing } from './walk.js';
import { createCharacterRig, animateCharacter } from './character.js';

const environmentURL = new URL('../assets/it-lab/lab_environment.glb', import.meta.url).href;
const pcURL = new URL('../assets/it-lab/pc_modular.glb', import.meta.url).href;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SPOTS = {
  cabinet: { name: 'Lemari komponen', number: '01', node: 'Cabinet_inventory', anchor: [-4.9, 2.35, -2.8], walk: [-4.9, -1.7] },
  bench: { name: 'Meja rakit', number: '02', node: 'Bench_assembly', anchor: [-2, 1.95, -2.6], walk: [-2, -1.7] },
  desk: { name: 'PC-01', number: '03', node: 'Desk_PC_01', anchor: [-3.8, 1.7, .6], walk: [-2.65, .6] },
  network: { name: 'Rak jaringan', number: '04', node: 'Network_rack', anchor: [3.4, 2.25, -2.9], walk: [3.4, -1.8] },
};
const ACTIVE = { intro: 'cabinet', collect: 'cabinet', carry: 'bench', assemble: 'bench', deploy: 'desk', wire: 'network', test: 'network' };
const INVENTORY_LABELS = [
  ['MOTHERBOARD'], ['PROSESOR'], ['RAM'],
  ['SSD SATA'], ['POWER SUPPLY'], ['PENDINGIN', 'CPU'],
  ['CASING', '+ PANEL'], ['KABEL LAN'], ['KABEL ATX', '24-PIN'],
  ['KABEL EPS', 'CPU'], ['KABEL DATA', 'SATA'], ['KABEL DAYA', 'SATA'],
];

export class LabView {
  constructor(container, callbacks) {
    this.container = container; this.callbacks = callbacks;
    container.dataset.cameraShot = 'lab'; container.setAttribute('aria-busy', 'false');
    this.mode = 'lab'; this.shot = 'lab'; this.cameraEnabled = true; this.keys = new Set(); this.route = []; this.ready = false; this.enabled = true;
    this.lastTime = performance.now(); this.elapsedTime = 0; this.ray = new THREE.Raycaster(); this.pointer = new THREE.Vector2();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.setAttribute('aria-label', 'Laboratorium komputer 3D. Gunakan WASD atau klik penanda area.');
    this.renderer.domElement.tabIndex = 0;
    container.prepend(this.renderer.domElement);
    this.lab = this.makeScene(0xe4eae5); this.studio = this.makeScene(0xe8ede8, true);
    this.labCamera = new THREE.PerspectiveCamera(38, 1, .05, 150);
    this.labCamera.position.set(12, 12, 16);
    this.pcCamera = new THREE.PerspectiveCamera(38, 1, .01, 20);
    this.pcCamera.position.set(-.95, .72, 1.05);
    this.labControls = this.makeControls(this.labCamera, V(0, .5, 0), 2.4, 8);
    this.pcControls = this.makeControls(this.pcCamera, V(0, .245, 0), .32, 3);
    this.pcControls.enablePan = true; this.pcControls.screenSpacePanning = true;
    this.pcControls.panSpeed = .75; this.pcControls.maxPolarAngle = Math.PI * .9;
    this.pcControls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    this.pcControls.enabled = false;
    this.markerLayer = document.createElement('div'); this.markerLayer.className = 'world-markers'; container.append(this.markerLayer);
    this.labels = Object.fromEntries(Object.entries(SPOTS).map(([key, p]) => {
      const button = document.createElement('button'); button.className = 'hotspot';
      button.innerHTML = `<span class="hotspot-number">${p.number}</span><span>${p.name}</span><span class="hotspot-arrow">↗</span>`;
      button.setAttribute('aria-label', `Pergi ke ${p.name}`);
      button.addEventListener('click', () => this.goTo(key)); this.markerLayer.append(button);
      return [key, { element: button, position: V(...p.anchor) }];
    }));
    this.socketLabel = document.createElement('div'); this.socketLabel.className = 'socket-label'; this.socketLabel.innerHTML = '<span class="socket-reticle">+</span><span id="socket-name">Titik pemasangan</span>';
    this.markerLayer.append(this.socketLabel);
    this.portLabels = [];
    this.makePortLabel('Port switch', 'switch'); this.makePortLabel('LAN PC-01', 'pc');
    this.switchPortLabels = Array.from({ length: 8 }, (_, index) => {
      const port = index + 1, element = document.createElement('button');
      element.className = `physical-port ${port === 8 ? 'reserved' : ''}`;
      element.textContent = String(port).padStart(2, '0'); element.hidden = true;
      element.setAttribute('aria-label', `Pasang kabel ke port switch ${String(port).padStart(2, '0')}`);
      element.addEventListener('click', () => this.callbacks.onSwitchPort(port));
      this.markerLayer.append(element); return { port, element };
    });
    this.playerLabel = document.createElement('div'); this.playerLabel.className = 'player-label';
    this.playerLabel.textContent = 'KAMU · WASD'; this.playerLabel.hidden = true;
    this.playerLabel.setAttribute('aria-hidden', 'true'); this.markerLayer.append(this.playerLabel);
    this.bindInput(); this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize()); this.resizeObserver.observe(container);
    this.renderer.setAnimationLoop(() => this.tick());
  }

  makeScene(background, studio = false) {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(background);
    scene.add(new THREE.HemisphereLight(0xddeaff, 0x667267, studio ? 2.1 : 1.15));
    const key = new THREE.DirectionalLight(0xffe5bd, studio ? 3.3 : 2.25); key.position.set(-7, 9, 4);
    key.castShadow = true; key.shadow.mapSize.set(studio ? 1024 : 2048, studio ? 1024 : 2048);
    const size = studio ? 1.5 : 9;
    Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: .1, far: 35 });
    key.shadow.normalBias = studio ? .001 : .025; key.shadow.bias = -.0001; scene.add(key);
    const fill = new THREE.DirectionalLight(0xd8e9ff, studio ? 1.0 : .55); fill.position.set(5, 4, -5); scene.add(fill);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(studio ? 10 : 200, studio ? 10 : 200), new THREE.MeshStandardMaterial({ color: background, roughness: 1 }));
    plane.rotation.x = -Math.PI / 2; plane.position.y = studio ? -.015 : -.185; plane.receiveShadow = true; scene.add(plane);
    return scene;
  }

  makeControls(camera, target, min, max) {
    const controls = new OrbitControls(camera, this.renderer.domElement);
    controls.target.copy(target); controls.minDistance = min; controls.maxDistance = max;
    controls.enableDamping = true; controls.dampingFactor = .12; controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * .47; controls.minPolarAngle = .12;
    controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.update(); controls.saveState(); return controls;
  }

  async load() {
    const loader = new GLTFLoader();
    const [environment, pc] = await Promise.all([loader.loadAsync(environmentURL), loader.loadAsync(pcURL)]);
    this.environment = environment.scene; this.template = pc.scene.getObjectByName('PC_Modular');
    if (!this.template) throw new Error('Root PC_Modular tidak ditemukan pada aset.');
    this.lab.add(this.environment);
    this.labelInventory();
    for (const name of manifest.environment.hideInCutaway) this.environment.getObjectByName(name).visible = false;
    this.environment.traverse(o => { if (o.isMesh) { o.castShadow = !o.name.startsWith('Floor_'); o.receiveShadow = true; if (o.name.startsWith('Window_Glass')) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .25; o.material.depthWrite = false; o.castShadow = false; } } });
    this.player = this.environment.getObjectByName('Character_IT');
    this.player.rotation.set(0, Math.PI, 0);
    const instructor = this.environment.getObjectByName('NPC_lab');
    if (instructor) instructor.position.set(-5.1, 0, -.45);
    this.playerRig = createCharacterRig(this.player);
    if (instructor) this.instructorRig = createCharacterRig(instructor);
    const playerRing = new THREE.Mesh(new THREE.RingGeometry(.28, .32, 32), new THREE.MeshBasicMaterial({ color: 0x4f9f77, side: THREE.DoubleSide, transparent: true, opacity: .85, depthWrite: false }));
    playerRing.rotation.x = -Math.PI / 2; playerRing.position.y = .012; this.player.add(playerRing);
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.inventory = this.environment.getObjectByName('Inventory_box');
    this.carriedBox = this.inventory.clone(true); this.carriedBox.position.set(0, .85, .4); this.player.add(this.carriedBox);
    this.pc = this.template.clone(true); this.studio.add(this.pc);
    this.benchPC = this.template.clone(true); this.benchPC.position.set(-2, .847, -2.57); this.benchPC.rotation.y = THREE.MathUtils.degToRad(125); this.lab.add(this.benchPC);
    this.carriedPC = this.template.clone(true); this.carriedPC.position.set(0, .78, .40); this.player.add(this.carriedPC);
    this.deployedPC = this.template.clone(true); this.lab.add(this.deployedPC);
    this.environment.updateMatrixWorld(true);
    this.environment.getObjectByName('Slot_Desk_PC01').getWorldPosition(this.deployedPC.position);
    for (const root of [this.pc, this.benchPC, this.carriedPC, this.deployedPC]) root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.parts = Object.fromEntries(manifest.assembly.parts.map(p => {
      const object = this.pc.getObjectByName(p.node); if (!object) throw new Error(`Aset komponen ${p.node} tidak ditemukan.`);
      return [p.id, { ...p, object, position: V(...p.installedPosition) }];
    }));
    this.colliders = [
      [-4.9, -2.8, .85, .325], [-2, -2.6, 1.2, .45], [3.4, -2.9, .5, .275],
      ...[-3.8, 0, 3.5].flatMap(x => [[x, .6, .825, .4], [x, 1.55, .24, .24]]),
    ];
    this.ready = true;
  }

  labelInventory() {
    const cabinet = this.environment.getObjectByName('Cabinet_inventory');
    const stickers = cabinet.children.filter(o => /^Package_Label(?:[._]?\d+)?$/.test(o.name))
      .sort((a, b) => b.position.y - a.position.y || a.position.x - b.position.x);
    const makeSign = (lines, width, height, { title = false } = {}) => {
      const canvas = document.createElement('canvas'); canvas.width = title ? 1024 : 512; canvas.height = title ? 128 : 192;
      const context = canvas.getContext('2d');
      if (!title) { context.fillStyle = '#f7f8ed'; context.fillRect(0, 0, 512, 192); }
      context.fillStyle = title ? '#f2f7e7' : '#19383e';
      context.textAlign = 'center'; context.textBaseline = 'middle';
      context.font = `${title ? '600 84px' : lines.length > 1 ? '700 56px' : '700 70px'} "Segoe UI", Arial, sans-serif`;
      lines.forEach((line, index) => context.fillText(line, canvas.width / 2, canvas.height / 2 + (index - (lines.length - 1) / 2) * 66, canvas.width - 42));
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: title }));
    };
    stickers.forEach((sticker, index) => {
      const lines = INVENTORY_LABELS[index]; if (!lines) return;
      sticker.visible = false;
      const sign = makeSign(lines, .30, .112);
      sign.name = `Bekal_Label_${index + 1}`;
      sign.position.copy(sticker.position); sign.position.z += .006;
      cabinet.add(sign);
    });
    const oldTitle = cabinet.getObjectByName('Cabinet_Title');
    if (oldTitle) oldTitle.visible = false;
    const title = makeSign(['BEKAL PRAKTIK'], 1.58, .19, { title: true });
    title.name = 'Bekal_Cabinet_Title'; title.position.set(0, 2.12, .405); cabinet.add(title);
  }

  setState(state) {
    const previous = this.state; this.state = state;
    if (!this.ready) return;
    this.carriedBox.visible = state.stage === 'carry';
    this.inventory.visible = !['carry', 'assemble', 'deploy', 'wire', 'test', 'complete'].includes(state.stage);
    this.carriedPC.visible = state.stage === 'deploy'; this.deployedPC.visible = state.deployed;
    this.benchPC.visible = ['carry', 'assemble'].includes(state.stage);
    for (const part of Object.values(this.parts)) {
      part.object.visible = state.installed.includes(part.id);
      part.object.position.copy(part.position);
      if (previous && !previous.installed.includes(part.id) && state.installed.includes(part.id)) {
        this.snapAnimation = { object: part.object, end: part.position.clone(), start: part.position.clone().add(V(-.09, .04, .025)), progress: 0 };
      }
    }
    for (const [key, p] of Object.entries(this.labels)) p.element.classList.toggle('active', ACTIVE[state.stage] === key);
    if (state.lan && !this.cable) this.drawCable();
    if (!state.lan && this.cable) { this.lab.remove(this.cable); this.cable.geometry.dispose(); this.cable.material.dispose(); this.cable = null; }
    const display = this.environment.getObjectByName('Peripherals_PC01_Display');
    if (state.tested && !this.connectedMaterial) { this.connectedMaterial = display.material.clone(); this.connectedMaterial.color.set(0x0b796b); this.connectedMaterial.emissive.set(0x06564b); }
    this.originalScreenMaterial ??= display.material;
    display.material = state.tested ? this.connectedMaterial : this.originalScreenMaterial;
  }

  restoreCheckpoint(stage) {
    if (!this.player) return;
    const pos = { carry: [-4.9, -1.7], assemble: [-2, -1.7], deploy: [-2, -1.7], wire: [-2.65, .6], test: [3.4, -1.8], complete: [3.4, -1.8] }[stage] || [-4.5, 2.3];
    this.player.position.set(pos[0], 0, pos[1]); this.route = [];
    if (this.shot === 'lab') {
      const view = thirdPersonView(this.player.position);
      this.labCamera.position.set(view.position.x, view.position.y, view.position.z);
      this.labControls.target.set(view.target.x, view.target.y, view.target.z);
      this.labControls.update();
    }
  }

  setMode(mode) {
    const changed = this.mode !== mode;
    this.mode = mode;
    this.labControls.enabled = this.cameraEnabled && mode !== 'assembly' && !this.cameraTransition;
    this.pcControls.enabled = this.cameraEnabled && mode === 'assembly' && !this.drag;
    this.labControls.enablePan = mode === 'detail';
    this.labControls.mouseButtons.LEFT = mode === 'detail' ? THREE.MOUSE.ROTATE : null;
    if (mode !== 'lab') this.route = [];
    if (changed) this.keys.clear();
  }
  setEnabled(enabled, cameraEnabled = enabled) {
    if (!enabled) this.keys.clear();
    this.enabled = enabled; this.cameraEnabled = cameraEnabled;
    this.labControls.enabled = cameraEnabled && this.mode !== 'assembly' && !this.cameraTransition;
    this.pcControls.enabled = cameraEnabled && this.mode === 'assembly' && !this.drag;
  }
  frameLab() {
    this.savedLabView = null;
    const view = thirdPersonView(this.player.position);
    this.animateLabCamera(V(view.position.x, view.position.y, view.position.z), V(view.target.x, view.target.y, view.target.z), 'lab');
  }
  focusCamera(shot) {
    if (!this.ready || this.shot === shot) return;
    const previous = this.shot; this.shot = shot;
    this.container.dataset.cameraShot = shot;
    if (this.player) this.player.visible = ['lab', 'assembly', 'connection'].includes(shot);
    if (shot === 'assembly') return;
    if (shot !== 'lab' && !this.savedLabView && ['lab', 'assembly'].includes(previous)) {
      this.savedLabView = { position: this.labCamera.position.clone(), target: this.labControls.target.clone() };
    }
    let position, target;
    if (shot === 'inventory') {
      target = this.environment.getObjectByName('Cabinet_inventory').getWorldPosition(new THREE.Vector3()).add(V(0, 1.06, .12));
      position = target.clone().add(V(.75, .63, 3.75));
    } else if (shot === 'switch') {
      target = this.environment.getObjectByName('Switch_Lab').getWorldPosition(new THREE.Vector3()).add(V(0, 0, .185));
      position = target.clone().add(V(.10, .25, 1.48));
    } else if (shot === 'pc-port') {
      this.lab.updateMatrixWorld(true);
      target = this.deployedPC.getObjectByName('Socket_LAN_PC01').getWorldPosition(new THREE.Vector3());
      position = target.clone().add(V(-.42, .24, -.88));
    } else if (shot === 'connection') {
      target = V(0, .7, -.8); position = target.clone().add(V(9, 9, 12));
    } else {
      position = this.savedLabView?.position.clone() || this.labCamera.position.clone();
      target = this.savedLabView?.target.clone() || this.labControls.target.clone();
    }
    this.animateLabCamera(position, target, shot);
  }
  animateLabCamera(position, target, shot) {
    // Flush OrbitControls inertia before interpolating position and look-at together.
    this.labControls.enableDamping = false; this.labControls.update();
    this.labControls.minDistance = .2; this.labControls.maxDistance = 40;
    this.labControls.enabled = false;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.container.dataset.cameraShot = shot; this.container.setAttribute('aria-busy', 'true');
    this.cameraTransition = { start: this.labCamera.position.clone(), startTarget: this.labControls.target.clone(), position, target, shot, startedAt: performance.now(), progress: 0, duration: reducedMotion ? .01 : 1.05 };
  }
  updateCameraTransition() {
    const transition = this.cameraTransition; if (!transition) return;
    transition.progress = Math.min(1, (performance.now() - transition.startedAt) / (transition.duration * 1000));
    const progress = smoothCameraStep(transition.progress);
    this.labCamera.position.lerpVectors(transition.start, transition.position, progress);
    this.labControls.target.lerpVectors(transition.startTarget, transition.target, progress);
    if (transition.progress === 1) {
      this.cameraTransition = null;
      this.container.setAttribute('aria-busy', 'false');
      this.labControls.minDistance = transition.shot === 'lab' ? 2.4 : .2;
      this.labControls.maxDistance = transition.shot === 'lab' ? 8 : transition.shot === 'connection' ? 30 : 6;
      this.labControls.enableDamping = true;
      this.labControls.enabled = this.cameraEnabled && this.mode !== 'assembly';
      if (transition.shot === 'lab') this.savedLabView = null;
    }
  }
  cameraTool(tool) {
    this.pcControls.mouseButtons.LEFT = tool === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    this.renderer.domElement.style.cursor = this.mode === 'assembly' ? (tool === 'pan' ? 'move' : 'grab') : this.mode === 'detail' ? 'grab' : '';
  }
  zoomAssembly(factor) {
    const offset = this.pcCamera.position.clone().sub(this.pcControls.target).multiplyScalar(factor);
    offset.clampLength(this.pcControls.minDistance, this.pcControls.maxDistance);
    this.pcCamera.position.copy(this.pcControls.target).add(offset); this.pcControls.update();
  }
  resetAssemblyCamera() { this.pcControls.reset(); }

  makePortLabel(text, id) {
    const button = document.createElement('button'); button.className = 'port-hotspot'; button.innerHTML = `<span>↔</span> ${text}`;
    button.addEventListener('click', () => this.callbacks.onPort(id));
    this.markerLayer.append(button); this.portLabels.push({ id, element: button });
  }

  canStand(x, z) {
    const r = .22;
    return x > -5.65 && x < 5.65 && z > -3.5 && z < 3.5 && !this.colliders.some(([cx, cz, w, d]) => Math.abs(cx - x) < w + r && Math.abs(cz - z) < d + r);
  }

  findPath(target) {
    // A small navigation grid keeps click-to-walk from crossing desks or cabinets.
    const step = .25, cols = 45, rows = 29;
    const key = (x, z) => z * cols + x;
    const grid = p => [Math.max(0, Math.min(cols - 1, Math.round((p.x + 5.5) / step))), Math.max(0, Math.min(rows - 1, Math.round((p.z + 3.5) / step)))];
    const point = (x, z) => V(x * step - 5.5, 0, z * step - 3.5);
    const [sx, sz] = grid(this.player.position), [tx, tz] = grid(target);
    const start = key(sx, sz), goal = key(tx, tz), queue = [[sx, sz]], parents = new Map([[start, null]]);
    for (let head = 0; head < queue.length; head++) {
      const [x, z] = queue[head], k = key(x, z);
      if (k === goal) {
        const path = []; let cursor = k;
        while (cursor !== start) { path.unshift(point(cursor % cols, Math.floor(cursor / cols))); cursor = parents.get(cursor); }
        path.push(target); return path;
      }
      for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const nx = x + dx, nz = z + dz, nk = key(nx, nz), p = point(nx, nz);
        if (nx >= 0 && nx < cols && nz >= 0 && nz < rows && !parents.has(nk) && this.canStand(p.x, p.z)) { parents.set(nk, k); queue.push([nx, nz]); }
      }
    }
    return [];
  }

  goTo(key) {
    if (!this.ready || !this.enabled || this.mode !== 'lab' || !SPOTS[key]) return;
    this.callbacks.onMoveStart?.();
    const spot = SPOTS[key];
    const target = V(spot.walk[0], 0, spot.walk[1]);
    if (target.distanceTo(this.player.position) < .3) return this.callbacks.onInteract(key);
    this.route = this.findPath(target); this.destination = key;
    if (!this.route.length) this.callbacks.onNotice('Jalur terhalang. Dekati area menggunakan WASD.');
  }

  nearest() {
    const targetKey = ACTIVE[this.state?.stage]; if (!targetKey) return null;
    const spot = SPOTS[targetKey];
    return Math.hypot(this.player.position.x - spot.walk[0], this.player.position.z - spot.walk[1]) < 1.05 ? targetKey : null;
  }

  bindInput() {
    this.unbindKeyboard = bindLabKeyboard(window, {
      keys: this.keys,
      ready: () => this.ready,
      enabled: () => this.enabled,
      mode: () => this.mode,
      onMoveStart: () => this.callbacks.onMoveStart?.(),
      stopAutoWalk: () => { this.route = []; },
      onInteract: () => {
        const nearest = this.nearest();
        if (nearest) this.callbacks.onInteract(nearest);
        else this.callbacks.onNotice('Dekati penanda aktif atau klik penandanya untuk berjalan ke sana.');
      },
    });
    this.renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
    this.renderer.domElement.addEventListener('pointerdown', e => {
      this.renderer.domElement.focus({ preventScroll: true });
      this.canvasDown = { x: e.clientX, y: e.clientY, button: e.button };
    });
    this.renderer.domElement.addEventListener('pointerup', e => {
      if (!this.enabled || !this.ready || this.mode !== 'lab' || this.canvasDown?.button !== 0 || Math.hypot(e.clientX - this.canvasDown.x, e.clientY - this.canvasDown.y) > 6) return;
      this.cast(e.clientX, e.clientY, this.labCamera);
      const hit = this.ray.intersectObject(this.environment, true).find(h => {
        let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true;
      });
      if (!hit) return;
      let o = hit.object;
      while (o) { const key = Object.keys(SPOTS).find(k => SPOTS[k].node === o.name); if (key) { this.goTo(key); break; } o = o.parent; }
    });
    window.addEventListener('pointermove', e => {
      if (!this.drag) return;
      this.drag.moved ||= Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > 8;
      if (!this.drag.moved) return;
      this.cast(e.clientX, e.clientY, this.pcCamera);
      const at = this.ray.ray.intersectPlane(this.drag.plane, new THREE.Vector3());
      if (at) this.drag.part.object.position.copy(at).sub(V(...this.drag.part.snapOffset));
      this.drag.part.object.visible = true;
    });
    window.addEventListener('pointerup', e => this.endDrag(e));
    window.addEventListener('pointercancel', () => this.cancelDrag());
  }

  cast(x, y, camera) {
    const r = this.container.getBoundingClientRect(); this.pointer.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); this.ray.setFromCamera(this.pointer, camera);
  }
  startDrag(id, x, y) {
    if (!this.ready || !this.enabled || this.mode !== 'assembly' || this.state.installed.includes(id)) return;
    this.selectedPart = id;
    const part = this.parts[id], target = this.getSocketPosition(); if (!part || !target) return;
    this.drag = { id, part, x, y, moved: false, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(this.pcCamera.getWorldDirection(new THREE.Vector3()), target) };
    this.pcControls.enabled = false; this.keys.clear();
  }
  cancelDrag() {
    if (!this.drag) return;
    this.drag.part.object.position.copy(this.drag.part.position); this.drag.part.object.visible = this.state.installed.includes(this.drag.id); this.drag = null;
    this.pcControls.enabled = this.cameraEnabled && this.mode === 'assembly';
  }
  endDrag(e) {
    if (!this.drag) return;
    const { id, moved } = this.drag, target = this.getSocketPosition();
    const point = target ? this.screenPoint(target, this.pcCamera) : { x: -1000, y: -1000 };
    const rect = this.container.getBoundingClientRect();
    const near = Math.hypot(e.clientX - rect.left - point.x, e.clientY - rect.top - point.y) < 72;
    this.cancelDrag(); this.callbacks.onDrop(id, near, moved);
  }
  getSocketPosition() {
    const expected = this.state.mission && this.state.mission !== 'tutorial' ? this.selectedPart : nextPart(this.state); if (!expected || this.state.installed.includes(expected)) return null;
    const part = this.parts[expected], anchor = this.pc.getObjectByName(part.snapTarget);
    this.pc.updateMatrixWorld(true); return anchor.getWorldPosition(new THREE.Vector3());
  }

  drawCable() {
    this.lab.updateMatrixWorld(true);
    const name = `Socket_LAN_Switch${String(this.state.port).padStart(2, '0')}`;
    const start = this.environment.getObjectByName(name).getWorldPosition(new THREE.Vector3());
    const end = this.deployedPC.getObjectByName('Socket_LAN_PC01').getWorldPosition(new THREE.Vector3());
    const curve = new THREE.CatmullRomCurve3([start, V(start.x + .18, .65, start.z + .3), V(4.25, .05, -2), V(4.25, .05, -.1), V(end.x + .4, .05, -.1), V(end.x + .2, .5, end.z - .18), end]);
    this.cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, .013, 6, false), new THREE.MeshStandardMaterial({ color: 0x0877c5, roughness: .55 }));
    this.cable.castShadow = true; this.lab.add(this.cable);
  }

  screenPoint(position, camera) {
    const p = position.clone().project(camera); return { x: (p.x * .5 + .5) * this.container.clientWidth, y: (-p.y * .5 + .5) * this.container.clientHeight, visible: p.z > -1 && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 };
  }
  positionLabel(element, position, camera, visible) {
    const p = this.screenPoint(position, camera); element.hidden = !visible || !p.visible;
    element.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%, -100%)`;
  }
  resize() {
    const width = this.container.clientWidth, height = this.container.clientHeight;
    this.renderer.setSize(width, height); this.labCamera.aspect = width / height; this.pcCamera.aspect = width / height;
    this.labCamera.updateProjectionMatrix(); this.pcCamera.updateProjectionMatrix();
  }

  tick() {
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, .05); this.lastTime = now; this.elapsedTime += dt;
    if (!this.ready) { this.renderer.render(this.lab, this.labCamera); return; }
    if (this.enabled && this.mode === 'lab') {
      let delta = new THREE.Vector3();
      const dx = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'));
      const dz = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
      if (dx || dz) {
        const forward = this.labCamera.getWorldDirection(new THREE.Vector3()); forward.y = 0; forward.normalize();
        const right = forward.clone().cross(V(0, 1, 0)); delta.copy(forward).multiplyScalar(dz).addScaledVector(right, dx).normalize().multiplyScalar(dt * 2.5);
      } else if (this.route.length) {
        delta.subVectors(this.route[0], this.player.position); delta.y = 0;
        if (delta.length() < .08) { this.route.shift(); delta.set(0, 0, 0); if (!this.route.length) this.callbacks.onInteract(this.destination); }
        else delta.normalize().multiplyScalar(dt * 3);
      }
      let walking = false;
      if (delta.lengthSq()) {
        const p = this.player.position;
        const oldX = p.x, oldZ = p.z;
        if (this.canStand(p.x + delta.x, p.z)) p.x += delta.x;
        if (this.canStand(p.x, p.z + delta.z)) p.z += delta.z;
        walking = p.x !== oldX || p.z !== oldZ;
        this.player.rotation.y = smoothFacing(this.player.rotation.y, Math.atan2(delta.x, delta.z), dt);
      }
      this.walking = walking;
      const nearest = this.nearest(); if (nearest !== this.lastNearest) { this.lastNearest = nearest; this.callbacks.onNearest(nearest); }
    }
    const carrying = this.state.stage === 'carry' || this.state.stage === 'deploy';
    animateCharacter(this.playerRig, walkPose(this.elapsedTime, this.enabled && this.mode === 'lab' && this.walking, this.reducedMotion.matches, carrying), dt);
    if (this.instructorRig) animateCharacter(this.instructorRig, walkPose(this.elapsedTime + 1.7, false, this.reducedMotion.matches), dt);
    if (this.snapAnimation) {
      const a = this.snapAnimation; a.progress = Math.min(1, a.progress + dt * 5); a.object.position.lerpVectors(a.start, a.end, 1 - (1 - a.progress) ** 3);
      if (a.progress === 1) this.snapAnimation = null;
    }
    this.updateCameraTransition();
    if (this.mode === 'lab' && this.shot === 'lab' && !this.cameraTransition) {
      const delta = followDelta(this.labControls.target, this.player.position);
      this.labControls.target.add(V(delta.x, delta.y, delta.z));
      this.labCamera.position.add(V(delta.x, delta.y, delta.z));
    }
    this.labControls.update();
    if (this.mode === 'assembly') {
      if (this.enabled && !this.drag) {
        const dx = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'));
        const dy = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
        if (dx || dy) this.pcControls.pan(-dx * dt * 160, dy * dt * 160);
      }
      this.pcControls.update();
    }
    const labMode = this.mode !== 'assembly';
    this.positionLabel(this.playerLabel, this.player.getWorldPosition(new THREE.Vector3()).add(V(0, (this.player.userData.height_m ?? 1.82) + .13, 0)), this.labCamera, this.mode === 'lab');
    for (const p of Object.values(this.labels)) this.positionLabel(p.element, p.position, this.labCamera, this.mode === 'lab' && !['wire', 'test', 'complete'].includes(this.state.stage));
    const socket = this.mode === 'assembly' ? this.getSocketPosition() : null;
    this.socketLabel.hidden = !socket;
    if (socket) this.positionLabel(this.socketLabel, socket, this.pcCamera, true);
    for (const p of this.portLabels) {
      const node = p.id === 'switch' ? this.environment.getObjectByName(`Socket_LAN_Switch${String(this.state.port || 1).padStart(2, '0')}`) : this.deployedPC.getObjectByName('Socket_LAN_PC01');
      const visible = this.state.stage === 'wire' && (this.shot === 'lab' || (this.shot === 'pc-port' && p.id === 'pc'));
      this.positionLabel(p.element, node.getWorldPosition(new THREE.Vector3()).add(V(0, .055, 0)), this.labCamera, labMode && visible);
      p.element.classList.toggle('selected', p.id === 'switch' && !!this.state.port);
    }
    for (const port of this.switchPortLabels) {
      const node = this.environment.getObjectByName(`Socket_LAN_Switch${String(port.port).padStart(2, '0')}`);
      this.positionLabel(port.element, node.getWorldPosition(new THREE.Vector3()).add(V(0, .065, 0)), this.labCamera, this.shot === 'switch' && this.state.stage === 'wire');
      port.element.classList.toggle('selected', this.state.port === port.port);
    }
    this.renderer.render(labMode ? this.lab : this.studio, labMode ? this.labCamera : this.pcCamera);
  }
}
