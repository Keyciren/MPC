import { soundOn, soundReady, setSound, play } from './sound.js';
import { S, esc, cardsHtml, imgHtml, fmtDate, pname, currentSeason, on, isAdmin, playerById, getCaja, cajaSocios } from './core.js';
import {
  cajaAnios,
  mesesDeAnio,
  mesCorto,
  cajaCuotaMes,
  ranking,
  seasonTournaments,
  results,
  buildSummary,
  totals,
  tournamentConfig,
  money,
  hitman,
  seasonStats,
  pointColumn,
  STREETS,
  alivePlayers,
  outEvents,
  entryState,
  prizes,
  attendedIds,
  history,
  roundNumber,
  rebuyOpenAt,
  prizePercentsOf,
  defaultPrizeTable,
  seasonMoney,
  moneyHistory,
  bountyHunter,
  bountyPoints,
  tournamentJackpots,
  seasonMembers,
  importedBounty,
  importedPositions,
  allSeasonTournaments,
  placeIn,
  bountyTargetFor,
} from './logic.js';

export function seasonPicker(selectedId, route) {
  const opts = S.db.seasons.map((s) => `<option value="${s.id}" ${s.id === selectedId ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  return `<select class="season-pick" data-route="${route}">${opts}</select>`;
}
export function bindSeasonPicker(root) {
  on(root, '.season-pick', 'change', (el) => {
    location.hash = `${el.dataset.route}?s=${el.value}`;
  });
}
export function seasonFromQuery(q) {
  return S.db.seasons.find((s) => s.id === q.s) || currentSeason();
}

const MODALITY = { rebuy: 'Rebuy', freezeout: 'Freezeout' };
const TYPE = { normal: 'Normal', gs: 'Grand Slam' };
const STATUS = { planned: 'Programada', setup: 'Preparando', running: 'En juego', finished: 'Finalizada' };

export function badges(t) {
  return `${t.friendly ? '<span class="tag friendly">Amistoso</span>' : ''}<span class="tag ${t.modality}">${MODALITY[t.modality] || ''}</span><span class="tag ${t.type}">${TYPE[t.type] || ''}</span>`;
}

// ---------- Inicio ----------
export function homeView() {
  if (S.noData)
    return {
      html: `<section class="hero"><h1>♠ Club de Poker</h1><p class="muted">Todavía no hay información publicada. El administrador debe ingresar y presionar <b>Publicar</b>.</p></section>`,
    };
  const season = currentSeason();
  if (!season) return { html: '<p>No hay temporadas.</p>' };
  const ts = seasonTournaments(S.db, season.id);
  const live = ts.find((t) => t.status === 'running');
  const today = new Date().toISOString().slice(0, 10);
  const next = ts.find((t) => t.status !== 'finished' && t.status !== 'running' && (t.finalDate || '9999') >= today);
  const last = [...ts].reverse().find((t) => t.status === 'finished');
  const rk = ranking(S.db, season.id).rows.slice(0, 5);
  const done = ts.filter((t) => t.status === 'finished').length;

  return {
    html: `
    <section class="hero">
      <h1>${esc(S.db.settings.clubName)}</h1>
      <p class="muted">${esc(season.name)} · ${done} de ${ts.length} fechas jugadas</p>
    </section>
    <div class="grid2">
      ${
        live
          ? `<a class="panel live-card" href="#/torneo/${live.id}"><div class="pulse"></div><h3>¡${esc(live.label)} en juego!</h3><p>${alivePlayers(live).length} jugadores en carrera · Ver en vivo →</p></a>`
          : ''
      }
      <div class="panel">
        <h3>Próxima fecha</h3>
        ${
          next
            ? `<p class="big">${esc(next.label)}</p><p>${next.finalDate ? fmtDate(next.finalDate) : next.dateOptions.length ? 'Opciones: ' + next.dateOptions.map((d) => fmtDate(d, { day: 'numeric', month: 'short' })).join(' / ') : 'Fecha por definir'}</p><p>${badges(next)} ${next.venue ? '· ' + esc(next.venue) : ''}</p>`
            : '<p class="muted">No hay fechas pendientes.</p>'
        }
      </div>
      <div class="panel">
        <h3>Última fecha</h3>
        ${
          last
            ? (() => {
                const w = results(last, S.db.settings)[0];
                return `<p class="big">${esc(last.label)}</p><p>Ganador: <b>${esc(pname(w && w.playerId))}</b></p><a class="btn sm" href="#/torneo/${last.id}">Ver resumen</a>`;
              })()
            : '<p class="muted">Aún no se juegan fechas.</p>'
        }
      </div>
      <div class="panel">
        <h3>Top 5 del ranking</h3>
        <ol class="top5">${rk.map((r) => `<li><span>${esc(r.player.nickname || r.player.name)}</span><b>${r.total}</b></li>`).join('') || '<li class="muted">Sin datos</li>'}</ol>
        <a class="btn sm ghost" href="#/ranking">Ranking completo</a>
      </div>
    </div>`,
  };
}

// ---------- Calendario ----------
export function calendarView(q) {
  const season = seasonFromQuery(q);
  const ts = allSeasonTournaments(S.db, season.id);
  const rows = ts
    .map((t) => {
      const opts = t.dateOptions || [];
      const dealers = (t.dealerIds || []).map(pname).join(', ');
      return `<tr class="${t.type === 'gs' ? 'gs-row' : ''}">
        <td><a href="#/torneo/${t.id}"><b>${esc(t.label)}</b></a></td>
        <td>${t.finalDate ? `<b>${fmtDate(t.finalDate, { day: '2-digit', month: '2-digit', year: 'numeric' })}</b>` : opts.map((d) => fmtDate(d, { day: '2-digit', month: '2-digit' })).join(' / ') || '<span class="muted">Por definir</span>'}</td>
        <td>${esc(t.venue || '')}</td>
        <td>${badges(t)}</td>
        <td class="hide-sm">${esc(dealers)}${t.trainee ? `<br><span class="muted small">Trainee: ${esc(t.trainee)}</span>` : ''}</td>
        <td><span class="status ${t.status}">${STATUS[t.status] || ''}</span></td>
      </tr>`;
    })
    .join('');
  return {
    html: `
    <div class="row between wrap"><h2>Calendario</h2>${seasonPicker(season.id, '#/calendario')}</div>
    <div class="panel">${monthGrids(ts)}</div>
    <div class="panel"><div class="table-wrap"><table class="tbl">
      <thead><tr><th>Fecha</th><th>Día</th><th>Sede</th><th>Modalidad</th><th class="hide-sm">Dealers</th><th>Estado</th></tr></thead>
      <tbody>${rows}</tbody></table></div></div>`,
    bind: bindSeasonPicker,
  };
}

function monthGrids(ts) {
  const map = {};
  ts.forEach((t) => {
    if (t.finalDate) (map[t.finalDate] = map[t.finalDate] || []).push({ t, final: true });
    else (t.dateOptions || []).forEach((d) => (map[d] = map[d] || []).push({ t, final: false }));
  });
  const dates = Object.keys(map).sort();
  if (!dates.length) return '<p class="muted">Aún no hay días definidos.</p>';
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
  const dow = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  return `<div class="months">${months
    .map((m) => {
      const [y, mo] = m.split('-').map(Number);
      const first = new Date(y, mo - 1, 1);
      const days = new Date(y, mo, 0).getDate();
      const offset = (first.getDay() + 6) % 7;
      let cells = '';
      for (let i = 0; i < offset; i++) cells += '<div></div>';
      for (let d = 1; d <= days; d++) {
        const iso = `${m}-${String(d).padStart(2, '0')}`;
        const items = map[iso];
        if (items) {
          const it = items[0];
          cells += `<a class="day has ${it.final ? 'final' : 'option'} ${it.t.type === 'gs' ? 'gs' : ''}" href="#/torneo/${it.t.id}" title="${esc(it.t.label)}${it.final ? '' : ' (opción)'}">${d}<small>${esc(it.t.label.replace('Fecha ', 'F'))}</small></a>`;
        } else cells += `<div class="day">${d}</div>`;
      }
      return `<div class="month"><h4>${first.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}</h4><div class="mgrid">${dow.map((x) => `<b>${x}</b>`).join('')}${cells}</div></div>`;
    })
    .join('')}</div>
    <p class="small muted legend"><span class="dot final"></span> Fecha confirmada <span class="dot option"></span> Opción de fecha <span class="dot gs"></span> Grand Slam</p>`;
}

// ---------- Fecha (resumen / en vivo) ----------
export function tournamentView(id) {
  const t = S.db.tournaments.find((x) => x.id === id);
  if (!t) return { html: '<p>Fecha no encontrada.</p>' };
  const season = S.db.seasons.find((s) => s.id === t.seasonId);
  const adminLink = isAdmin() ? `<a class="btn sm" href="#/admin/fecha/${t.id}">Administrar</a>` : '';
  const head = `<div class="row between wrap"><div><h2>${esc(t.label)} <small class="muted">${esc(season ? season.name : '')}</small></h2>
    <p>${t.finalDate ? fmtDate(t.finalDate) : 'Fecha por definir'} ${t.venue ? '· ' + esc(t.venue) : ''} ${badges(t)}</p></div>${adminLink}</div>`;

  if (t.status === 'finished' && t.imported)
    return {
      html: head + importedTournament(t) + `<div class="panel"><h3>Resumen de la fecha</h3><div data-archivo="${t.id}"><p class="muted">Cargando resumen…</p></div></div>`,
      bind(root) {
        fillSummary(root.querySelector('[data-archivo]'), t);
      },
    };
  if (t.status === 'finished')
    return {
      html: head + (t.friendly ? '<div class="panel small">🤝 Fecha amistosa: no suma puntos ni cuenta para posiciones ni estadísticas.</div>' : '') + finishedTournament(t),
      bind(root) {
        const b = root.querySelector('[data-word]');
        if (b) b.onclick = () => import('./word.js').then((m) => m.downloadWord(t)).catch((e) => alert(e.message));
      },
    };
  if (t.status === 'running') return { html: head + liveTournament(t), poll: true };
  return { html: head + '<div class="panel"><p class="muted">Esta fecha aún no se juega.</p></div>' };
}

export function clockState(t) {
  const cfg = t.config;
  const c = t.clock || { level: 0, running: false, remaining: null };
  const lv = cfg.levels[c.level] || cfg.levels[cfg.levels.length - 1];
  let remaining = c.remaining ?? lv.minutes * 60000;
  if (c.running && c.endsAt) remaining = Math.max(0, c.endsAt - Date.now());
  const next = cfg.levels.slice(c.level + 1).find((l) => !l.break);
  const nextIsBreak = !!(cfg.levels[c.level + 1] && cfg.levels[c.level + 1].break);
  const upcoming = cfg.levels[c.level + 1] || null; // nivel siguiente tal cual (puede ser un descanso)
  return { level: c.level, round: roundNumber(cfg.levels, c.level), lv, next, nextIsBreak, upcoming, remaining, running: c.running };
}

export function fmtMs(ms) {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const n = (v) => Number(v || 0).toLocaleString('es-CL');

export function clockHtml(t) {
  const cfg = t.config;
  const cs = clockState(t);
  const rebuyOpen = rebuyOpenAt(cfg, t.modality, cs.level);
  return `<div class="clock ${cs.lv.break ? 'on-break' : ''}" data-clock>
    <div class="lvl">${cs.lv.break ? '☕ Descanso' : `Nivel ${cs.round}`}</div>
    <div class="time" data-time>${fmtMs(cs.remaining)}</div>
    ${cs.lv.break ? '<div class="blinds">Descanso</div>' : `<div class="blinds">${n(cs.lv.sb)} / ${n(cs.lv.bb)}${cs.lv.ante ? ` <small>ante ${n(cs.lv.ante)}</small>` : ''}</div>`}
    ${cs.nextIsBreak ? `<div class="nextlvl">Luego: descanso de ${cfg.levels[cs.level + 1].minutes} min</div>` : cs.next ? `<div class="nextlvl">Próximo: ${n(cs.next.sb)} / ${n(cs.next.bb)}${cs.next.ante ? ` · ante ${n(cs.next.ante)}` : ''}</div>` : ''}
    ${t.modality === 'rebuy' ? `<div class="rebuy-flag ${rebuyOpen ? 'open' : 'closed'}">${rebuyOpen ? `Recompra abierta hasta el nivel ${cfg.rebuyUntilLevel}` : 'Periodo de recompra cerrado'}</div>` : ''}
    <div class="mt row center wrap"><a class="btn xs ghost" href="#/pantalla" target="_blank" rel="noopener" title="Abre la pantalla del torneo en otra pestaña o ventana (para la TV)">📺 Abrir pantalla</a>${soundButton().replace('btn sm', 'btn xs')}</div>
  </div>`;
}

function liveTournament(t) {
  const cfg = t.config;
  const tot = totals(t, cfg);
  const pz = prizes(tot.pool, prizePercentsOf(t, cfg), cfg.roundTo);
  const alive = new Set(alivePlayers(t).map((e) => e.playerId));
  const outs = outEvents(t);
  const n = (t.entries || []).length;
  return `<div class="live-view">
  <div class="live-layout">
    <div class="panel center clock-panel">${clockHtml(t)}</div>
    <div class="panel">
      ${prizeCards(pz, cfg.currency)}
      ${publicBountyLine(t)}
      <div class="stats-row">
        <div><b>${tot.alive}/${tot.n}</b><span>jugadores</span></div>
        <div><b>${money(tot.pool, cfg.currency)}</b><span>pozo</span></div>
        <div><b>${tot.avgStack.toLocaleString('es-CL')}</b><span>stack promedio</span></div>
        ${t.modality === 'rebuy' ? `<div><b>${tot.rebuys}</b><span>recompras</span></div><div><b>${tot.addons}</b><span>add on</span></div>` : `<div><b>${tot.lucky}</b><span>re-entry</span></div>`}
      </div>

    </div>
  </div>
  <div class="panel"><h3>Mesas</h3><div class="tables">${(t.tables || [])
    .map(
      (tb) => `<div class="felt ${tb.final ? 'final' : ''}"><h4>${tb.final ? 'Mesa final' : 'Mesa ' + tb.number}${tb.dealer ? ` <small>Dealer: ${esc(tb.dealer.playerId ? pname(tb.dealer.playerId) : tb.dealer.name)}</small>` : ''}</h4>
        <ul class="seats">${tb.seats.map((p, i) => (alive.has(p) ? `<li><span class="seat">${i + 1}</span>${esc(pname(p))}${tb.dealer && tb.dealer.playerId === p ? ' <span class="pill dealer">Dealer</span>' : ''}${t.bountyPlayerId === p ? ' <span class="pill bounty">🎯 Bounty</span>' : ''}${entryBadges(t, p)}</li>` : '')).join('')}</ul></div>`
    )
    .join('')}</div></div>
  ${rebuysPanel(t)}
  <div class="panel"><h3>Eliminaciones</h3>${
    outs.length
      ? `<ol class="busts">${outs.map((e, i) => `<li><b>${n - i}°</b> ${esc(pname(e.playerId))} ${e.byPlayerId ? `<span class="muted">por</span> ${esc(pname(e.byPlayerId))}` : ''} ${cardsHtml(e.playerCards, true)} ${e.byCards && e.byCards.length ? 'vs ' + cardsHtml(e.byCards, true) : ''}</li>`).reverse().join('')}</ol>`
      : '<p class="muted">Aún no hay eliminados.</p>'
  }</div></div>`;
}

// Recompras / add on / re-entry de un jugador, como etiquetas cortas
export function entryBadges(t, pid, short = false) {
  const e = (t.entries || []).find((x) => x.playerId === pid);
  if (!e) return '';
  if (t.modality === 'rebuy')
    return `${e.rebuys ? ` <span class="pill reb" title="${e.rebuys} ${e.rebuys === 1 ? 'recompra' : 'recompras'}">R${e.rebuys}</span>` : ''}${e.addon && !short ? ' <span class="pill add" title="Add on">A</span>' : ''}`;
  return e.luckyLoser ? ' <span class="pill ll" title="Re-entry">RE</span>' : '';
}

// Tabla con las recompras de cada jugador (incluye a los eliminados)
export function rebuysPanel(t) {
  const alive = new Set(alivePlayers(t).map((e) => e.playerId));
  const rb = t.modality === 'rebuy';
  const rows = [...(t.entries || [])]
    .map((e) => ({ e, n: rb ? e.rebuys || 0 : e.luckyLoser ? 1 : 0 }))
    .sort((a, b) => b.n - a.n || (b.e.addon ? 1 : 0) - (a.e.addon ? 1 : 0) || pname(a.e.playerId).localeCompare(pname(b.e.playerId)));
  const total = rows.reduce((s, r) => s + r.n, 0);
  return `<div class="panel"><h3>${rb ? 'Recompras por jugador' : 'Re-entry por jugador'} <small class="muted">${total} en total</small></h3>
    <div class="table-wrap"><table class="tbl rebuys-tbl"><thead><tr><th>Jugador</th>${rb ? '<th>Recompras</th><th>Add on</th>' : '<th>Re-entry</th>'}<th>Estado</th></tr></thead>
    <tbody>${rows
      .map(
        ({ e, n }) => `<tr class="${alive.has(e.playerId) ? '' : 'dim'}"><td>${esc(pname(e.playerId))}</td>${rb ? `<td><b>${n || '—'}</b></td><td>${e.addon ? '✔' : ''}</td>` : `<td>${n ? '✔' : ''}</td>`}<td>${alive.has(e.playerId) ? 'En juego' : '<span class="muted">Eliminado</span>'}</td></tr>`
      )
      .join('')}</tbody></table></div></div>`;
}

function publicBountyLine(t) {
  if (!t.bountyPlayerId) return '';
  const h = bountyHunter(t);
  const pts = bountyPoints(t);
  return `<div class="bounty-box"><b>🎯 Bounty: ${esc(pname(t.bountyPlayerId))}</b> ${h ? `— lo eliminó <b>${esc(pname(h))}</b> (+${pts})` : `<span class="muted small">quien lo elimine suma +${pts} ${pts === 1 ? 'punto' : 'puntos'}</span>`}</div>`;
}

// Premios en grande: un recuadro por puesto premiado
export function prizeCards(pz, currency) {
  if (!pz.length) return '';
  return `<div class="prize-cards">${pz.map((p, i) => `<div class="prize-card ${i === 0 ? 'first' : ''}"><span>${i + 1}° lugar</span><b>${money(p, currency)}</b></div>`).join('')}</div>`;
}

export function resultsTable(t) {
  const cfg = t.config;
  const res = results(t, S.db.settings);
  const hunter = bountyHunter(t);
  const bpts = bountyPoints(t);
  const bountyInfo = t.bountyPlayerId
    ? `<div class="bounty-box">🎯 <b>Punto extra:</b> ${
        hunter
          ? `<b>${esc(pname(hunter))}</b> eliminó al bounty <b>${esc(pname(t.bountyPlayerId))}</b> y suma +${bpts} ${bpts === 1 ? 'punto' : 'puntos'} al ranking.`
          : outEvents(t).some((e) => e.playerId === t.bountyPlayerId)
            ? `el bounty era <b>${esc(pname(t.bountyPlayerId))}</b>, pero no se registró quién lo eliminó.`
            : `el bounty era <b>${esc(pname(t.bountyPlayerId))}</b> y nadie lo eliminó: no se entregó el punto.`
      }</div>`
    : '';
  return `${bountyInfo}<div class="table-wrap"><table class="tbl">
    <thead><tr><th>#</th><th>Jugador</th><th>Puntos</th><th>Premio</th><th>Elim.</th>${t.modality === 'rebuy' ? '<th>Rec.</th><th>Add on</th>' : '<th>Re-entry</th>'}</tr></thead>
    <tbody>${res
      .map((r) => {
        const p = playerById(r.playerId);
        const guest = p && p.type === 'invitado';
        return `<tr class="${r.position === 1 ? 'gold' : ''} ${guest ? 'guest-row' : ''}"><td>${r.position || ''}</td><td>${esc(pname(r.playerId))}${p && p.type === 'invitado' ? ' <span class="tag guest">invitado</span>' : ''}${r.playerId === hunter ? ` <span class="pill bounty" title="Ganó el punto extra por eliminar al bounty">🎯 +${bpts} bounty</span>` : ''}${r.playerId === t.bountyPlayerId ? ' <span class="tag">era el bounty</span>' : ''}</td>
        <td>${guest ? '<span class="muted" title="Los invitados no suman puntos">—</span>' : `<b>${r.points}</b>${r.bonus ? ` <small class="muted">(+${r.bonus} extra)</small>` : ''}`}</td><td>${r.prize ? money(r.prize, cfg.currency) : ''}</td><td>${r.kills || ''}</td>
        ${t.modality === 'rebuy' ? `<td>${r.rebuys || ''}</td><td>${r.addon ? '✔' : ''}</td>` : `<td>${r.luckyLoser ? '✔' : ''}</td>`}</tr>`;
      })
      .join('')}</tbody></table></div>`;
}

function finishedTournament(t) {
  const cfg = t.config;
  const tot = totals(t, cfg);
  const blocks = buildSummary(S.db, t);
  const hm = hitman(t);
  const summary = blocks
    .map((b) => {
      if (b.kind === 'title') return `<h2 class="sum-title">${esc(b.text)}</h2>`;
      const cls = b.kind === 'winner' ? 'sum-p winner' : 'sum-p';
      const ev = b.event;
      const cardsLine =
        ev && (ev.playerCards?.length || ev.byCards?.length || ev.board?.length)
          ? `<div class="hand-line">${esc(pname(ev.playerId))} ${cardsHtml(ev.playerCards, true)} ${ev.byPlayerId ? `vs ${esc(pname(ev.byPlayerId))} ${cardsHtml(ev.byCards, true)}` : ''} ${ev.board && ev.board.length ? `· Mesa ${cardsHtml(ev.board, true)}` : ''}${ev.street ? ` · all in ${esc(STREETS.find((s) => s.id === ev.street)?.label || '')}` : ''}</div>`
          : '';
      if (b.kind === 'photo') return `<figure class="sum-photo">${imgHtml(b.image)}${b.text ? `<figcaption>${esc(b.text)}</figcaption>` : ''}</figure>`;
      const place = b.kind === 'bust' ? b.position : b.kind === 'winner' ? 1 : null;
      return `<div class="${cls}">${place ? `<span class="place-badge ${place === 1 ? 'first' : ''}">${place}°</span>` : ''}<p>${esc(b.text)}</p>${cardsLine}${imgHtml(b.image)}</div>`;
    })
    .join('');
  return `
  <div class="tabs" data-tabs>
    <button class="on" data-tab="resumen">Resumen</button><button data-tab="resultados">Resultados</button><button data-tab="estad">Estadísticas</button>
  </div>
  <div data-pane="resumen" class="panel summary">${summary}
    <div class="row mt"><button class="btn ghost sm" data-word="${t.id}">Descargar Word</button><button class="btn ghost sm" onclick="window.print()">Imprimir</button></div>
  </div>
  <div data-pane="resultados" class="panel hidden">${resultsTable(t)}</div>
  <div data-pane="estad" class="panel hidden">
    <div class="stats-row">
      <div><b>${tot.n}</b><span>jugadores</span></div>
      <div><b>${money(tot.pool, cfg.currency)}</b><span>pozo</span></div>
      ${t.modality === 'rebuy' ? `<div><b>${tot.rebuys}</b><span>recompras</span></div><div><b>${tot.addons}</b><span>add on</span></div>` : `<div><b>${tot.lucky}</b><span>re-entry</span></div>`}
      <div><b>${tot.chips.toLocaleString('es-CL')}</b><span>fichas en juego</span></div>
    </div>
    <h4>Hitman de la noche</h4>
    <p>${hm.kills ? `${hm.players.map((p) => `<b>${esc(pname(p))}</b>`).join(', ')} con ${hm.kills} eliminacion${hm.kills > 1 ? 'es' : ''}` : '<span class="muted">Sin datos</span>'}</p>
    ${(t.jackpots || [])
      .map(
        (j) => `<div class="jackpot"><h4>🎰 Jackpot</h4><p><b>${esc(pname(j.playerId))}</b> · ${esc(j.hand || '')} ${cardsHtml(j.cards, true)} · ${money(j.amount, cfg.currency)}${j.loserId ? ` · contra ${esc(pname(j.loserId))}` : ''}</p>${imgHtml(j.image, 'small')}</div>`
      )
      .join('') || '<p class="muted">Sin jackpot en esta fecha.</p>'}
  </div>`;
}

export function bindTabs(root) {
  on(root, '[data-tabs] button', 'click', (b) => {
    const tabs = b.closest('[data-tabs]');
    tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    root.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== b.dataset.tab));
  });
}

// Invitados de una fecha de la planilla: jugadores de la fecha que no son del club (no están en el ranking)
function guestsIn(t) {
  const im = t.imported || {};
  return Math.max(0, (Number(im.players) || 0) - Object.keys(im.points || {}).length);
}

export function importedTournament(t) {
  const im = t.imported;
  const cur = (t.config && t.config.currency) || '$';
  const finT = (S.fin || {})[t.id] || {};
  const pos = importedPositions(S.db, t, (S.lugares || {})[t.id], finT);
  // Invitados de la fecha: aparecen en su lugar, destacados y sin puntos
  const guestRows = Object.keys(pos)
    .filter((k) => !(k in (im.points || {})))
    .map((k) => ({ playerId: k, guest: true, points: null, prize: (finT[k] || {}).p || 0, position: null }));
  const res = [...results(t, S.db.settings).map((r) => ({ ...r, prize: r.prize || (finT[r.playerId] || {}).p || 0 })), ...guestRows].sort((a, b) => (pos[a.playerId] || 99) - (pos[b.playerId] || 99) || (b.points || 0) - (a.points || 0));
  const showPrize = res.some((r) => r.prize);
  const ib = importedBounty(S.db, t);
  const target = ib ? ib.target : (bountyTargetFor(S.db, t) || {}).playerId;
  const reason = ib ? ib.reason : (bountyTargetFor(S.db, t) || {}).reason;
  const bountyBox = target
    ? `<div class="bounty-box">🎯 <b>Bounty:</b> ${esc(pname(target))} <span class="muted small">(${esc(reason)})</span><br>${
        ib ? `<b>Punto extra:</b> <b>${esc(pname(ib.hunter))}</b> eliminó al bounty y sumó +1 punto al ranking.` : '<span class="muted small">La planilla no registra punto extra en esta fecha.</span>'
      }</div>`
    : '';
  return `<div class="panel"><p class="muted small">Fecha cargada desde la planilla histórica del club: se conocen los puntos${im.prizes ? ', los premios' : ''} y el ganador, pero no el detalle de las eliminaciones.</p>
    ${im.players ? `<p>${im.players} jugadores${guestsIn(t) ? ` (${guestsIn(t)} invitado${guestsIn(t) > 1 ? 's' : ''})` : ''}</p>` : ''}
    ${bountyBox}
    ${tournamentJackpots(t, S.fin || {}).map((j) => `<div class="jackpot">🎰 Jackpot: <b>${esc(pname(j.playerId))}</b> · ${money(j.amount, cur)}</div>`).join('')}
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Lugar</th><th>Jugador</th><th>Puntos</th>${showPrize ? '<th>Premio</th>' : ''}${Object.keys(im.kills || {}).length ? '<th>Elim.</th>' : ''}</tr></thead>
    <tbody>${res
      .map(
        (r) => `<tr class="${pos[r.playerId] === 1 ? 'gold' : ''} ${r.guest ? 'guest-row' : ''}"><td class="nowrap"><b>${pos[r.playerId] ? pos[r.playerId] + '°' : '<span class="muted">—</span>'}</b>${pos[r.playerId] === 1 ? ' 🏆' : ''}</td><td>${r.guest ? `${esc(r.playerId.startsWith('g:') ? r.playerId.slice(2) : pname(r.playerId))}${(finT[r.playerId] || {}).alias ? ` <span class="muted">(${esc(finT[r.playerId].alias)})</span>` : ''} <span class="tag guest">invitado</span>` : `${esc(pname(r.playerId))}${(finT[r.playerId] || {}).alias ? ` <span class="muted">(${esc(finT[r.playerId].alias)})</span>` : ''}`}${ib && r.playerId === ib.hunter ? ' <span class="pill bounty" title="Ganó el punto extra por eliminar al bounty">🎯 +1 bounty</span>' : ''}${r.playerId === target ? ' <span class="tag">era el bounty</span>' : ''}</td><td>${r.guest ? '<span class="muted" title="Los invitados no suman puntos">—</span>' : `<b>${r.points}</b>`}${ib && r.playerId === ib.hunter ? ' <small class="muted">(incluye +1)</small>' : ''}</td>${showPrize ? `<td>${r.prize ? money(r.prize, cur) : ''}</td>` : ''}${Object.keys(im.kills || {}).length ? `<td>${r.kills || ''}</td>` : ''}</tr>`
      )
      .join('')}</tbody></table></div></div>`;
}

// ---------- Pantalla del torneo en curso (para TV o proyector) ----------
export function tvView() {
  const live = [...S.db.tournaments].filter((t) => t.status === 'running').sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))[0];
  if (!live) {
    const season = currentSeason();
    const next = season && seasonTournaments(S.db, season.id).find((t) => t.status !== 'finished');
    return {
      tv: true,
      html: `<div class="tv tv-empty"><div class="tv-brand">♠ ${esc(S.db.settings.clubName)}</div><h1>No hay un torneo en juego</h1>${
        next ? `<p>Próxima: <b>${esc(next.label)}</b>${next.finalDate ? ' · ' + fmtDate(next.finalDate) : ''}</p>` : ''
      }<p class="muted">Esta pantalla mostrará el reloj apenas comience la fecha.</p>${tvButtons()}</div>`,
      bind: bindTv,
    };
  }
  const t = live;
  const cfg = t.config;
  const cs = clockState(t);
  const tot = totals(t, cfg);
  const pz = prizes(tot.pool, prizePercentsOf(t, cfg), cfg.roundTo);
  const alive = new Set(alivePlayers(t).map((e) => e.playerId));
  const n = (v) => Number(v || 0).toLocaleString('es-CL');
  const rebuyOpen = rebuyOpenAt(cfg, t.modality, cs.level);
  const llOpen = t.modality === 'freezeout' && cfg.luckyLoserAllowed && cs.round && (!cfg.luckyLoserUntilLevel || cs.round <= cfg.luckyLoserUntilLevel);
  const tables = (t.tables || []).map((tb) => ({ tb, seats: tb.seats.map((p, i) => ({ p, seat: i + 1 })).filter((x) => alive.has(x.p)) })).filter((x) => x.seats.length);
  const bountyName = t.bountyPlayerId && alive.has(t.bountyPlayerId) ? pname(t.bountyPlayerId) : null;
  return {
    tv: true,
    html: `<div class="tv ${cs.lv.break ? 'on-break' : ''}">
      <header class="tv-top"><div class="tv-brand">♠ ${esc(S.db.settings.clubName)}</div><div class="tv-title">${esc(t.label)} ${badges(t)}</div>${tvButtons()}</header>
      <section class="tv-clock">
        <div class="tv-level">${cs.lv.break ? '☕ Descanso' : `Nivel ${cs.round}`}</div>
        <div class="tv-time" data-time data-tid="${t.id}">${fmtMs(cs.remaining)}</div>
        ${cs.lv.break ? '<div class="tv-blinds">Descanso</div>' : `<div class="tv-blinds">${n(cs.lv.sb)} / ${n(cs.lv.bb)}</div>${cs.lv.ante ? `<div class="tv-ante">Ante ${n(cs.lv.ante)}</div>` : ''}`}
        <div class="tv-next">${cs.nextIsBreak ? `Luego: descanso de ${cfg.levels[cs.level + 1].minutes} min` : cs.next ? `Próximo nivel: ${n(cs.next.sb)} / ${n(cs.next.bb)}${cs.next.ante ? ` · ante ${n(cs.next.ante)}` : ''}` : 'Último nivel'}</div>
        ${t.modality === 'rebuy' ? `<div class="tv-flag ${rebuyOpen ? 'open' : 'closed'}">${rebuyOpen ? `Recompra abierta hasta el nivel ${cfg.rebuyUntilLevel}` : 'Recompra cerrada'}</div>` : ''}
        ${t.modality === 'freezeout' && cfg.luckyLoserAllowed ? `<div class="tv-flag ${llOpen ? 'open' : 'closed'}">${llOpen ? `Re-entry hasta el nivel ${cfg.luckyLoserUntilLevel}` : 'Re-entry cerrado'}</div>` : ''}
        ${cs.running ? '' : '<div class="tv-paused">⏸ Reloj en pausa</div>'}
      </section>
      <aside class="tv-side">
        <div class="tv-stats"><div><b>${tot.alive}/${tot.n}</b><span>jugadores</span></div><div><b>${n(tot.avgStack)}</b><span>stack promedio</span></div><div><b>${money(tot.pool, cfg.currency)}</b><span>pozo</span></div></div>
        <div class="tv-prizes">${pz.map((p, i) => `<div class="${i === 0 ? 'first' : ''}"><span>${i + 1}°</span><b>${money(p, cfg.currency)}</b></div>`).join('')}</div>
        ${bountyName ? `<div class="tv-bounty">🎯 Bounty: <b>${esc(bountyName)}</b></div>` : ''}
        <div class="tv-tables" style="--cols:${Math.min(tables.length, 3) || 1}">${tables
          .map(
            ({ tb, seats }) => `<div class="tv-table ${tb.final ? 'final' : ''}"><h3>${tb.final ? 'Mesa final' : 'Mesa ' + tb.number} <small>${seats.length}</small></h3>
            <ol>${seats.map(({ p, seat }) => `<li><span class="seat">${seat}</span>${esc(pname(p))}${tb.dealer && tb.dealer.playerId === p ? ' <span class="pill dealer">D</span>' : ''}${t.bountyPlayerId === p ? ' 🎯' : ''}${entryBadges(t, p, true)}</li>`).join('')}</ol></div>`
          )
          .join('')}</div>
      </aside>
    </div>`,
    bind: bindTv,
  };
}
function tvButtons() {
  return `<div class="tv-buttons">${soundButton()}<button class="btn sm ghost" data-fs>⛶ Pantalla completa</button><a class="btn sm ghost" href="#/">Salir</a></div>`;
}
export function soundButton() {
  const on = soundOn();
  return `<button class="btn sm ${on && soundReady() ? 'ghost' : ''}" data-sound title="Avisos: 1 minuto antes, cuenta regresiva 3-2-1 y alarma al cambiar de ciegas">${on ? (soundReady() ? '🔊 Sonido activado' : '🔊 Activar sonido') : '🔇 Sonido apagado'}</button>`;
}
export function bindSound(root) {
  on(root, '[data-sound]', 'click', (b) => {
    const wasOn = soundOn() && soundReady();
    setSound(!wasOn);
    if (!wasOn) play('count');
    b.outerHTML = soundButton();
    bindSound(root);
  });
}
function bindTv(root) {
  const fs = root.querySelector('[data-fs]');
  if (fs)
    fs.onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    };
}

// ---------- Historial ----------
export function historyView() {
  const h = history(S.db);
  const medal = ['🥇', '🥈', '🥉'];
  return {
    html: `<h2>Historial del club</h2>
    <div class="champions">${[...h.seasons]
      .reverse()
      .map(
        (x) => `<a class="panel champ ${x.done ? '' : 'live'}" href="#/ranking?s=${x.season.id}">
          <div class="row between"><h3>${esc(x.season.name)}</h3><span class="muted small">${x.done ? `${x.played} fechas` : `En curso · ${x.played} de ${x.total}`}</span></div>
          <ol class="podium">${x.podium.map((r, i) => `<li><span>${x.done ? medal[i] : i + 1 + '°'} ${esc(r.player.nickname || r.player.name)}</span><b>${r.total}</b></li>`).join('')}</ol>
          ${x.hitman ? `<p class="small muted">Hitman: ${esc(pname(x.hitman.playerId))} (${x.hitman.kills})</p>` : ''}
        </a>`
      )
      .join('')}</div>
    <div class="panel"><h3>Salón de la fama</h3>
      <div class="table-wrap"><table class="tbl">
      <thead><tr><th>Jugador</th><th>Títulos</th><th>Podios</th><th>Fechas ganadas</th><th>Mejor lugar</th><th>Temporadas</th><th>Puntos históricos</th></tr></thead>
      <tbody>${h.hall
        .map(
          (f) => `<tr class="${f.titles ? 'gold' : ''}"><td>${esc(f.player.nickname || f.player.name)}</td><td>${f.titles ? '🏆'.repeat(f.titles) : ''}<span class="muted small">${f.titleSeasons.map((n) => ' ' + esc(n.replace('Temporada ', 'T'))).join(',')}</span></td><td>${f.podiums || ''}</td><td>${f.fechas || ''}</td><td>${f.best ? f.best + '°' : ''}</td><td>${f.seasons}</td><td>${Math.round(f.points)}</td></tr>`
        )
        .join('')}</tbody></table></div>
      <p class="small muted">Títulos, podios y mejor lugar cuentan solo temporadas terminadas. Fechas ganadas y puntos incluyen la temporada en curso. En las temporadas cargadas desde la planilla, la fecha se le asigna a quien sumó más puntos.</p>
    </div>`,
  };
}

// ---------- Ranking ----------
export function rankingView(q) {
  const season = seasonFromQuery(q);
  const { tournaments, rows } = ranking(S.db, season.id);
  // Lugar de cada jugador en cada fecha (de la app, de los puntos o del relato del archivo)
  const places = Object.fromEntries(
    tournaments
      .filter((t) => t.status === 'finished')
      .map((t) => [t.id, t.imported ? importedPositions(S.db, t, (S.lugares || {})[t.id], (S.fin || {})[t.id]) : Object.fromEntries(results(t, S.db.settings).map((r) => [r.playerId, r.position]))])
  );
  const played = tournaments.filter((t) => t.status === 'finished');
  const sel = played.find((t) => t.id === q.f) || played[played.length - 1];
  return {
    html: `
    <div class="row between wrap"><h2>Tabla de posiciones</h2>${seasonPicker(season.id, '#/ranking')}</div>
    <div class="panel"><div class="table-wrap"><table class="tbl ranking">
      <thead><tr><th>Pos</th><th class="sticky">Jugador</th><th>Total</th>${tournaments.map((t) => `<th title="${esc(t.label)}"><a href="#/ranking?s=${season.id}&f=${t.id}" class="${sel && sel.id === t.id ? 'on' : ''}">F${t.number}</a>${t.type === 'gs' ? '<sup>GS</sup>' : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows
        .map(
          (r) => `<tr><td>${r.position}</td><td class="sticky">${esc(r.player.nickname || r.player.name)}</td><td><b>${r.total}</b></td>${r.cells
            .map((c) => {
              const pl = places[c.tournamentId] ? places[c.tournamentId][r.player.id] : null;
              // Jugó esa fecha como invitado (antes de ser del club): no suma puntos
              if (c.value === 'x' && ((S.fin || {})[c.tournamentId] || {})[r.player.id]) {
                const gp = places[c.tournamentId] ? places[c.tournamentId][r.player.id] : null;
                return `<td class="as-guest" title="Jugó como invitado: no suma puntos">inv<small class="cell-place">${gp ? gp + '°' : '—'}</small></td>`;
              }
              return `<td class="${c.value === 'x' ? 'absent' : ''} ${c.position === 1 ? 'win' : ''}">${c.value}${c.value !== 'x' && c.value !== '' ? `<small class="cell-place">${pl ? pl + '°' : '—'}</small>` : ''}</td>`;
            })
            .join('')}</tr>`
        )
        .join('')}</tbody></table></div>
      <p class="small muted">Cada celda: puntos y, debajo, el lugar en que terminó ese día · x = no asistió · inv = jugó como invitado (no suma puntos) · celda dorada = ganó la fecha · Solo se listan jugadores del club (no invitados).</p></div>
    ${
      played.length
        ? `<div class="panel"><div class="row between wrap"><h3>Resumen de la fecha</h3><a class="btn sm ghost" href="#/torneo/${sel.id}">Ver resultados de ${esc(sel.label)}</a></div>
      <div class="fecha-chips">${played.map((t) => `<a class="chip-f ${t.id === sel.id ? 'on' : ''}" href="#/ranking?s=${season.id}&f=${t.id}">F${t.number}</a>`).join('')}</div>
      <div data-archivo="${sel.id}"><p class="muted">Cargando resumen…</p></div></div>`
        : ''
    }`,
    bind(root) {
      bindSeasonPicker(root);
      const box = root.querySelector('[data-archivo]');
      if (box) fillSummary(box, S.db.tournaments.find((t) => t.id === box.dataset.archivo));
    },
  };
}

// ---------- Resúmenes del archivo (temporadas 1 a 6) ----------
let archivoIndex = null;
async function archivoEntry(t) {
  if (!archivoIndex) archivoIndex = await fetch('archivo/index.json?v=' + (window.APP_VERSION || '')).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const season = S.db.seasons.find((s) => s.id === t.seasonId);
  const sn = Number(((season && season.name) || '').replace(/\D+/g, '')) || Number(String(t.seasonId).replace(/\D+/g, ''));
  return t.friendly ? null : archivoIndex.find((e) => e.s === sn && e.f === t.number) || null;
}
function archivoHands(tb) {
  const hands = (tb.hands || []).map((h) => `<b>${esc(h.who)}</b> ${esc((h.hand || '').replace(/T/g, '10'))}`).join(' <span class="muted">vs</span> ');
  return `<div class="hand-line arch-hand">🃏 ${esc(tb.title.replace(/\s+-\s+/, ' · '))}: ${hands}${tb.board ? ` · <span class="muted">mesa</span> ${esc(tb.board.replace(/T/g, '10'))}` : ''}</div>`;
}
export async function fillSummary(box, t) {
  if (!t) return;
  const e = await archivoEntry(t);
  if (!e) {
    if (t.imported) box.innerHTML = '<p class="muted">No hay resumen escrito de esta fecha.</p>';
    else box.innerHTML = appSummaryHtml(t);
    return;
  }
  try {
    const d = await fetch('archivo/' + e.file).then((r) => r.json());
    const fmtP = (x) => esc(x).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
    const body = d.blocks
      .map((b) => {
        if (b.h !== undefined && b.img === undefined) return '';
        if (b.p !== undefined) return `<p>${fmtP(b.p)}</p>`;
        if (b.img) return `<a href="archivo/${b.img}" target="_blank" rel="noopener"><img class="photo" src="archivo/${b.img}" width="${b.w || ''}" height="${b.h || ''}" loading="lazy" alt="Foto de la fecha"></a>`;
        if (b.table) return archivoHands(b.table);
        if (b.points) return `<table class="tbl" style="max-width:360px">${b.points.map((r) => `<tr><td>${esc(r[0])}</td><td class="right">${r[1]}</td></tr>`).join('')}</table>`;
        return '';
      })
      .join('');
    const title = (d.blocks.find((b) => b.h !== undefined && b.img === undefined) || {}).h || d.title;
    const fecha = new Date(d.date + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    box.innerHTML = `<div class="summary arch"><p class="muted small">${esc(t.label)} · ${fecha}</p><h2 class="sum-title">${esc(title)}</h2><div class="arch-body">${body}</div></div>`;
  } catch {
    box.innerHTML = '<p class="muted">No se pudo cargar el resumen. Recarga la página para reintentar.</p>';
  }
}
function appSummaryHtml(t) {
  return `<div class="summary">${buildSummary(S.db, t)
    .map((b) => (b.kind === 'title' ? `<h2 class="sum-title">${esc(b.text)}</h2>` : b.kind === 'photo' ? `<figure class="sum-photo">${imgHtml(b.image)}${b.text ? `<figcaption>${esc(b.text)}</figcaption>` : ''}</figure>` : `<div class="sum-p">${b.kind === 'bust' || b.kind === 'winner' ? `<span class="place-badge ${b.kind === 'winner' ? 'first' : ''}">${b.kind === 'winner' ? 1 : b.position}°</span>` : ''}<p>${esc(b.text)}</p>${imgHtml(b.image)}</div>`))
    .join('')}</div>`;
}

// ---------- Tablas de puntaje ----------
export function pointsView() {
  const pt = S.db.settings.pointTables;
  return {
    html: `<h2>Tablas de puntaje</h2>${['normal', 'gs'].map((k) => `<div class="panel"><h3>${esc(pt[k].name)}</h3>${pointsTableHtml(pt[k])}</div>`).join('')}
      <div class="panel"><h3>Tabla de premios</h3>${prizeTableHtml((currentSeason() && currentSeason().config.prizeTable) || defaultPrizeTable())}</div>`,
  };
}

export function prizeTableHtml(rows) {
  const max = Math.max(0, ...rows.map((r) => r.percents.length));
  const ord = ['1°', '2°', '3°', '4°', '5°', '6°', '7°', '8°', '9°', '10°'];
  let body = `<tr><th>Puestos premiados</th>${rows.map((r) => `<td><b>${r.percents.length}</b></td>`).join('')}</tr>`;
  for (let i = 0; i < max; i++) body += `<tr><th>${ord[i] || i + 1 + '°'}</th>${rows.map((r) => `<td>${r.percents[i] != null ? r.percents[i] + '%' : ''}</td>`).join('')}</tr>`;
  return `<div class="table-wrap"><table class="tbl points"><thead><tr><th>Lugar \\ Jugadores</th>${rows.map((r) => `<th>${esc(r.label)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export function pointsTableHtml(tb) {
  const maxRows = Math.max(0, ...tb.columns.map((c) => c.points.length));
  const ord = ['Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo'];
  let rows = '';
  for (let i = 0; i < maxRows; i++) {
    rows += `<tr><th>${ord[i] || i + 1 + '°'}</th>${tb.columns.map((c) => `<td>${c.points[i] ?? ''}</td>`).join('')}</tr>`;
  }
  return `<div class="table-wrap"><table class="tbl points"><thead><tr><th>Lugar \\ Jugadores</th>${tb.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

// ---------- Estadísticas de temporada ----------
function moneyCell(v, cur = '$') {
  const n = Math.round(v || 0);
  return `<span class="${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n), cur)}</span>`;
}

function moneySection(season) {
  const fin = S.fin || {};
  const sm = seasonMoney(S.db, season.id, fin);
  const hist = moneyHistory(S.db, fin);
  const isGuest = (id) => (playerById(id) || {}).type === 'invitado';
  const tot = sm.rows.reduce((a, r) => ({ e: a.e + r.e, f: a.f + r.f, p: a.p + r.p, j: a.j + r.j }), { e: 0, f: 0, p: 0, j: 0 });
  return `<div class="panel"><h3>Ganancias y pérdidas — ${esc(season.name)}</h3>
    ${
      sm.rows.length
        ? `<div class="table-wrap"><table class="tbl money">
      <thead><tr><th>Jugador</th><th>Fechas</th><th>Entradas</th><th>Fee</th><th>Premios</th><th>Jackpot</th><th>Neto</th></tr></thead>
      <tbody>${sm.rows
        .map(
          (r) => `<tr><td>${esc(pname(r.playerId))}${isGuest(r.playerId) ? ' <span class="tag guest">inv</span>' : ''}</td><td>${r.fechas}</td><td>${money(r.e)}</td><td>${money(r.f)}</td><td>${r.p ? money(r.p) : ''}</td><td>${r.j ? money(r.j) : ''}</td><td><b>${moneyCell(r.net)}</b></td></tr>`
        )
        .join('')}</tbody>
      <tfoot><tr><th>Total</th><th></th><th>${money(tot.e)}</th><th>${money(tot.f)}</th><th>${money(tot.p)}</th><th>${money(tot.j)}</th><th></th></tr></tfoot></table></div>
      <p class="small muted">Neto = premios + jackpot − entradas (buy-in, recompras, add on, re-entry) − fee. No incluye la comida. ${sm.fechas} fecha${sm.fechas === 1 ? '' : 's'} con datos de dinero.</p>`
        : '<p class="muted">Aún no hay datos de dinero para esta temporada.</p>'
    }</div>
    ${
      hist.rows.length
        ? `<div class="panel"><h3>Ganancias y pérdidas por temporada</h3><div class="table-wrap"><table class="tbl money">
      <thead><tr><th>Jugador</th>${hist.seasons.map((s) => `<th>${esc(s.name.replace('Temporada ', 'T'))}</th>`).join('')}<th>Total</th></tr></thead>
      <tbody>${hist.rows
        .map((r) => `<tr><td>${esc(pname(r.playerId))}</td>${hist.seasons.map((s) => `<td>${r.bySeason[s.id] != null ? moneyCell(r.bySeason[s.id]) : '<span class="muted">—</span>'}</td>`).join('')}<td><b>${moneyCell(r.total)}</b></td></tr>`)
        .join('')}</tbody></table></div></div>`
        : ''
    }`;
}

export function statsView(q) {
  const season = seasonFromQuery(q);
  const st = seasonStats(S.db, season.id);
  const ts = seasonTournaments(S.db, season.id).filter((t) => t.status === 'finished');
  const club = seasonMembers(S.db, season.id); // solo quienes eran del club esa temporada
  const byId = Object.fromEntries(st.players.map((p) => [p.playerId, p]));
  const att = club
    .map((p) => ({ p, s: byId[p.id] || { played: 0, wins: 0, kills: 0, itm: 0, prize: 0, jackpots: 0, final: 0 } }))
    .sort((a, b) => b.s.played - a.s.played || a.p.name.localeCompare(b.p.name));
  const hit = [...st.players].filter((p) => p.kills).sort((a, b) => b.kills - a.kills).slice(0, 10);
  const jackpots = ts.flatMap((t) => tournamentJackpots(t, S.fin || {}).map((j) => ({ t, j })));
  const jpTotal = jackpots.reduce((a, { j }) => a + (Number(j.amount) || 0), 0);
  const attended = (pid) => ts.map((t) => (attendedIds(t).includes(pid) ? '<span class="att yes">●</span>' : '<span class="att no">○</span>')).join('');

  return {
    html: `
    <div class="row between wrap"><h2>Estadísticas</h2>${seasonPicker(season.id, '#/estadisticas')}</div>
    <div class="panel"><h3>Asistencia</h3><p class="muted small">${st.finished} fechas jugadas</p>
      <div class="table-wrap"><table class="tbl">
      <thead><tr><th>Jugador</th><th>Asistencias</th><th>%</th><th>Detalle</th><th>Victorias</th><th>Mesas finales</th><th>Cobros</th><th>Eliminaciones</th></tr></thead>
      <tbody>${att
        .map(
          ({ p, s }) =>
            `<tr><td>${esc(p.nickname || p.name)}</td><td>${s.played}</td><td>${st.finished ? Math.round((s.played / st.finished) * 100) : 0}%</td><td class="nowrap">${attended(p.id)}</td><td>${s.wins || ''}</td><td>${s.final || ''}</td><td>${s.itm || ''}</td><td>${s.kills || ''}</td></tr>`
        )
        .join('')}</tbody></table></div></div>
    <div class="grid2">
      <div class="panel"><h3>Hitman de la temporada</h3><ol class="top5">${hit.map((h) => `<li><span>${esc(pname(h.playerId))}</span><b>${h.kills}</b></li>`).join('') || '<li class="muted">Sin datos</li>'}</ol></div>
      <div class="panel"><h3>Jackpots</h3>${
        jackpots.length
          ? jackpots
              .map(
                ({ t, j }) =>
                  `<div class="jackpot"><p>🎰 <b>${esc(pname(j.playerId))}</b>${j.hand ? ' · ' + esc(j.hand) : ''} ${j.cards && j.cards.length ? cardsHtml(j.cards, true) : ''} · ${money(j.amount)} · <a href="#/torneo/${t.id}">${esc(t.label)}</a></p>${imgHtml(j.image, 'small')}</div>`
              )
              .join('') + `<p class="small muted">${jackpots.length} jackpot${jackpots.length === 1 ? '' : 's'} · total ${money(jpTotal)}</p>`
          : '<p class="muted">Sin jackpots esta temporada.</p>'
      }</div>
    </div>
    ${isAdmin() ? moneySection(season) : ""}`,
    bind: bindSeasonPicker,
  };
}

export { MODALITY, TYPE, STATUS, entryState, tournamentConfig, pointColumn };

// ---------- Caja del club: cuotas (vista de jugador, solo lectura) ----------
export function cajaView() {
  const c = getCaja();
  const anios = cajaAnios(c);
  const players = cajaSocios(c);
  const last = anios.length - 1;
  const cell = (v) => {
    if (v === undefined) return '<td class="cq na">—</td>';
    return v > 0 ? '<td class="cq ok">✓</td>' : '<td class="cq no">✗</td>';
  };
  const pane = (a, i) => {
    const ms = mesesDeAnio(c, a);
    const head = `<tr><th>Socio</th>${ms.map((m) => `<th>${mesCorto(m)}</th>`).join('')}<th>Pagó</th></tr>`;
    const rows = players
      .map((p) => {
        const pg = (c.cuotas && c.cuotas[p.id]) || {};
        let ap = 0, ok = 0;
        const cells = ms.map((m) => { const v = pg[m]; if (v !== undefined) { ap++; if (v > 0) ok++; } return cell(v); }).join('');
        return `<tr><td class="cqn">${esc(pname(p.id))}</td>${cells}<td class="cqr">${ap ? ok + '/' + ap : '—'}</td></tr>`;
      })
      .join('');
    const tot = `<tr class="cqtot"><td>Total</td>${ms.map((m) => `<td>${cajaCuotaMes(c, m) ? money(cajaCuotaMes(c, m)) : '·'}</td>`).join('')}<td></td></tr>`;
    return `<div data-pane="y${a}" class="${i === last ? '' : 'hidden'}"><div class="table-wrap"><table class="tbl caja"><thead>${head}</thead><tbody>${rows}${tot}</tbody></table></div></div>`;
  };
  return {
    html: `<h2>Caja del club · Cuotas</h2>
      <p class="small muted">Estado de las cuotas mensuales de cada socio. ✓ pagó · ✗ no pagó · — no corresponde.</p>
      <div class="tabs" data-tabs>${anios.map((a, i) => `<button class="${i === last ? 'on' : ''}" data-tab="y${a}">${a}</button>`).join('')}</div>
      ${anios.map((a, i) => pane(a, i)).join('')}`,
  };
}

