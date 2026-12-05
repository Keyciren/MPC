// Avisos sonoros del reloj: 1 minuto para el cambio de ciegas, cuenta regresiva de los últimos 3 segundos
// y alarma al cambiar de nivel. Se generan con Web Audio (sin archivos). Los navegadores solo permiten
// sonido después de que alguien toca la página, por eso hay un botón "Activar sonido".
let ctx = null;
const KEY = 'mpc_sound';
export function soundOn() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}
export function setSound(on) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {}
  if (on) unlock();
}
export function unlock() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}
export function soundReady() {
  return !!ctx && ctx.state === 'running';
}
// cualquier toque en la página habilita el audio
['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => soundOn() && unlock(), { passive: true }));

function tone(freq, at, dur, { type = 'square', vol = 0.18, to = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + at);
  if (to) o.frequency.linearRampToValueAtTime(to, ctx.currentTime + at + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + at + 0.02);
  g.gain.setValueAtTime(vol, ctx.currentTime + at + dur - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(ctx.currentTime + at);
  o.stop(ctx.currentTime + at + dur + 0.02);
}
export function play(kind) {
  if (!soundOn()) return;
  unlock();
  if (!ctx) return;
  if (kind === 'minute') {
    // "ding-dong" de aviso, dos veces
    [0, 0.9].forEach((d) => {
      tone(988, d, 0.35, { type: 'triangle', vol: 0.3 });
      tone(784, d + 0.38, 0.45, { type: 'triangle', vol: 0.3 });
    });
  } else if (kind === 'count') {
    tone(1047, 0, 0.16, { vol: 0.2 });
  } else if (kind === 'level') {
    // alarma: tres subidas y un tono largo
    [0, 0.45, 0.9].forEach((d) => tone(660, d, 0.38, { type: 'sawtooth', vol: 0.16, to: 1320 }));
    tone(1320, 1.4, 0.9, { type: 'square', vol: 0.18 });
  }
}

// Coordinación entre pestañas del mismo navegador: si hay una pantalla (TV) abierta, suena solo ella
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('mpc-sound') : null;
let tvAliveAt = 0;
if (bc) bc.onmessage = (e) => e.data === 'tv' && (tvAliveAt = Date.now());
export function announceTv() {
  if (bc) bc.postMessage('tv');
}
function anotherTvOpen() {
  return Date.now() - tvAliveAt < 3500;
}

// Se llama en cada tic del reloj (cada ~0,5 s) con el estado del reloj de la fecha
const state = {};
export function clockAlerts(tid, cs, { isTv = false } = {}) {
  const s = (state[tid] = state[tid] || { level: cs.level, sec: null, fired: {} });
  const sec = Math.ceil(cs.remaining / 1000);
  const quiet = !isTv && anotherTvOpen();
  const fire = (key, kind) => {
    if (s.fired[key]) return;
    s.fired[key] = true;
    if (!quiet) play(kind);
  };
  if (cs.level !== s.level) {
    // cambió el nivel: si fue al terminar el tiempo y aún no sonó la alarma, sonarla
    if (s.sec !== null && s.sec <= 3 && cs.level > s.level) fire(`end-${s.level}`, 'level');
    s.level = cs.level;
    s.fired = { ...s.fired, [`end-${cs.level - 1}`]: true };
  } else if (cs.running && s.sec !== null && !cs.lv.break) {
    if (s.sec > 60 && sec <= 60 && sec > 55) fire(`min-${cs.level}`, 'minute');
    [3, 2, 1].forEach((n) => s.sec > n - 1 && sec === n && fire(`c${n}-${cs.level}`, 'count'));
    if (s.sec > 0 && sec <= 0) fire(`end-${cs.level}`, 'level');
  } else if (cs.running && s.sec !== null && cs.lv.break) {
    // en el descanso: aviso al minuto y alarma al volver al juego
    if (s.sec > 60 && sec <= 60 && sec > 55) fire(`min-${cs.level}`, 'minute');
    [3, 2, 1].forEach((n) => s.sec > n - 1 && sec === n && fire(`c${n}-${cs.level}`, 'count'));
    if (s.sec > 0 && sec <= 0) fire(`end-${cs.level}`, 'level');
  }
  s.sec = sec;
}
