import './style.css';
import { LabView } from './scene.js';
import { freshState, transition, restoreState, SAVE_KEY, PARTS, ORDER, hasKit, nextPart, MISSIONS, missionState, scoreResult } from './game.js';
import { sceneInputEnabled } from './input.js';
import { cameraShot } from './camera.js';
import clickSound from '../assets/audio/click.wav';
import successSound from '../assets/audio/success.wav';
import errorSound from '../assets/audio/error.wav';

const icons = {
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 1v5m6-5v5M9 18v5m6-5v5M1 9h5m-5 6h5m12-6h5m-5 6h5"/><rect x="10" y="10" width="4" height="4" rx=".5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3h.01"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 8M3 3v7h7"/>',
  box: '<path d="m3 7 9-4 9 4v11l-9 4-9-4Zm0 0 9 4 9-4M12 11v11M7 5l10 5"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  power: '<path d="M12 2v10M6.2 5.5a9 9 0 1 0 11.6 0"/>',
  network: '<rect x="3" y="3" width="7" height="6" rx="1"/><rect x="14" y="15" width="7" height="6" rx="1"/><path d="M6.5 9v7H14m3.5-1V8H10"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.chip}</svg>`;

document.querySelector('#app').innerHTML = `
  <header class="app-header">
    <a class="brand" href="./" aria-label="IT Lab Simulator"><span class="brand-mark">${icon('chip')}</span><span><b>IT LAB<span class="brand-dot">.</span></b><small>SIMULATOR PRAKTIK</small></span></a>
    <div class="header-course"><span class="course-index">01</span><span>Rakit & hubungkan<small>TEKNIK KOMPUTER DAN JARINGAN</small></span></div>
    <nav class="header-actions" aria-label="Menu"><button class="prototype-badge" data-action="missions"><i></i> Pilih misi</button><button class="plain-button" data-action="sound" aria-pressed="true" title="Matikan suara">♪ <span>Suara aktif</span></button><button class="plain-button" data-action="help">${icon('help')}<span>Panduan</span></button><button class="icon-button" data-action="reset-dialog" aria-label="Ulang praktik">${icon('reset')}</button></nav>
  </header>
  <main id="game" data-stage="loading">
    <div id="viewport"></div>
    <aside id="mission" class="mission-card"></aside>
    <aside id="panel" class="detail-panel" hidden></aside>
    <div class="scene-caption"><span class="eyebrow" id="scene-eyebrow">LAB KOMPUTER / A-01</span><strong id="scene-title">Ruang untuk mencoba.</strong><span id="scene-subtitle">Klik penanda area untuk mulai menjelajah.</span></div>
    <button id="context-action" class="context-action" hidden><kbd>E</kbd><span>Interaksi</span>${icon('arrow')}</button>
    <button class="overview-button" data-action="overview" aria-label="Kembalikan kamera ke tampilan lab"><span>⌖</span> Tampilan lab</button>
    <div id="camera-tools" class="camera-tools" role="group" aria-label="Kontrol kamera perakitan" hidden>
      <button data-camera="orbit" aria-pressed="true">↻ Putar</button>
      <button data-camera="pan" aria-pressed="false">✥ Geser</button>
      <span class="camera-divider"></span>
      <button data-camera="zoom-in" aria-label="Perbesar model">+</button>
      <button data-camera="zoom-out" aria-label="Perkecil model">−</button>
      <button data-camera="reset" aria-label="Reset kamera perakitan">⌖ Reset</button>
    </div>
    <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
    <div id="loading" class="loading-screen"><span class="loader-symbol">${icon('chip')}</span><h1>Menyiapkan laboratorium<span>.</span></h1><p>Memuat ruang lab dan komponen komputer 3D…</p><div class="loading-track"><i></i></div><small>IT LAB SIMULATOR · SMK TKJ</small></div>
  </main>
  <footer class="app-footer"><div class="controls-hint"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Bergerak</span><span><b>↔</b> Drag kanan: putar</span><span>↕ Scroll: zoom</span><span><kbd>E</kbd> Interaksi</span></div><span id="save-status"><i></i> Progres tersimpan lokal</span></footer>
  <dialog id="help-dialog"><button class="dialog-close icon-button" data-action="close-dialog" aria-label="Tutup panduan">${icon('close')}</button><span class="eyebrow">PANDUAN PRAKTIK</span><h2>Belajar dengan mencoba.</h2><p>Siapkan satu komputer sampai terhubung ke jaringan lab. Semua perangkat dan koneksi pada latihan ini disimulasikan.</p><ol class="help-list"><li><b>Ambil komponen</b><span>Klik penanda lemari. Karakter akan berjalan ke sana. Ambil satu set komponen.</span></li><li><b>Rakit di meja</b><span>Seret komponen ke tanda +, atau pilih komponen lalu tekan Pasang. Ikuti urutan dan jalankan uji daya.</span></li><li><b>Pasang dan hubungkan</b><span>Tempatkan PC di meja PC-01. Pilih port switch 01–07, lalu klik port LAN PC.</span></li><li><b>Uji hasilnya</b><span>Jalankan pemeriksaan link, DHCP, dan gateway virtual.</span></li></ol><p class="muted">WASD untuk berjalan, drag tombol kanan mouse untuk memutar kamera, scroll untuk zoom. Esc menutup panel. Refresh melanjutkan progres.</p><button class="primary-button" data-action="close-dialog">Mengerti ${icon('check')}</button></dialog>
  <dialog id="reset-dialog"><span class="eyebrow">ULANG PRAKTIK</span><h2>Mulai dari awal?</h2><p>Progres tutorial pada browser ini akan dikosongkan.</p><div class="button-row"><button class="secondary-button" data-action="close-dialog">Batal</button><button class="primary-button" data-action="reset">Ya, ulangi</button></div></dialog>
  <dialog id="missions-dialog"><button class="dialog-close icon-button" data-action="close-dialog" aria-label="Tutup daftar misi">${icon('close')}</button><span class="eyebrow">PILIH MISI</span><h2>Siap mencoba?</h2><p>Memilih misi akan mengganti progres misi yang sedang berjalan. Hasil terbaik tetap tersimpan di browser ini.</p><div id="mission-options"></div></dialog>
`;

let storageOK = true;
let state;
try { state = restoreState(localStorage.getItem(SAVE_KEY)); } catch { state = freshState(); storageOK = false; }
let ui = { panel: ({ intro: 'intro', assemble: 'assembly', test: 'network', complete: 'complete' })[state.stage] || null, selected: nextPart(state), testing: false, testStep: 0, nearest: null };
let view, toastTimer, testTimer;
let soundEnabled = true;
try { soundEnabled = localStorage.getItem('it-lab-sound') !== 'off'; } catch { /* Keep sound available for this session. */ }
const sounds = { click: clickSound, success: successSound, error: errorSound };
function playSound(kind) {
  if (!soundEnabled) return;
  try {
    const audio = new Audio(sounds[kind]); audio.volume = kind === 'click' ? .22 : .3;
    audio.play().catch(() => {});
  } catch { /* Audio is optional. */ }
}
function updateSoundButton() {
  const button = document.querySelector('[data-action="sound"]');
  button.setAttribute('aria-pressed', String(soundEnabled));
  button.title = soundEnabled ? 'Matikan suara' : 'Aktifkan suara';
  button.querySelector('span').textContent = soundEnabled ? 'Suara aktif' : 'Suara mati';
}
updateSoundButton();
let best = {};
try { best = JSON.parse(localStorage.getItem('it-lab-best-v1') || '{}') || {}; } catch { best = {}; }
const independent = () => !!state.mission && state.mission !== 'tutorial';
const $ = id => document.getElementById(id);
const names = { cabinet: 'Opsi komponen', bench: 'Mulai merakit', desk: 'Tempatkan PC-01', network: 'Panel jaringan' };

function notify(message, error = false) {
  if (!message) return;
  clearTimeout(toastTimer); $('toast').textContent = message; $('toast').classList.toggle('error', error); $('toast').hidden = false;
  toastTimer = setTimeout(() => $('toast').hidden = true, 4300);
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { storageOK = false; }
  $('save-status').innerHTML = `<i class="${storageOK ? '' : 'offline'}"></i>${storageOK ? 'Progres tersimpan lokal' : 'Progres hanya untuk sesi ini'}`;
}
function send(action, { silent = false } = {}) {
  const result = transition(state, action); state = result.state;
  if (!silent && (!result.ok || ['POWER_TEST', 'NETWORK_TEST'].includes(action.type))) playSound(result.ok ? 'success' : 'error');
  if (result.ok) {
    ui.cameraFocus = null;
    if (action.type === 'START') ui.panel = null;
    if (action.type === 'CARRY') ui.panel = null;
    if (action.type === 'ASSEMBLE') { ui.panel = 'assembly'; ui.selected = nextPart(state); }
    if (action.type === 'INSTALL') ui.selected = nextPart(state);
    if (action.type === 'REMOVE') ui.selected = action.id;
    if (action.type === 'POWER_TEST') ui.panel = state.stage === 'complete' ? 'complete' : null;
    if (['DEPLOY', 'CONNECT'].includes(action.type)) ui.panel = 'network';
    if (action.type === 'NETWORK_TEST') ui.panel = 'complete';
  }
  if (result.ok && state.stage === 'complete') {
    const id = state.mission || 'tutorial', score = scoreResult(state);
    if (!best[id] || score > best[id].score) best[id] = { score };
    try { localStorage.setItem('it-lab-best-v1', JSON.stringify(best)); } catch { storageOK = false; }
  }
  save(); render();
  if (!silent) notify(result.message, !result.ok);
  return result.ok;
}

const instructions = {
  intro: ['Misi pertamamu.', 'Siapkan satu PC untuk praktikum hari ini.'],
  collect: ['Mulai dari komponen.', 'Klik lemari komponen, lalu ambil semua kebutuhan PC.'],
  carry: ['Bawa ke meja rakit.', 'Kotak sudah lengkap. Klik penanda meja rakit.'],
  assemble: ['Rakit dengan teliti.', 'Pasang komponen sesuai urutan, lalu lakukan uji daya.'],
  deploy: ['Siapkan workstation.', 'Klik penanda PC-01 untuk meletakkan komputer.'],
  wire: ['Hubungkan ke jaringan.', 'Pilih port switch, lalu klik port LAN PC-01.'],
  test: ['Pastikan terhubung.', 'Jalankan tes link, DHCP, dan gateway virtual.'],
  complete: ['Siap untuk praktikum.', 'Satu komputer berhasil dirakit dan terhubung.'],
};

function render() {
  const partsScroll = $('mission').querySelector('.parts-list')?.scrollTop || 0;
  const assembling = ui.panel === 'assembly';
  const shot = cameraShot({ panel: ui.panel, stage: state.stage, port: state.port, focus: ui.cameraFocus });
  $('game').dataset.stage = state.stage; $('game').classList.toggle('assembly-mode', assembling);
  const done = [hasKit(state) && state.stage !== 'collect', state.assembled, state.deployed, state.lan, state.tested];
  const completed = done.filter(Boolean).length;
  const steps = ['Ambil komponen', 'Rakit komputer', 'Tempatkan PC', 'Hubungkan LAN', 'Uji koneksi'];
  const current = done.findIndex(v => !v);
  if (assembling) {
    $('mission').className = 'mission-card parts-card';
    $('mission').innerHTML = `<div class="card-topline"><span class="eyebrow">MEJA PERAKITAN</span><span class="counter">${state.installed.length - 1}/${ORDER.length}</span></div><h2>Komponen PC<span>.</span></h2><p class="card-description">Seret ke tanda + atau pilih lalu pasang.</p><div class="parts-list">${ORDER.map(id => {
      const part = PARTS.find(p => p.id === id), installed = state.installed.includes(id);
      return `<button class="part-button ${ui.selected === id ? 'selected' : ''} ${installed ? 'installed' : ''}" data-part="${id}" ${installed && !independent() ? 'disabled' : ''} aria-label="Pilih ${part.name}"><span class="part-symbol">${part.short}</span><span>${part.name}<small>${installed ? 'Terpasang' : !independent() && nextPart(state) === id ? 'Langkah berikutnya' : 'Belum terpasang'}</small></span><span class="part-status">${installed ? icon('check') : '⋮⋮'}</span></button>`;
    }).join('')}</div><button class="text-button back-button" data-action="back">← Kembali ke lab</button>`;
  } else {
    $('mission').className = 'mission-card';
    $('mission').innerHTML = `<div class="card-topline"><span class="eyebrow">PRAKTIK 01</span><span class="level-chip">PEMULA</span></div><h2>${instructions[state.stage][0]}</h2><p class="card-description">${instructions[state.stage][1]}</p><div class="progress-label"><span>Progres praktik</span><strong>${completed}/5</strong></div><div class="progress-track"><i style="width:${completed * 20}%"></i></div><ol class="mission-steps">${steps.map((step, i) => `<li class="${done[i] ? 'done' : i === current ? 'current' : ''}"><span class="step-dot">${done[i] ? icon('check') : String(i + 1).padStart(2, '0')}</span><span>${step}${i === current ? '<small>SEDANG DIKERJAKAN</small>' : ''}</span>${i === current ? '<b class="step-arrow">↗</b>' : ''}</li>`).join('')}</ol><div class="mission-note">${icon('help')}<span>Tak perlu terburu-buru.<br>Kesalahan bisa diperbaiki.</span></div>`;
  }
  const partsList = $('mission').querySelector('.parts-list');
  if (partsList) {
    partsList.scrollTop = partsScroll;
    const selected = partsList.querySelector(`[data-part="${ui.selected}"]`);
    if (selected) {
      const top = selected.offsetTop - partsList.offsetTop;
      if (top < partsList.scrollTop) partsList.scrollTop = top;
      else if (top + selected.offsetHeight > partsList.scrollTop + partsList.clientHeight) partsList.scrollTop = top + selected.offsetHeight - partsList.clientHeight;
    }
  }
  renderPanel();
  const activeMission = MISSIONS.find(m => m.id === (state.mission || 'tutorial'));
  if (state.mission && state.mission.startsWith('repair-') && !assembling) $('mission').querySelector('.card-description').textContent = activeMission.description;
  const closeup = {
    inventory: ['LEMARI INVENTARIS', 'Pilih bekal praktik.', 'Lihat komponen dari dekat, lalu masukkan ke kotak.'],
    switch: ['KONEKSI LAN / SWITCH', 'Mulai dari port switch.', 'Klik nomor port di model 3D atau panel jaringan.'],
    'pc-port': ['KONEKSI LAN / PC-01', 'Sambungkan ke komputer.', 'Klik penanda port RJ45 di belakang PC.'],
    connection: ['PENGUJIAN / PC-01', 'Ikuti jalur koneksinya.', 'Kabel terpasang. Uji link, DHCP, dan gateway virtual.'],
  }[shot];
  $('scene-eyebrow').textContent = assembling ? 'MODE PERAKITAN / PC-01' : 'LAB KOMPUTER / A-01';
  $('scene-title').textContent = assembling ? 'Setiap komponen punya tempat.' : 'Ruang untuk mencoba.';
  $('scene-subtitle').textContent = assembling ? 'Drag: putar · Shift + drag / WASD: geser · Scroll: zoom' : 'Klik penanda untuk berjalan otomatis.';
  if (closeup) [$('scene-eyebrow').textContent, $('scene-title').textContent, $('scene-subtitle').textContent] = closeup;
  $('game').classList.toggle('detail-mode', !!closeup);
  $('camera-tools').hidden = !assembling;
  for (const tool of $('camera-tools').querySelectorAll('[aria-pressed]')) tool.setAttribute('aria-pressed', String(tool.dataset.camera === (ui.cameraTool || 'orbit')));
  document.querySelector('.controls-hint').innerHTML = assembling
    ? '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Geser kamera</span><span>Drag: putar · Shift + drag: geser</span><span>↕ Scroll: zoom</span>'
    : closeup ? '<span>Drag: lihat dari sisi lain</span><span>Shift + drag: geser kamera</span><span>↕ Scroll: zoom</span><span>Tampilan lab: kembali menjelajah</span>'
    : '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Bergerak</span><span><b>↔</b> Drag kanan: putar</span><span>↕ Scroll: zoom</span><span><kbd>E</kbd> Interaksi</span>';
  renderContext();
  if (view?.ready) {
    view.selectedPart = ui.selected; view.setState(state); view.setMode(assembling ? 'assembly' : shot === 'lab' ? 'lab' : 'detail');
    view.focusCamera(shot); updateEnabled();
  }
  if (view?.ready) view.cameraTool(assembling ? (ui.cameraTool || 'orbit') : 'orbit');
  const expected = PARTS.find(p => p.id === (independent() ? ui.selected : nextPart(state)) && !state.installed.includes(p.id));
  if ($('socket-name')) $('socket-name').textContent = expected ? `Pasang ${expected.name}` : 'Lengkap';
}

function panelHeader(kicker, title, closable = true) {
  return `<div class="card-topline"><span class="eyebrow">${kicker}</span>${closable ? `<button class="icon-button small" data-action="back" aria-label="Tutup panel">${icon('close')}</button>` : '<span class="tiny-dot"></span>'}</div><h2>${title}</h2>`;
}
function renderPanel() {
  const panel = $('panel'); panel.hidden = !ui.panel;
  if (panel.dataset.kind !== ui.panel) panel.scrollTop = 0;
  panel.dataset.kind = ui.panel;
  panel.className = `detail-panel panel-${ui.panel}`;
  if (!ui.panel) { panel.innerHTML = ''; return; }
  if (ui.panel === 'intro') {
    panel.innerHTML = `${panelHeader('PESAN KEPALA LAB', 'Lab siap.<br>Sekarang giliranmu.', false)}<div class="mentor"><span class="mentor-avatar">${icon('chip')}</span><span><b>Kepala laboratorium</b><small>SMK · Teknik Komputer dan Jaringan</small></span></div><p>“Bantu siapkan satu komputer untuk praktikum. Rakit komponennya, letakkan di meja, lalu hubungkan ke jaringan lab.”</p><div class="intro-facts"><span><b>01</b> komputer</span><span><b>05</b> tahapan</span><span><b>∞</b> kesempatan</span></div><button class="primary-button" data-action="start">Mulai ${state.mission === 'independent' ? 'praktik mandiri' : 'tutorial'} ${icon('arrow')}</button><button class="secondary-button full" data-action="missions">Pilih misi lain</button><p class="panel-footnote">Klik penanda area untuk berjalan otomatis.<br>Kamu juga bisa memakai WASD.</p>`;
  } else if (ui.panel === 'inventory') {
    panel.innerHTML = `${panelHeader('LEMARI INVENTARIS', 'Pilih bekal praktik.')}<p class="card-description">${state.inventory.length} dari ${PARTS.length} item masuk ke kotak.</p><div class="inventory-list">${PARTS.map(p => `<button class="inventory-item ${state.inventory.includes(p.id) ? 'collected' : ''}" data-collect="${p.id}" ${state.inventory.includes(p.id) ? 'disabled' : ''}><span class="part-symbol">${p.short}</span><span>${p.name}<small>${state.inventory.includes(p.id) ? 'Sudah diambil' : p.info}</small></span><span>${state.inventory.includes(p.id) ? '✓' : '+'}</span></button>`).join('')}</div><button class="secondary-button full" data-action="collect-all" ${hasKit(state) ? 'disabled' : ''}>${icon('box')} Ambil satu set</button><button class="primary-button" data-action="carry" ${hasKit(state) ? '' : 'disabled'}>Bawa ke meja rakit ${icon('arrow')}</button>`;
  } else if (ui.panel === 'assembly') {
    const part = PARTS.find(p => p.id === ui.selected), expected = PARTS.find(p => p.id === nextPart(state));
    const installed = part && state.installed.includes(part.id);
    panel.innerHTML = `${panelHeader('LANGKAH PERAKITAN', independent() ? 'Periksa rakitan<span>.</span>' : expected ? `Pasang ${expected.name.toLowerCase()}<span>.</span>` : 'Rakitan lengkap<span>.</span>')}<div class="assembly-illustration"><span>${icon(part ? 'chip' : 'check')}</span><small>${part?.short || 'SIAP DIUJI'}</small></div><span class="eyebrow">${part ? 'KOMPONEN DIPILIH' : 'PERIKSA RAKITAN'}</span><h3>${part?.name || 'Lakukan uji daya'}</h3><p class="part-info">${part?.info || 'Periksa hasil rakitan sebelum melakukan uji daya.'}</p>${part ? `<button class="primary-button" data-action="${installed ? 'remove' : 'install'}">${installed ? 'Lepas komponen' : 'Pasang komponen'} ${icon('arrow')}</button>` : ''}<div class="assembly-help"><span>+</span><p>Pilih komponen atau seret ke tanda +. Komponen terpasang dapat dipilih untuk dilepas dalam praktik mandiri.</p></div><button class="secondary-button full" data-action="power-test">${icon('power')} Uji daya PC</button>${independent() ? '<button class="text-button" data-action="hint">Minta petunjuk (−10 nilai)</button>' : ''}<p class="panel-footnote">Simulasi perakitan disederhanakan untuk pembelajaran.</p>`;
  } else if (ui.panel === 'network') {
    const tested = ui.testing ? ui.testStep : state.tested ? 3 : 0;
    panel.innerHTML = `${panelHeader('JARINGAN LAB', state.stage === 'wire' ? 'Dua port.<br>Satu sambungan.' : 'Periksa koneksinya.')}<p class="card-description">Router sekolah → switch lab → PC-01</p><div class="network-device"><span class="eyebrow">SWITCH LAB · PILIH PORT</span><div class="switch-ports">${Array.from({ length: 8 }, (_, i) => `<button data-port="${i + 1}" class="port-button ${state.port === i + 1 ? 'chosen' : ''} ${i === 7 ? 'uplink' : ''}" ${state.stage !== 'wire' || ui.testing ? 'disabled' : ''} aria-label="Port switch ${String(i + 1).padStart(2, '0')}"><span>▥</span>${String(i + 1).padStart(2, '0')}</button>`).join('')}</div><small>Port 08: uplink router, sudah terpakai.</small></div><div class="connection-line ${state.lan ? 'linked' : ''}"><i></i><span>${state.lan ? 'KABEL TERPASANG' : state.port ? 'PILIH PORT PC BERIKUTNYA' : 'BELUM TERHUBUNG'}</span><i></i></div><button class="pc-port-button ${state.lan ? 'linked' : ''}" data-action="connect" ${state.stage !== 'wire' || ui.testing ? 'disabled' : ''}>${icon('network')}<span><b>Port LAN PC-01</b><small>${state.lan ? 'Tersambung ke switch ' + String(state.port).padStart(2, '0') : 'Klik setelah memilih port switch'}</small></span><b>${state.lan ? '✓' : '↗'}</b></button><div class="network-tests">${[['Link fisik', 'Port aktif & kabel terpasang'], ['Konfigurasi DHCP', 'IP virtual: 192.168.10.11'], ['Gateway', '192.168.10.1 dapat dijangkau']].map(([name, detail], i) => `<div class="test-row ${tested > i ? 'passed' : ui.testing && tested === i ? 'running' : ''}"><span>${tested > i ? '✓' : ui.testing && tested === i ? '◌' : '○'}</span><span>${name}<small>${tested > i ? detail : ui.testing && tested === i ? 'Memeriksa…' : 'Menunggu pemeriksaan'}</small></span></div>`).join('')}</div><button class="primary-button" data-action="network-test" ${state.stage !== 'test' || ui.testing ? 'disabled' : ''}>${ui.testing ? 'Sedang memeriksa…' : 'Jalankan tes jaringan'} ${icon('arrow')}</button><p class="panel-footnote">Tes jaringan virtual, tanpa koneksi ke perangkat nyata.</p>`;
  } else if (ui.panel === 'complete') {
    const mission = MISSIONS.find(m => m.id === (state.mission || 'tutorial'));
    const seconds = state.startedAt && state.finishedAt ? Math.max(0, Math.floor((state.finishedAt - state.startedAt) / 1000)) : null;
    panel.innerHTML = `${panelHeader('MISI SELESAI', 'Kerja bagus,<br>teknisi<span>!</span>', false)}<div class="success-seal">${icon('check')}</div><p>${mission.name} berhasil diselesaikan.</p><div class="result-stats"><span><strong>${scoreResult(state)}</strong>Nilai / 100</span><span><strong>${state.mistakes}</strong>Kesalahan</span><span><strong>${state.hints || 0}</strong>Petunjuk</span></div><p>${seconds === null ? 'Waktu tidak tersedia untuk progres lama.' : `Waktu: ${Math.floor(seconds / 60)} menit ${seconds % 60} detik.`} Nilai terbaik: ${best[state.mission || 'tutorial']?.score ?? scoreResult(state)}.</p><button class="primary-button" data-action="missions">Pilih misi berikutnya ${icon('arrow')}</button><button class="text-button" data-action="back">Jelajahi lab</button>`;
  }
  if (ui.panel === 'network') {
    const activeShot = cameraShot({ panel: ui.panel, stage: state.stage, port: state.port, focus: ui.cameraFocus });
    const tabs = [['switch', 'Lihat switch'], ['pc-port', 'Lihat port PC'], ['connection', 'Lihat kabel']];
    panel.querySelector('.card-description').insertAdjacentHTML('afterend', `<div class="focus-tabs" role="group" aria-label="Fokus kamera jaringan">${tabs.map(([id, text]) => `<button data-focus="${id}" aria-pressed="${id === activeShot}">${text}</button>`).join('')}</div>`);
    if (independent() && state.stage === 'wire') panel.insertAdjacentHTML('beforeend', '<button class="text-button" data-action="hint">Minta petunjuk (−10 nilai)</button>');
  }
}

function renderContext() {
  const button = $('context-action');
  button.hidden = !ui.nearest || !!ui.panel || state.stage === 'complete' || state.stage === 'intro';
  button.querySelector('span').textContent = names[ui.nearest] || 'Interaksi';
}
function updateEnabled() {
  const dialogOpen = !!document.querySelector('dialog[open]');
  view?.setEnabled(sceneInputEnabled(ui.panel, dialogOpen), !dialogOpen && ui.panel !== 'complete');
}
function interact(key) {
  if (key === 'cabinet') {
    if (state.stage === 'collect') ui.panel = 'inventory';
    else return notify('Komponen untuk tutorial ini sudah ada di kotak.');
  } else if (key === 'bench') {
    if (state.stage === 'carry') return send({ type: 'ASSEMBLE' });
    if (state.stage === 'assemble') ui.panel = 'assembly';
    else return notify(state.assembled ? 'Rakitan sudah lolos uji daya.' : 'Ambil komponen di lemari terlebih dahulu.');
  } else if (key === 'desk') {
    if (state.stage === 'deploy') return send({ type: 'DEPLOY', station: 'PC-01' });
    return notify(state.deployed ? 'PC-01 sudah ditempatkan di meja ini.' : 'Rakit dan uji daya PC terlebih dahulu.');
  } else if (key === 'network') {
    if (['wire', 'test', 'complete'].includes(state.stage)) ui.panel = state.stage === 'complete' ? 'complete' : 'network';
    else return notify('Rakitan dan penempatan PC harus selesai dahulu.');
  }
  render();
}
function networkTest() {
  if (state.stage !== 'test' || ui.testing) return;
  ui.testing = true; ui.testStep = 0; render();
  const advance = () => {
    ui.testStep++;
    if (ui.testStep <= 3) { render(); testTimer = setTimeout(advance, 650); }
    else { ui.testing = false; send({ type: 'NETWORK_TEST' }); }
  };
  testTimer = setTimeout(advance, 650);
}

document.addEventListener('pointerdown', e => {
  const part = e.target.closest('[data-part]');
  if (part && e.button === 0 && !part.disabled) {
    e.preventDefault();
    if (state.installed.includes(part.dataset.part)) { ui.selected = part.dataset.part; render(); }
    else view?.startDrag(part.dataset.part, e.clientX, e.clientY);
  }
});
document.addEventListener('click', e => {
  const clicked = e.target.closest('button');
  if (clicked && !clicked.disabled) playSound('click');
}, true);
document.addEventListener('click', e => {
  const mission = e.target.closest('[data-mission]');
  if (mission) {
    clearTimeout(testTimer); state = missionState(mission.dataset.mission);
    ui = { panel: state.stage === 'assemble' ? 'assembly' : state.stage === 'wire' ? 'network' : 'intro', selected: state.stage === 'assemble' ? null : nextPart(state), testing: false, testStep: 0, nearest: null };
    $('missions-dialog').close(); view?.cancelDrag(); view?.restoreCheckpoint(state.stage); view?.frameLab(); save(); render(); notify('Misi baru siap dimainkan.'); return;
  }
  const focus = e.target.closest('[data-focus]');
  if (focus && state.deployed) { ui.cameraFocus = focus.dataset.focus; render(); return; }
  const camera = e.target.closest('[data-camera]');
  if (camera && view?.ready) {
    const action = camera.dataset.camera;
    if (action === 'zoom-in') view.zoomAssembly(.8);
    else if (action === 'zoom-out') view.zoomAssembly(1.25);
    else if (action === 'reset') view.resetAssemblyCamera();
    else {
      ui.cameraTool = action; view.cameraTool(action);
      for (const tool of $('camera-tools').querySelectorAll('[aria-pressed]')) tool.setAttribute('aria-pressed', String(tool.dataset.camera === action));
    }
    return;
  }
  const part = e.target.closest('[data-part]');
  if (part && e.detail === 0 && !part.disabled) { ui.selected = part.dataset.part; render(); return; }
  const collect = e.target.closest('[data-collect]');
  if (collect && !collect.disabled) return send({ type: 'COLLECT', id: collect.dataset.collect }, { silent: true });
  const port = e.target.closest('[data-port]');
  if (port && !port.disabled) return send({ type: 'SELECT_PORT', port: Number(port.dataset.port) });
  const button = e.target.closest('[data-action]'); if (!button || button.disabled) return;
  switch (button.dataset.action) {
    case 'start': if (!state.mission) state = missionState('tutorial'); send({ type: 'START' }); break;
    case 'collect-all': send({ type: 'COLLECT_ALL' }); break;
    case 'carry': send({ type: 'CARRY' }); break;
    case 'install': if (ui.selected) send({ type: 'INSTALL', id: ui.selected }); break;
    case 'remove': if (ui.selected) send({ type: 'REMOVE', id: ui.selected }); break;
    case 'hint': send({ type: 'HINT' }); break;
    case 'power-test': send({ type: 'POWER_TEST' }); break;
    case 'connect': send({ type: 'CONNECT', target: 'PC-01' }); break;
    case 'network-test': networkTest(); break;
    case 'overview': if (!ui.testing) { ui.panel = null; ui.cameraFocus = null; render(); view?.frameLab(); } break;
    case 'back': if (!ui.testing) { ui.panel = null; render(); } break;
    case 'help': $('help-dialog').showModal(); updateEnabled(); break;
    case 'sound': soundEnabled = !soundEnabled; updateSoundButton(); try { localStorage.setItem('it-lab-sound', soundEnabled ? 'on' : 'off'); } catch { /* Session preference still works. */ } if (soundEnabled) playSound('click'); break;
    case 'missions':
      $('mission-options').innerHTML = MISSIONS.map(m => `<button class="mission-option" data-mission="${m.id}"><span><b>${m.name}</b><small>${m.description}</small></span><span>${best[m.id] ? `Terbaik ${best[m.id].score}` : 'Mulai'} →</span></button>`).join('');
      $('missions-dialog').showModal(); updateEnabled(); break;
    case 'reset-dialog': $('reset-dialog').showModal(); updateEnabled(); break;
    case 'close-dialog': for (const d of document.querySelectorAll('dialog[open]')) d.close(); updateEnabled(); break;
    case 'reload': location.reload(); break;
    case 'reset':
      clearTimeout(testTimer); state = freshState(); ui = { panel: 'intro', selected: 'motherboard', testing: false, testStep: 0, nearest: null };
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      view?.cancelDrag(); view?.restoreCheckpoint('intro'); view?.frameLab(); save(); render(); notify('Praktik dimulai kembali.'); break;
  }
});
$('context-action').addEventListener('click', () => { if (ui.nearest) interact(ui.nearest); });
for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', updateEnabled);
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && !document.querySelector('dialog[open]') && !ui.testing && !['intro', 'complete'].includes(ui.panel)) { ui.panel = null; view?.cancelDrag(); render(); }
});

render();
try {
  view = new LabView($('viewport'), {
    onMoveStart() { if (state.stage === 'intro') { if (!state.mission) state = missionState('tutorial'); send({ type: 'START' }, { silent: true }); } },
    onInteract: interact,
    onNearest(key) { ui.nearest = key; renderContext(); },
    onNotice: notify,
    onPort(id) {
      ui.panel = 'network';
      if (id === 'switch') { ui.cameraFocus = 'switch'; render(); }
      else send({ type: 'CONNECT', target: 'PC-01' });
    },
    onSwitchPort(port) { ui.panel = 'network'; send({ type: 'SELECT_PORT', port }); },
    onDrop(id, near, moved) {
      ui.selected = id;
      if (moved && near) send({ type: 'INSTALL', id });
      else if (moved) { notify('Seret komponen ke tanda +. Kamu juga bisa memakai tombol Pasang.', true); render(); }
      else render();
    },
  });
  await view.load(); view.restoreCheckpoint(state.stage); render(); save(); $('loading').hidden = true;
} catch (error) {
  console.error('IT Lab initialization failed:', error);
  $('loading').innerHTML = `${icon('help')}<h1>Lab belum bisa dibuka.</h1><p>Pastikan browser mendukung WebGL2 dan akselerasi grafis aktif. Jika file model gagal dimuat, jalankan ulang server lokal.</p><button class="primary-button" data-action="reload">Coba lagi ${icon('reset')}</button>`;
}
