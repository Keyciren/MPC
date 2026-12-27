// "Fotos" para el resumen: dibuja la tabla de posiciones o la de cobros como imagen (JPEG),
// igual que las capturas de la planilla que acompañaban los resúmenes del club.
import { ranking, settlement, money } from './logic.js';
import { S, uploadImage } from './core.js';

const C = { bg: '#ffffff', head: '#0f3d2a', headText: '#ffffff', title: '#0f3d2a', text: '#1d2522', muted: '#6b7672', line: '#d9e2dd', zebra: '#f2f7f4', gold: '#fff2c4', neg: '#b3261e', pos: '#1f7a45' };

// cols: [{ label, w, align }]; rows: [{ cells: [...], bg?, bold?, colors?: [...] }]
async function tableImage({ title, subtitle, cols, rows, note }) {
  const scale = 2;
  const pad = 28;
  const rowH = 34;
  const headH = 40;
  const titleH = subtitle ? 78 : 58;
  const noteH = note ? 34 : 0;
  const width = pad * 2 + cols.reduce((a, c) => a + c.w, 0);
  const height = pad + titleH + headH + rows.length * rowH + noteH + pad;
  const cv = document.createElement('canvas');
  cv.width = width * scale;
  cv.height = height * scale;
  const g = cv.getContext('2d');
  g.scale(scale, scale);
  g.fillStyle = C.bg;
  g.fillRect(0, 0, width, height);
  const font = (size, bold) => `${bold ? '700' : '400'} ${size}px "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
  g.textBaseline = 'middle';
  g.fillStyle = C.title;
  g.font = font(24, true);
  g.fillText(title, pad, pad + 16);
  if (subtitle) {
    g.fillStyle = C.muted;
    g.font = font(15);
    g.fillText(subtitle, pad, pad + 48);
  }
  const fit = (txt, w) => {
    txt = String(txt ?? '');
    if (g.measureText(txt).width <= w) return txt;
    while (txt.length > 1 && g.measureText(txt + '…').width > w) txt = txt.slice(0, -1);
    return txt + '…';
  };
  const cellText = (txt, x, c, y, h) => {
    const inner = c.w - 16;
    const s = fit(txt, inner);
    const tx = c.align === 'left' ? x + 8 : c.align === 'right' ? x + c.w - 8 - g.measureText(s).width : x + (c.w - g.measureText(s).width) / 2;
    g.fillText(s, tx, y + h / 2 + 1);
  };
  let y = pad + titleH;
  g.fillStyle = C.head;
  g.fillRect(pad, y, width - pad * 2, headH);
  g.fillStyle = C.headText;
  g.font = font(14, true);
  let x = pad;
  cols.forEach((c) => {
    cellText(c.label, x, c, y, headH);
    x += c.w;
  });
  y += headH;
  rows.forEach((r, i) => {
    g.fillStyle = r.bg || (i % 2 ? C.zebra : C.bg);
    g.fillRect(pad, y, width - pad * 2, rowH);
    g.strokeStyle = C.line;
    g.beginPath();
    g.moveTo(pad, y + rowH - 0.5);
    g.lineTo(width - pad, y + rowH - 0.5);
    g.stroke();
    x = pad;
    cols.forEach((c, j) => {
      g.fillStyle = (r.colors && r.colors[j]) || C.text;
      g.font = font(15, r.bold || c.bold);
      cellText(r.cells[j], x, c, y, rowH);
      x += c.w;
    });
    y += rowH;
  });
  if (note) {
    g.fillStyle = C.muted;
    g.font = font(13);
    g.fillText(note, pad, y + 20);
  }
  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  return uploadImage(new File([blob], 'tabla.png', { type: 'image/png' }));
}

// Tabla de posiciones tal como quedó después de esta fecha (las fechas posteriores no cuentan)
export async function rankingPhoto(t) {
  const db = S.db;
  const season = db.seasons.find((s) => s.id === t.seasonId);
  const upTo = { ...db, tournaments: db.tournaments.map((x) => (x.seasonId === t.seasonId && !x.friendly && (x.number || 0) > (t.number || 0) ? { ...x, status: 'planned' } : x)) };
  const rk = ranking(upTo, t.seasonId);
  const played = rk.tournaments.filter((x) => x.status === 'finished');
  const idx = rk.tournaments.map((x, i) => (x.status === 'finished' ? i : -1)).filter((i) => i >= 0);
  const rows = rk.rows.filter((r) => r.played > 0 || r.total > 0);
  const nDates = played.length;
  const dateW = nDates > 10 ? 44 : 52;
  const cols = [
    { label: '#', w: 44 },
    { label: 'Jugador', w: 170, align: 'left' },
    ...played.map((x) => ({ label: `F${x.number}`, w: dateW })),
    { label: 'Total', w: 72, bold: true },
  ];
  const tCol = rk.tournaments.findIndex((x) => x.id === t.id);
  return tableImage({
    title: `Ranking ${season ? season.name : ''} tras la ${t.label}`.replace(/\s+/g, ' '),
    subtitle: `${db.settings.clubName || ''} · ${nDates} fecha${nDates === 1 ? '' : 's'} jugada${nDates === 1 ? '' : 's'}`,
    cols,
    rows: rows.map((r) => ({
      bg: r.position === 1 ? C.gold : null,
      bold: r.position <= 3,
      cells: [r.position, r.player.name, ...idx.map((i) => r.cells[i].value), r.total],
      colors: [null, null, ...idx.map((i) => (r.cells[i].value === 'x' ? C.muted : i === tCol ? C.pos : null)), null],
    })),
    note: `x = no jugó · en verde los puntos de la ${t.label}`,
  });
}

// Cobros de la fecha: lo que paga y recibe cada jugador
export async function cobrosPhoto(t, nameOf) {
  const cur = (t.config && t.config.currency) || '$';
  const rows = settlement(t, S.db.settings, S.fin || {});
  const m = (n) => (n ? money(n, cur) : '');
  const hasTips = rows.some((r) => r.tip);
  const tipsTotal = rows.reduce((a, r) => a + (r.tip || 0), 0);
  return tableImage({
    title: `Cobros de la ${t.label}`,
    subtitle: `${S.db.settings.clubName || ''} · Saldo = premio + jackpot − entradas − fee − otros${hasTips ? ' − propina' : ''}`,
    cols: [
      { label: 'Jugador', w: 190, align: 'left' },
      { label: 'Entradas', w: 105, align: 'right' },
      { label: 'Fee', w: 85, align: 'right' },
      { label: 'Otros', w: 85, align: 'right' },
      ...(hasTips ? [{ label: 'Propina', w: 90, align: 'right' }] : []),
      { label: 'Premio', w: 105, align: 'right' },
      { label: 'Jackpot', w: 95, align: 'right' },
      { label: 'Saldo', w: 150, align: 'right', bold: true },
    ],
    rows: rows.map((r) => ({
      cells: [nameOf(r.key), m(r.e), m(r.f), m(r.o), ...(hasTips ? [m(r.tip)] : []), m(r.p), m(r.j), Math.round(r.balance) === 0 ? '—' : `${r.balance < 0 ? 'Debe' : 'Recibe'} ${money(Math.abs(r.balance), cur)}`],
      colors: [null, null, null, null, ...(hasTips ? [null] : []), null, null, r.balance < 0 ? C.neg : r.balance > 0 ? C.pos : C.muted],
    })),
    note: hasTips ? `Propinas para el croupier: ${money(tipsTotal, cur)}` : '',
  });
}
