export const SAVE_KEY = 'it-lab-tutorial-v1';

export const PARTS = [
  { id: 'case', name: 'Casing', info: 'Tempat dan pelindung komponen komputer.', short: 'CASE' },
  { id: 'motherboard', name: 'Motherboard', info: 'Papan utama yang menghubungkan seluruh komponen.', short: 'MB' },
  { id: 'cpu', name: 'Prosesor', info: 'Memproses instruksi. Pasang pada socket CPU.', short: 'CPU' },
  { id: 'cooler', name: 'Pendingin CPU', info: 'Membuang panas dari prosesor.', short: 'FAN' },
  { id: 'ram', name: 'RAM', info: 'Memori kerja sementara. Pasang pada slot DIMM.', short: 'RAM' },
  { id: 'ssd', name: 'SSD SATA', info: 'Menyimpan sistem operasi dan data.', short: 'SSD' },
  { id: 'psu', name: 'Power supply', info: 'Menyuplai daya ke komponen komputer.', short: 'PSU' },
  { id: 'power_atx', name: 'Kabel ATX 24-pin', info: 'Daya utama untuk motherboard.', short: '24P' },
  { id: 'power_cpu', name: 'Kabel EPS CPU', info: 'Daya khusus untuk prosesor.', short: 'EPS' },
  { id: 'data_sata', name: 'Kabel data SATA', info: 'Menghubungkan SSD dengan motherboard.', short: 'DATA' },
  { id: 'power_sata', name: 'Kabel daya SATA', info: 'Menyuplai daya ke SSD.', short: 'PWR' },
  { id: 'side_panel', name: 'Panel casing', info: 'Menutup dan melindungi bagian dalam PC.', short: 'LID' },
  { id: 'lan', name: 'Kabel LAN', info: 'Menghubungkan port RJ45 PC dengan switch lab.', short: 'LAN' },
];
export const ORDER = PARTS.filter(p => !['case', 'lan'].includes(p.id)).map(p => p.id);
export const STAGES = ['intro', 'collect', 'carry', 'assemble', 'deploy', 'wire', 'test', 'complete'];
export const MISSIONS = [
  { id: 'tutorial', name: 'Tutorial: rakit & hubungkan', description: 'Pelajari alur lengkap dengan panduan.' },
  { id: 'independent', name: 'Praktik mandiri', description: 'Rakit dan hubungkan PC dengan pilihan langkah sendiri.' },
  { id: 'repair-power', name: 'Perbaiki PC tidak menyala', description: 'Periksa rakitan dan pulihkan daya komputer.' },
  { id: 'repair-network', name: 'Perbaiki koneksi jaringan', description: 'Pulihkan sambungan PC ke switch dan uji jaringan.' },
];

export function freshState() {
  return { version: 1, stage: 'intro', inventory: [], installed: ['case'], assembled: false, deployed: false, port: null, lan: false, tested: false, mistakes: 0 };
}
export function missionState(id, now = Date.now()) {
  const s = { ...freshState(), mission: MISSIONS.some(m => m.id === id) ? id : 'tutorial', hints: 0, startedAt: now };
  if (id === 'repair-power') Object.assign(s, { stage: 'assemble', inventory: PARTS.map(p => p.id), installed: ['case', ...ORDER.filter(p => p !== 'power_cpu')] });
  if (id === 'repair-network') Object.assign(s, { stage: 'wire', inventory: PARTS.map(p => p.id), installed: ['case', ...ORDER], assembled: true, deployed: true });
  return s;
}
export const scoreResult = s => Math.max(0, 100 - (s.mistakes || 0) * 5 - (s.hints || 0) * 10);
export const nextPart = state => ORDER.find(id => !state.installed.includes(id));
export const hasKit = state => PARTS.every(p => state.inventory.includes(p.id));

export function powerDiagnosis(state) {
  if (!state.installed.includes('motherboard')) return 'Motherboard belum dipasang pada tray casing.';
  if (!state.installed.includes('psu') || !state.installed.includes('power_atx') || !state.installed.includes('power_cpu')) return 'Gagal menyala: PSU atau kabel daya ATX / EPS belum lengkap.';
  if (!state.installed.includes('cpu') || !state.installed.includes('cooler')) return 'Prosesor dan pendingin CPU harus terpasang.';
  if (!state.installed.includes('ram')) return 'Gagal POST: RAM belum terkunci pada slot DIMM.';
  if (['ssd', 'data_sata', 'power_sata'].some(id => !state.installed.includes(id))) return 'Drive boot belum siap: periksa SSD, kabel data, dan kabel dayanya.';
  if (!state.installed.includes('side_panel')) return 'Tutup panel casing sebelum menyelesaikan uji daya.';
  return null;
}

export function transition(state, action) {
  let s = { ...state, inventory: [...state.inventory], installed: [...state.installed] };
  const fail = message => ({ state: { ...s, mistakes: s.mistakes + 1 }, ok: false, message });
  const pass = (message = '') => ({ state: s, ok: true, message });
  switch (action.type) {
    case 'START':
      if (s.stage !== 'intro') return fail('Praktik sudah dimulai.');
      s.stage = 'collect'; return pass('Misi aktif. Ambil satu set komponen di lemari.');
    case 'COLLECT':
      if (s.stage !== 'collect') return fail('Komponen diambil pada tahap inventaris.');
      if (!PARTS.some(p => p.id === action.id)) return fail('Komponen tidak dikenal.');
      if (!s.inventory.includes(action.id)) s.inventory.push(action.id);
      return pass();
    case 'COLLECT_ALL':
      if (s.stage !== 'collect') return fail('Komponen sudah dibawa dari lemari.');
      s.inventory = PARTS.map(p => p.id); return pass('Satu set komponen sudah masuk ke kotak.');
    case 'CARRY':
      if (s.stage !== 'collect' || !hasKit(s)) return fail('Lengkapi seluruh komponen dan kabel LAN dahulu.');
      s.stage = 'carry'; return pass('Bawa kotak ke meja perakitan.');
    case 'ASSEMBLE':
      if (s.stage !== 'carry') return fail('Ambil komponen dari lemari dahulu.');
      s.stage = 'assemble'; return pass('Casing dibuka. Mulai dengan motherboard.');
    case 'INSTALL': {
      if (s.stage !== 'assemble') return fail('Buka mode perakitan di meja rakit.');
      const expected = nextPart(s);
      if ((!s.mission || s.mission === 'tutorial') && action.id !== expected || !ORDER.includes(action.id) || s.installed.includes(action.id) || !s.inventory.includes(action.id)) {
        const part = PARTS.find(p => p.id === expected);
        return fail(part ? `Belum sesuai. Pasang ${part.name.toLowerCase()} terlebih dahulu.` : 'Semua komponen sudah terpasang. Jalankan uji daya.');
      }
      s.installed.push(action.id);
      return pass(`${PARTS.find(p => p.id === action.id).name} terpasang dengan benar.`);
    }
    case 'REMOVE':
      if (s.stage !== 'assemble' || !s.mission || s.mission === 'tutorial' || !ORDER.includes(action.id) || !s.installed.includes(action.id)) return fail('Komponen ini tidak dapat dilepas.');
      s.installed = s.installed.filter(id => id !== action.id); return pass('Komponen dilepas dan dapat dipasang kembali.');
    case 'HINT':
      s.hints = (s.hints || 0) + 1;
      return pass(s.stage === 'assemble' ? (powerDiagnosis(s) || 'Jalankan uji daya PC.') : s.stage === 'wire' ? 'Pilih port switch 01–07, lalu sambungkan ke port LAN PC.' : 'Ikuti tujuan misi yang aktif.');
    case 'POWER_TEST': {
      if (s.stage !== 'assemble') return fail('Uji daya dilakukan di meja perakitan.');
      const problem = powerDiagnosis(s); if (problem) return fail(problem);
      s.assembled = true; s.stage = s.mission === 'repair-power' ? 'complete' : 'deploy';
      if (s.stage === 'complete') s.finishedAt = action.now ?? Date.now();
      return pass(s.stage === 'complete' ? 'PC berhasil menyala. Misi selesai!' : 'Uji daya berhasil. Tempatkan PC di meja PC-01.');
    }
    case 'DEPLOY':
      if (s.stage !== 'deploy' || !s.assembled) return fail('PC harus lolos uji daya dahulu.');
      if (action.station !== 'PC-01') return fail('Tutorial ini menggunakan meja PC-01.');
      s.deployed = true; s.stage = 'wire'; return pass('PC terpasang. Monitor, keyboard, dan mouse sudah disiapkan.');
    case 'SELECT_PORT':
      if (s.stage !== 'wire' || !s.deployed) return fail('Tempatkan PC sebelum memasang jaringan.');
      if (!Number.isInteger(action.port) || action.port < 1 || action.port > 7) return fail('Port 08 dipakai uplink router. Pilih port switch 01–07.');
      s.port = action.port; return pass(`Port switch ${String(s.port).padStart(2, '0')} dipilih. Klik port LAN PC-01.`);
    case 'CONNECT':
      if (s.stage !== 'wire' || !s.port || !s.deployed || !s.inventory.includes('lan')) return fail('Pilih port switch yang tersedia terlebih dahulu.');
      if (action.target !== 'PC-01') return fail('Sambungkan ke port RJ45 PC-01.');
      s.lan = true; s.stage = 'test'; return pass('Kabel terpasang. Jalankan tes link, DHCP, dan gateway.');
    case 'NETWORK_TEST':
      if (s.stage !== 'test' || !s.lan || !s.assembled || !s.deployed) return fail('Jaringan belum siap. Periksa rakitan, penempatan, dan kabel LAN.');
      s.tested = true; s.stage = 'complete'; if (s.mission) s.finishedAt = action.now ?? Date.now(); return pass('PC-01 terhubung. Praktik selesai!');
    default: return fail('Aksi tidak dikenal.');
  }
}

export function restoreState(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !STAGES.includes(parsed.stage)) return freshState();
    const s = { ...freshState(), ...parsed };
    if (!Array.isArray(s.inventory) || !Array.isArray(s.installed)) return freshState();
    if (new Set(s.inventory).size !== s.inventory.length || new Set(s.installed).size !== s.installed.length) return freshState();
    if (s.inventory.some(id => !PARTS.some(p => p.id === id))) return freshState();
    if (!s.installed.includes('case') || s.installed.some(id => id !== 'case' && !ORDER.includes(id))) return freshState();
    const installed = s.installed.filter(id => id !== 'case');
    if ((!s.mission || s.mission === 'tutorial') && installed.some((id, i) => id !== ORDER[i])) return freshState();
    if (s.mission && !MISSIONS.some(m => m.id === s.mission)) return freshState();
    if (installed.some(id => !s.inventory.includes(id))) return freshState();
    const stage = STAGES.indexOf(s.stage);
    if (stage >= 2 && !hasKit(s)) return freshState();
    if (stage < 3 && installed.length) return freshState();
    if (stage >= 4 && (!s.assembled || powerDiagnosis(s))) return freshState();
    if (s.mission !== 'repair-power' && stage >= 5 && !s.deployed) return freshState();
    if (s.port !== null && (!Number.isInteger(s.port) || s.port < 1 || s.port > 7)) return freshState();
    if (s.mission !== 'repair-power' && stage >= 6 && (!s.lan || !s.port)) return freshState();
    if (s.mission !== 'repair-power' && stage === 7 && !s.tested) return freshState();
    if (stage < 4 && s.assembled || stage < 5 && s.deployed || stage < 6 && s.lan || stage < 7 && s.tested) return freshState();
    s.mistakes = Number.isSafeInteger(s.mistakes) && s.mistakes >= 0 ? s.mistakes : 0;
    return s;
  } catch { return freshState(); }
}
