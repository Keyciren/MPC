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

// ---------- Voz: "Suben las blinds" con los nuevos valores (síntesis de voz del navegador, en español) ----------
function spanishVoice() {
  try {
    const vs = window.speechSynthesis.getVoices();
    return vs.find((v) => /^es[-_](CL|419|MX|US|AR)/i.test(v.lang)) || vs.find((v) => /^es/i.test(v.lang)) || null;
  } catch {
    return null;
  }
}
if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => spanishVoice();
export function speak(text, delayMs = 0) {
  if (!soundOn() || typeof window === 'undefined' || !window.speechSynthesis) return;
  setTimeout(() => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      const v = spanishVoice();
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'es-CL';
      u.rate = 0.95;
      u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {}
  }, delayMs);
}
// Texto del anuncio para el nivel que empieza (números sin puntos para que la voz los lea bien: "mil doscientos")
export function levelAnnouncement(lv) {
  if (!lv) return '';
  if (lv.break) return `Comienza el descanso de ${lv.minutes} minutos.`;
  return `Suben las blinds. Ciega chica ${lv.sb}, ciega grande ${lv.bb}${lv.ante ? `, ante ${lv.ante}` : ''}.`;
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
  const fire = (key, kind, say = null) => {
    if (s.fired[key]) return;
    s.fired[key] = true;
    if (quiet) return;
    play(kind);
    if (say) speak(say, 2500); // después de la alarma
  };
  if (cs.level !== s.level) {
    // cambió el nivel: si fue al terminar el tiempo y aún no sonó la alarma, sonarla
    // el nivel ya avanzó (reloj del administrador): anunciar el nivel que empieza ahora
    if (s.sec !== null && s.sec <= 3 && cs.level > s.level) fire(`end-${s.level}`, 'level', levelAnnouncement(cs.lv));
    s.level = cs.level;
    s.fired = { ...s.fired, [`end-${cs.level - 1}`]: true };
  } else if (cs.running && s.sec !== null && !cs.lv.break) {
    if (s.sec > 60 && sec <= 60 && sec > 55) fire(`min-${cs.level}`, 'minute');
    [3, 2, 1].forEach((n) => s.sec > n - 1 && sec === n && fire(`c${n}-${cs.level}`, 'count'));
    // se acabó el tiempo (en pantallas que siguen el reloj publicado): anunciar el nivel siguiente
    if (s.sec > 0 && sec <= 0) fire(`end-${cs.level}`, 'level', levelAnnouncement(cs.upcoming));
  } else if (cs.running && s.sec !== null && cs.lv.break) {
    // en el descanso: aviso al minuto y alarma al volver al juego
    if (s.sec > 60 && sec <= 60 && sec > 55) fire(`min-${cs.level}`, 'minute');
    [3, 2, 1].forEach((n) => s.sec > n - 1 && sec === n && fire(`c${n}-${cs.level}`, 'count'));
    if (s.sec > 0 && sec <= 0) fire(`end-${cs.level}`, 'level', levelAnnouncement(cs.upcoming) || 'Termina el descanso.');
  }
  s.sec = sec;
}
