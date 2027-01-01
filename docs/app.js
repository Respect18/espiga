{
const C = Core, KEY = 'espiga.v1', $ = q => document.querySelector(q);
const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet'), toastEl = $('#toast');
const esc = x => String(x).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const today = () => C.ymd(new Date());
const icon = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  prev: icon('<path d="m15 5-7 7 7 7"/>'), next: icon('<path d="m9 5 7 7-7 7"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>')
};
const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

const PREVIEW = !!window.claude;
let canSave = true, S = null, ym = C.ymOf(today()), sy = C.serviceYear(ym), undo = null, toastT;

const load = () => { try { const r = localStorage.getItem(KEY); S = r ? C.upgrade({ ...C.blank(), ...JSON.parse(r) }) : C.blank(); } catch { S = C.blank(); } };
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); canSave = true; } catch { canSave = false; }
};
const commit = () => { save(); render(); };
// Pide al navegador que no borre los datos si falta espacio.
const keep = () => { navigator.storage?.persist?.().catch(() => {}); };
const toast = (text, back) => {
  undo = back || null;
  toastEl.innerHTML = `<span>${esc(text)}</span>${back ? '<button data-a="undo">Deshacer</button>' : ''}`;
  toastEl.className = 'on'; clearTimeout(toastT);
  toastT = setTimeout(() => { toastEl.className = ''; undo = null; }, back ? (S.easy ? 20000 : 8000) : (S.easy ? 6000 : 3500));
};
const newId = () => { let i = Date.now(); while (S.entries.some(e => e.id === i) || S.studies.some(e => e.id === i)) i++; return i; };

/* ---------- movimiento: todo se apaga si el celular pide menos animación ---------- */
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const pic = n => `<img class="p" src="img/${n}.webp" alt="" width="56" height="56">`;
const R = 74, LEN = 2 * Math.PI * R;
let last = { ym: '', min: 0, part: 0 };
// El anillo y el número avanzan desde lo que se veía antes hasta el valor nuevo.
const moveRing = m => {
  const arc = $('#arc'), num = $('#num'); if (!arc) return;
  const part = m.goal ? Math.min(1, m.min / m.goal) : m.min ? 1 : 0;
  const from = last.ym === m.ym ? last : { min: 0, part: 0 }, reached = last.ym === m.ym && m.goal && last.min < m.goal && m.min >= m.goal;
  last = { ym: m.ym, min: m.min, part };
  const put = k => { arc.style.strokeDashoffset = LEN * (1 - (from.part + (part - from.part) * k)); num.textContent = C.fmt(from.min + (m.min - from.min) * k, false); };
  if (calm() || (from.min === m.min && from.part === part)) return put(1);
  const t0 = performance.now(), go = t => {
    if (!arc.isConnected) return;
    const k = Math.min(1, Math.max(0, (t - t0) / 900)); put(1 - (1 - k) ** 3);
    if (k < 1) requestAnimationFrame(go);
  };
  put(0); requestAnimationFrame(go);
  if (reached) harvest();
};
// Al llegar a la meta caen espigas durante dos segundos.
const harvest = () => {
  const b = document.createElement('div'); b.className = 'rain'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = Array.from({ length: 22 }, (_, i) => `<img src="img/espiga.webp" alt="" style="left:${(i * 37) % 97}%;width:${26 + i % 4 * 8}px;animation-delay:${(i * 83) % 900}ms">`).join('');
  document.body.append(b); setTimeout(() => b.remove(), 3600);
};
const motes = `<span class="motes" aria-hidden="true">${[12, 28, 47, 63, 78, 91].map((x, i) => `<i style="left:${x}%;animation-delay:-${i * 1.7}s"></i>`).join('')}</span>`;

const calendar = m => {
  const t = today(), n = C.daysIn(ym), lead = (new Date(ym + '-01T12:00').getDay() + 6) % 7, by = {};
  for (const e of m.list) if (!e.tot) by[+e.d.slice(8)] = (by[+e.d.slice(8)] || 0) + e.m;
  return `<div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span aria-hidden="true">${d}</span>`).join('')}${Array.from({ length: n }, (_, i) => {
    const d = i + 1, date = `${ym}-${C.pad(d)}`, min = by[d] || 0, lvl = !min ? 0 : min < 90 ? 1 : min < 180 ? 2 : 3;
    return `<button data-a="day" data-d="${date}" class="l${lvl}${date === t ? ' today' : ''}" ${date > t ? 'disabled' : ''} ${i ? '' : `style="grid-column:${lead + 1}"`} aria-label="${d} de ${C.monthName(ym)}: ${min ? C.fmt(min) : 'sin horas'}"><b>${d}</b>${min ? `<small>${Math.floor(min / 60)}:${C.pad(min % 60)}</small>` : ''}</button>`;
  }).join('')}</div>`;
};

/* ---------- instalar y respaldo ---------- */
const HOME = 'https://espiga-horas.pages.dev/', MOVED = location.hostname === 'respect18.github.io';
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(UA);
// Navegador que abren por dentro otras apps, como WhatsApp o Facebook: desde ahí no se puede instalar.
const INAPP = (IOS && !/Safari\//.test(UA)) || /; wv\)|FBAN|FBAV|Instagram/.test(UA);
const installed = () => navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const canInstall = () => !PREVIEW && !MOVED && !justInstalled && !installed() && (IOS || ANDROID || !!prompter);
let prompter = null, justInstalled = false;
const shareIcon = icon('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>');
const installSteps = () => INAPP ? `<p>Estás en el navegador de otra app. Abre el menú de la esquina y elige “Abrir en ${IOS ? 'Safari' : 'Chrome'}”. Desde ahí podrás instalarla.</p>`
  : IOS ? `<ol class="steps"><li><span>Toca Compartir ${shareIcon}</span></li><li><span>Elige “Agregar a inicio”</span></li><li><span>Abre Espiga desde su nuevo icono</span></li></ol>`
  : prompter ? '<button type="button" class="btn main wide" data-a="install">Instalar</button>'
  : '<ol class="steps"><li><span>Toca los tres puntos del navegador</span></li><li><span>Elige “Agregar a la pantalla principal”</span></li><li><span>Abre Espiga desde su nuevo icono</span></li></ol>';
const DAYMS = 864e5;
const backupDue = () => !S.demo && (S.entries.length > 4 || S.studies.length > 2) && (!S.backup || Date.now() - S.backup > 30 * DAYMS);
const later = k => S.later?.[k] > Date.now();
// Un solo aviso a la vez: primero proteger lo anotado, después instalar.
const tips = () => {
  if (MOVED && !S.demo) return `<div class="tip"><h3>Espiga se mudó</h3><p>Guarda un respaldo aquí, abre la nueva dirección y restáuralo allá, en Datos.</p><button class="btn main wide" data-a="export">Guardar respaldo</button><a class="btn wide" href="${HOME}">Abrir la nueva dirección</a></div>`;
  if (backupDue() && !later('backup')) return `<div class="tip"><h3>Protege lo que anotaste</h3><p>${S.backup ? 'Ya pasó un mes desde tu último respaldo.' : 'Todavía no tienes un respaldo.'} Si pierdes el celular, es lo único que recupera tus horas.</p><button class="btn main wide" data-a="export">Guardar respaldo</button><button class="btn text wide" data-a="later" data-id="backup">Recordármelo en 7 días</button></div>`;
  if (canInstall() && S.entries.length && !S.demo && !later('install')) return `<div class="tip"><h3>Instala Espiga en tu celular</h3><p>${IOS ? 'Si no la instalas, el iPhone puede borrar lo que anotaste cuando pases días sin abrirla. Antes de instalarla, guarda un respaldo en Datos: lo anotado aquí no pasa solo.' : 'Se abre con un toque y funciona sin internet.'}</p>${installSteps()}<button class="btn text wide" data-a="later" data-id="install">Ahora no</button></div>`;
  return '';
};

/* ---------- pantallas ---------- */
let fresh = false;
const banners = () => (fresh ? '<div class="demo"><div class="wrap row"><span>Hay una versión nueva</span><button data-a="reload">Actualizar</button></div></div>' : '') + (S.demo ? `<div class="demo"><div class="wrap row"><span>Estás viendo datos de ejemplo</span><button data-a="real">Usar con mis datos</button></div></div>` : '') +
  (canSave ? '' : `<div class="demo"><div class="wrap"><p style="padding:12px 0">Este navegador no está guardando los datos. Abre la app fuera del modo incógnito.</p></div></div>`);
const bar = (title, unit, noNext) => `<div class="bar"><button data-a="${unit}-" aria-label="Anterior">${I.prev}</button><h1>${esc(title)}</h1><button data-a="${unit}+" aria-label="Siguiente" ${noNext ? 'disabled' : ''}>${I.next}</button></div>`;
const cap = x => x[0].toUpperCase() + x.slice(1);

/* ---------- visitas y mapa ---------- */
const KIND = x => x.k === 'r' ? 'Revisita' : 'Estudio';
const active = kind => C.visits(S, kind);
const dueVisits = () => active().filter(x => x.next && x.next <= today()).length;
const visitNote = () => { const n = dueVisits(); return n ? `<div class="note row" style="margin-top:14px"><span>${n === 1 ? 'Tienes 1 visita pendiente' : `Tienes ${n} visitas pendientes`}.</span><button class="btn text" data-a="visits">Ver</button></div>` : ''; };
const wayBtn = (x, cls) => `<a class="btn ${cls || ''}" href="${esc(C.mapsUrl(x))}" target="_blank" rel="noopener">Cómo llegar</a>`;
const visitItem = x => `<li class="visit"><button data-a="visit" data-id="${+x.id}">${pic(x.k === 'r' ? 'pin' : 'cursos')}<span class="t"><b>${esc(x.a)}</b><span class="soft small">${KIND(x)}</span>${x.ref ? `<span>${esc(x.ref)}</span>` : ''}${x.next && !x.off ? `<span class="when ${x.next <= today() ? 'late' : ''}">${C.when(x.next, today())}</span>` : ''}</span></button>${x.off ? '' : x.lat != null ? wayBtn(x) : `<button class="btn" data-a="editstudy" data-id="${+x.id}">Añadir lugar</button>`}</li>`;

// Proveedor del mapa: se cambia aquí. OpenStreetMap exige mostrar su nombre.
const TILES = { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 19, by: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' };
const noMap = () => PREVIEW ? 'El mapa y tu ubicación funcionarán cuando la app esté publicada. Esta vista de prueba los bloquea.' : navigator.onLine ? '' : 'Sin internet no se puede ver el mapa. Lo demás funciona igual.';
let leaf, loc = null, loc0 = 'null', kind = '', mapOn = false;
const needLeaflet = () => leaf ||= new Promise((ok, no) => {
  const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'lib/leaflet.css'; document.head.append(c);
  const s = document.createElement('script'); s.src = 'lib/leaflet.js'; s.onload = ok; s.onerror = () => { leaf = null; s.remove(); no(); }; document.head.append(s);
});
const dropMaps = root => root.querySelectorAll('.map').forEach(e => { e._map?.remove(); e._map = null; });
const mapSay = (el, text) => { el.className = 'map off note'; el.textContent = text; };
const drawMap = async (el, ready) => {
  const why = noMap(); if (why) return mapSay(el, why);
  try { await needLeaflet(); } catch { return mapSay(el, 'No se pudo abrir el mapa. Revisa tu internet.'); }
  if (!el.isConnected || el._map) return;
  const m = el._map = L.map(el, { zoomControl: false, fadeAnimation: !calm(), zoomAnimation: !calm(), markerZoomAnimation: !calm() });
  m.attributionControl.setPrefix(false);
  L.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(m);
  let bad = false, good = false;
  L.tileLayer(TILES.url, { maxZoom: TILES.max, attribution: TILES.by }).on('tileload', () => { good = true; }).on('tileerror', () => { if (!good && !bad) { bad = true; toast('El mapa no cargó. Revisa tu internet.'); } }).addTo(m);
  ready(m);
};
const pinIcon = () => L.icon({ iconUrl: 'img/pin.webp', iconSize: [46, 46], iconAnchor: [23, 45] });
const near = m => { const p = active().filter(x => x.lat != null).map(x => [x.lat, x.lng]); p.length ? m.fitBounds(p, { padding: [44, 44], maxZoom: 16 }) : m.setView([-9.2, -75], 5); };
const drawAll = () => { const el = $('#allmap'); if (el) drawMap(el, m => { near(m); for (const x of active(kind)) if (x.lat != null) L.marker([x.lat, x.lng], { icon: pinIcon(), alt: `${KIND(x)}: ${x.a}`, title: x.a }).on('click', () => visitSheet(x)).addTo(m); }); };
const setLoc = (p, how) => {
  loc = p; const m = $('#pmap')?._map;
  $('#locok').hidden = !p; $('#locsay').textContent = how || '';
  if (p) $('#coord').textContent = `${p.lat}, ${p.lng}`;
  if (!m) return;
  if (!p) { m._pin?.remove(); m._pin = null; return; }
  if (m._pin) m._pin.setLatLng(p);
  else { m._pin = L.marker(p, { icon: pinIcon(), draggable: true, autoPan: true, alt: 'Punto elegido' }).addTo(m); m._pin.on('dragend', () => { const q = m._pin.getLatLng().wrap(); setLoc(C.point(q.lat, q.lng)); }); }
  if (!m.getBounds().contains(p) || m.getZoom() < 14) m.setView(p, Math.max(17, m.getZoom()));
};
const pickMap = () => { const el = $('#pmap'); if (el._map) return; el.hidden = false; drawMap(el, m => { loc ? m.setView(loc, 17) : near(m); m.on('click', e => { const q = e.latlng.wrap(); setLoc(C.point(q.lat, q.lng)); }); if (loc) setLoc(loc); el.scrollIntoView({ block: 'nearest' }); }); };

const studySec = m => {
  const studies = S.studies.filter(x => (!x.off && x.k !== 'r') || m.held.includes(x.id));
  return `<section class="sec"><div class="row"><h2 class="ph">${pic('cursos')}Estudios bíblicos</h2><button class="btn text" data-a="study">Añadir</button></div>
      ${studies.length ? `<p class="soft">Marca los que dirigiste en ${C.monthName(ym)}: ${m.studies}</p><ul>${studies.map(x => `<li class="row"><label class="check"><input type="checkbox" data-study="${+x.id}" ${m.held.includes(x.id) ? 'checked' : ''}>${esc(x.a)}</label>${x.gone ? '' : `<button class="btn text" data-a="visit" data-id="${+x.id}" aria-label="Abrir ${esc(x.a)}">Abrir</button>`}</li>`).join('')}</ul>` : '<p class="soft">Añade cada estudio con iniciales o un apodo, y marca cada mes los que dirigiste.</p>'}</section>`;
};
const firstHelp = () => S.entries.length < 3 ? '<button class="btn text wide" style="margin-top:10px" data-a="help">¿Cómo se usa?</button>' : '';
const entryList = m => m.list.length ? `<ul class="items">${m.list.map(e => `<li><button class="item" data-a="edit" data-id="${+e.id}">${e.tot ? '<span class="d"><span>Total del mes</span></span>' : `<span class="d"><b>${+e.d.slice(8)}</b><span>${DAYS[new Date(e.d + 'T12:00').getDay()]}</span></span>`}<span class="t">${esc(e.n || (e.t === 'c' ? 'Horas de crédito' : 'Predicación'))}${e.t === 'c' && e.n ? '<br><span class="soft small">Crédito</span>' : ''}</span><span class="h">${C.fmt(e.m)}</span></button></li>`).join('')}</ul>` : `<p class="soft">Todavía no hay nada en ${C.monthName(ym)}.</p>`;

// Pantalla sencilla: letra grande, una acción principal y sin cronómetro.
const easyMes = () => {
  const t = today(), cur = C.ymOf(t), m = C.month(S, ym), name = C.monthName(ym), prev = C.addM(cur, -1);
  const due = ym === cur && prev >= S.from && !S.sent[prev] && +t.slice(8) <= 20;
  const line = m.goal ? (m.left ? `Te faltan ${C.fmt(m.left)} para llegar a ${C.fmt(m.goal)}` : 'Llegaste a tu meta') : 'Este mes es anterior a tu registro';
  return `${banners()}<header class="hero plain"><div class="wrap">${bar(cap(C.monthLabel(ym)), 'm', ym >= cur)}
    <p class="big">${esc(C.fmt(m.min))}</p><p class="sub">${line}</p></div></header>
  <div class="wrap"><section class="sec">${S.timer ? `<div class="timer" style="flex-wrap:wrap;margin-bottom:12px"><b id="clock" role="timer"></b><button data-a="stop">Terminar</button></div>` : ''}
    <button class="btn hot wide tall" data-a="add">${pic('anotar')}Anotar mis horas</button>
    <button class="btn wide tall" style="margin-top:12px" data-a="report">${pic('informe')}Ver mi informe</button>
    ${due ? `<div class="note" style="margin-top:14px"><p>Falta entregar tu informe de ${C.monthName(prev)}.</p><button class="btn text" data-a="due">Ver ese informe</button></div>` : ''}${visitNote()}${tips()}${firstHelp()}</section>
    ${studySec(m)}
    <section class="sec"><h2>Lo que anotaste en ${name}</h2>${entryList(m)}</section></div>`;
};

const pages = {
  mes() {
    if (S.easy) return easyMes();
    const t = today(), cur = C.ymOf(t), m = C.month(S, ym), p = C.pace(S, ym, t);
    const prev = C.addM(cur, -1), due = ym === cur && prev >= S.from && !S.sent[prev] && +t.slice(8) <= 20;
    let line;
    if (m.goal) line = m.left ? (p ? `Te faltan ${C.fmt(m.left)}: ${C.fmt(p.perDay)} por día` : `Faltaron ${C.fmt(m.left)}`) : `Llegaste a tu meta de ${C.fmt(m.goal)}`;
    else line = 'Este mes es anterior a tu registro';
    return `${banners()}<header class="hero home">${motes}<div class="wrap">${bar(cap(C.monthLabel(ym)), 'm', ym >= cur)}
      <div class="ring"><svg viewBox="0 0 170 170" aria-hidden="true"><circle cx="85" cy="85" r="${R}"/><circle id="arc" cx="85" cy="85" r="${R}" stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}"/></svg><p><b class="big" id="num">${C.fmt(m.min, false)}</b><span>${m.goal ? `de ${C.fmt(m.goal)}` : 'este mes'}</span></p></div></div></header>
    <div class="wrap">
      <section class="card"><p class="sub" style="margin-bottom:14px">${esc(line)}</p>
      ${S.timer ? `<div class="timer ${S.timer.on ? 'live' : ''}"><b id="clock" role="timer"></b><span class="row"><button data-a="pause">${S.timer.on ? 'Pausar' : 'Seguir'}</button><button data-a="stop">Terminar</button></span></div>
        <button class="btn wide" style="margin-top:10px" data-a="add">${I.plus}Anotar otro tiempo</button>`
      : `<div class="${ym === cur ? 'two' : ''}"><button class="tile hot" data-a="add">${pic('anotar')}Anotar horas</button>${ym === cur ? `<button class="tile" data-a="start">${pic('reloj')}Usar cronómetro</button>` : ''}</div>`}
      ${due ? `<div class="note row" style="margin-top:14px"><span>Falta entregar tu informe de ${C.monthName(prev)}.</span><button class="btn text" data-a="due">Ver</button></div>` : ''}${visitNote()}${tips()}${firstHelp()}</section>
      <section class="sec"><h2 class="ph">${pic('mes')}Tu ${C.monthName(ym)}</h2><p class="soft" style="margin:6px 0 12px">Toca un día para anotar o corregir sus horas.</p>${calendar(m)}</section>
      ${studySec(m)}
      <section class="sec"><h2>Registros</h2>${m.credit ? `<p class="soft">Además, ${C.fmt(m.credit)} de crédito, aparte de la meta</p>` : ''}
      ${entryList(m)}</section></div>`;
  },
  anio() {
    const t = today(), cur = C.ymOf(t), y = C.year(S, sy, t), max = Math.max(60, ...y.months.map(m => Math.max(m.min, m.goal)));
    const now = sy === C.serviceYear(cur), b = y.balance;
    return `${banners()}<header class="hero view"><div class="wrap">${bar(`Año de servicio ${sy}`, 'y', sy >= C.serviceYear(cur))}
      <p class="big">${esc(C.fmt(y.done, false))}</p><p class="sub">${y.goal ? `de ${C.fmt(y.goal)}, de septiembre a agosto` : 'de septiembre a agosto'}</p>
      ${y.goal ? `<div class="yearbar"><i style="--w:${Math.min(100, y.counted / y.goal * 100)}%"></i></div>` : ''}</div></header>
    <div class="wrap">${y.goal && now ? `<section class="sec facts"><p><b>${C.fmt(Math.abs(b))}</b>${!y.closed ? 'aún no hay meses cerrados' : b >= 0 ? 'por encima de la meta en los meses cerrados' : 'por debajo de la meta en los meses cerrados'}</p><p><b>${y.left ? C.fmt(y.perMonth) : 'Completa'}</b>${y.left ? `al mes para completar el año, contando ${C.monthName(cur)}` : 'la meta del año'}</p></section>` : ''}
      <section class="sec"><h2 style="margin-bottom:10px">Mes a mes</h2><div class="months">${y.months.map(m => `<button class="mrow" data-a="go" data-ym="${m.ym}" ${m.ym > cur ? 'disabled' : ''}><span class="${m.ym === cur ? 'now' : ''}">${cap(C.monthName(m.ym))}</span><span class="track"><span class="fill" style="--w:${m.min / max * 100}%"></span>${m.goal ? `<span class="goal" style="left:calc(${m.goal / max * 100}% - 2px)"></span>` : ''}</span><span class="h">${m.ym > cur && !m.min ? '' : C.fmt(m.min, false)}</span></button>`).join('')}</div>
      <p class="soft small" style="margin-top:12px">La línea vertical marca la meta. Toca un mes para ver o completar sus registros.</p></section></div>`;
  },
  visitas() {
    const list = active(kind), off = S.studies.filter(x => x.off && !x.gone), n = dueVisits(), all = active().length;
    return `${banners()}<header class="hero visits"><div class="wrap"><h1 class="title">Tus visitas</h1><p class="sub">${!all ? 'Revisitas y estudios, con su lugar y su próxima fecha.' : n ? (n === 1 ? 'Tienes 1 visita pendiente' : `Tienes ${n} visitas pendientes`) : 'No tienes visitas pendientes para hoy.'}</p></div></header>
    <div class="wrap"><section class="card"><div class="two"><button class="tile hot" data-a="addvisit">${pic('pin')}Añadir visita</button><button class="tile" data-a="map" aria-expanded="${mapOn}">${pic('mapa')}${mapOn ? 'Cerrar mapa' : 'Ver mapa'}</button></div></section>
      ${mapOn ? '<div class="map big" id="allmap" role="region" aria-label="Mapa de tus visitas"></div>' : ''}
      <section class="sec"><div class="chips" role="group" aria-label="Mostrar">${[['', 'Todas'], ['r', 'Revisitas'], ['e', 'Estudios']].map(([k, t]) => `<button data-a="kind" data-id="${k}" aria-pressed="${kind === k}">${t} <span>${active(k).length}</span></button>`).join('')}</div>
      ${list.length ? `<ul class="visits-l">${list.map(visitItem).join('')}</ul>` : `<p class="soft" style="margin-top:14px">${all ? 'No hay ninguna de este tipo.' : 'Todavía no hay visitas. Añade la primera con iniciales, el lugar y una referencia.'}</p>`}</section>
      ${off.length ? `<section class="sec"><details><summary>Ya no continúan (${off.length})</summary><ul class="visits-l">${off.map(visitItem).join('')}</ul></details></section>` : ''}
      <section class="sec"><p class="soft small">Las visitas se guardan solo en este celular. Al abrir el mapa, OpenStreetMap ve qué zona miras. Al tocar “Cómo llegar”, Google recibe ese punto. Ninguno recibe nombres ni notas.</p></section></div>`;
  },
  informe() {
    const cur = C.ymOf(today()), m = C.month(S, ym), text = C.report(S, ym), rest = m.min % 60, sent = S.sent[ym];
    return `${banners()}<header class="hero"><div class="wrap" style="padding-bottom:30px">${bar(cap(C.monthLabel(ym)), 'm', ym >= cur)}
      <div class="paper" id="paper" style="margin-top:12px">${esc(text)}</div></div></header>
    <div class="wrap"><section class="sec"><div class="two"><button class="btn main" data-a="copy">Copiar</button><a class="btn" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">Abrir WhatsApp</a></div>
      ${ym === cur ? `<p class="note" style="margin-top:14px">${cap(C.monthName(ym))} todavía no termina. Los números pueden cambiar.</p>` : ''}
      ${rest ? `<p class="soft" style="margin-top:14px">Se informan horas completas. Quedan ${rest} min fuera del informe, pero sí cuentan en tu año.</p>` : ''}
      <label class="f" for="notes">Comentarios<textarea id="notes" rows="2" maxlength="300">${esc(S.notes[ym] || '')}</textarea></label>
      <label class="check" style="margin-top:12px"><input type="checkbox" id="sent" ${sent ? 'checked' : ''}><b>Ya lo entregué</b></label></section></div>`;
  },
  ajustes() {
    const old = backupDue();
    return `${banners()}<header class="hero view"><div class="wrap"><h1 class="title">Tus datos</h1><p class="sub" style="margin-top:6px">Se guardan solo en este celular.</p></div></header>
    <div class="wrap"><section class="sec"><label class="check"><input type="checkbox" id="easy" ${S.easy ? 'checked' : ''}><span><b>Pantalla sencilla</b><br><span class="soft small">Letra grande y menos botones. No borra nada.</span></span></label></section>
    <section class="sec two"><button class="btn" data-a="help">Cómo se usa</button><button class="btn" data-a="privacy">Privacidad</button></section>
    <section class="sec"><label class="f" style="margin-top:0" for="name">Nombre para el informe (opcional)<input id="name" maxlength="60" autocomplete="name" value="${esc(S.name)}"></label>
      <label class="f" for="from">Mes en que empieza tu cuenta<input id="from" type="month" required value="${S.from}" max="${C.ymOf(today())}"></label>
      <p class="soft small" style="margin-top:6px">Desde ese mes se suman 50 horas a tu meta del año.</p></section>
    <section class="sec"><h2>Respaldo</h2><p class="soft" style="margin:8px 0 14px">Si pierdes el celular o borras los datos del navegador, solo podrás recuperarlos con este archivo. Guárdalo en un lugar tuyo: contiene todo tu registro y tus visitas.</p>
      ${old ? '<p class="note" style="margin-bottom:12px">No has hecho un respaldo en los últimos 30 días.</p>' : ''}
      <div class="two"><button class="btn main" data-a="export">Guardar respaldo</button><button class="btn" data-a="import">Restaurar</button></div><input type="file" id="file" accept=".json,.txt,application/json,text/plain" hidden></section>
    ${installed() ? '' : `<section class="sec"><h2>Instalar en el celular</h2><p class="soft" style="margin-top:8px">${IOS ? 'Así abre sin internet y el iPhone no borra lo que anotas. Lo que ya escribiste aquí no pasa solo: guarda un respaldo antes y restáuralo en la app instalada.' : 'Así se abre con un toque y sin internet.'}</p>${installSteps()}</section>`}
    <section class="sec"><h2>Sobre esta app</h2><p class="soft" style="margin-top:8px">Es una herramienta independiente. No es una app oficial ni está afiliada a ninguna organización religiosa. No usa cuentas, anuncios ni seguimiento. Las ilustraciones se crearon con la inteligencia artificial de Canva. El mapa usa datos de OpenStreetMap y el programa Leaflet.</p>
      <button class="btn line wide" style="margin-top:16px;color:var(--red)" data-a="wipe">Borrar todo</button></section></div>`;
  }
};
const TABS = [['mes', 'Mes'], ['visitas', 'Visitas'], ['anio', 'Año'], ['informe', 'Informe'], ['ajustes', 'Datos']];
const TABPIC = { mes: 'mes', visitas: 'mapa', anio: 'espiga', informe: 'informe', ajustes: 'anotar' };
const route = () => { const h = location.hash.slice(1); return pages[h] && !(S.easy && h === 'anio') ? h : 'mes'; };

let skip = false;
// En iPhone la app instalada guarda sus datos aparte: conviene instalarla antes de anotar.
const welcome = () => `<header class="hero home">${motes}<div class="wrap"><h1 class="title">Tus horas de precursor</h1><p class="sub">Lleva tus 50 horas del mes y tus 600 del año. Todo queda en tu celular.</p></div></header>
  ${MOVED ? `<div class="wrap sec"><h2>Espiga se mudó</h2><p class="soft" style="margin-top:8px">Empieza en la dirección nueva.</p><a class="btn main wide" style="margin-top:16px" href="${HOME}">Abrir Espiga</a></div>` : IOS && canInstall() && !skip ? `<div class="wrap sec"><h2>Primero, instálala</h2><p class="soft" style="margin-top:8px">Así el iPhone no borra lo que anotas y se abre sin internet.</p>${installSteps()}<button class="btn text wide" style="margin-top:16px" data-a="skip">Seguir sin instalar</button><button type="button" class="btn text wide" data-a="demo">Ver con datos de ejemplo</button></div>` : `
  <form class="wrap sec" id="start"><h2>¿Desde qué mes llevamos la cuenta?</h2>
  <p class="soft" style="margin-top:8px">Si ya eras precursor regular en septiembre, déjalo así. Si empezaste después, elige ese mes.</p>
  <label class="f" for="from">Mes de inicio<input id="from" type="month" required value="${C.serviceYear(C.ymOf(today())) - 1}-09" max="${C.ymOf(today())}"></label>
  <label class="check note" style="margin-top:18px"><input type="checkbox" id="easy0"><span><b>Pantalla sencilla</b><br><span class="soft small">Letra grande y menos botones. Puedes cambiarla después.</span></span></label>
  <p class="err" role="alert"></p><button class="btn main wide">Comenzar</button><button type="button" class="btn text wide" data-a="demo">Ver primero con datos de ejemplo</button><button type="button" class="btn text wide" data-a="privacy">Privacidad</button>
  ${canInstall() ? `<div class="tip"><h3>Instálala en tu celular</h3>${installSteps()}</div>` : ''}</form>`}`;

const tick = () => {
  const c = $('#clock'); if (!c || !S.timer) return;
  const s = Math.floor(C.elapsed(S.timer, Date.now()) / 1000);
  c.textContent = `${Math.floor(s / 3600)}:${C.pad(Math.floor(s / 60) % 60)}:${C.pad(s % 60)}`;
};
let shown = '';
const render = () => {
  if (!S.from) {
    document.documentElement.classList.remove('easy');
    tabs.innerHTML = ''; view.innerHTML = welcome();
    last.ym = '';
    return;
  }
  const r = route(), f = document.activeElement, back = f && view.contains(f) ? (f.id ? '#' + f.id : f.dataset.study ? `[data-study="${f.dataset.study}"]` : f.dataset.a ? `[data-a="${f.dataset.a}"]${f.dataset.id ? `[data-id="${f.dataset.id}"]` : ''}` : '') : '';
  dropMaps(view); view.innerHTML = pages[r]();
  document.documentElement.classList.toggle('easy', !!S.easy);
  tabs.innerHTML = TABS.filter(([k]) => !S.easy || k !== 'anio').map(([k, n]) => `<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}><img src="img/${TABPIC[k]}.webp" alt="" width="30" height="30">${n}</a>`).join('');
  view.className = shown === r ? '' : 'enter'; if (shown !== r && r === 'mes') last.ym = '';
  if (r === 'mes' && !S.easy) moveRing(C.month(S, ym)); if (r === 'visitas') drawAll(); tick();
  if (shown && shown !== r) scrollTo(0, 0); shown = r;
  if (back) view.querySelector(back)?.focus({ preventScroll: true });
};

/* ---------- hojas ---------- */
const helpSheet = () => {
  const items = [
    ['anotar', S.easy ? 'Anotar mis horas' : 'Anotar horas', `En Mes, toca “${S.easy ? 'Anotar mis horas' : 'Anotar horas'}”, pon el tiempo y toca “Guardar”.`],
    !S.easy && ['reloj', 'Usar cronómetro', 'Tócalo al empezar. Al final toca “Terminar”, revisa el tiempo y guárdalo.'],
    ['mes', 'Corregir un error', S.easy ? 'Busca el registro en la lista de Mes y tócalo para cambiarlo o borrarlo.' : 'Toca el día en el calendario, o el registro en la lista, para cambiarlo o borrarlo.'],
    ['pin', 'Anotar una visita', 'En Visitas, toca “Añadir visita”. Usa iniciales, marca el lugar y escribe una referencia.'],
    ['mapa', 'Volver a una visita', 'Toca “Cómo llegar” y se abre Google Maps con ese lugar.'],
    ['informe', 'Entregar tu informe', 'En Informe, toca “Copiar” o “Abrir WhatsApp”. Después marca “Ya lo entregué”.'],
    ['cursos', 'Cuidar tus datos', 'En Datos, guarda un respaldo cada mes. Si cambias de celular, ábrelo allá con “Restaurar”.']
  ].filter(Boolean);
  open(`<h2>Cómo se usa</h2><ul class="help">${items.map(([i, t, d]) => `<li>${pic(i)}<span><b>${t}</b><br>${d}</span></li>`).join('')}</ul><button class="btn main wide" data-a="close">Entendido</button>`);
};
const privacySheet = () => open(`<h2>Privacidad</h2><div class="read">
  <p><b>Lo que anotas se queda en este celular.</b> No hay cuentas, y quien hizo la app no puede ver tus horas ni tus visitas.</p>
  <h3>Qué sale del celular</h3>
  <ul><li><b>Al abrir la app:</b> Cloudflare, que la publica, recibe datos técnicos de la conexión, como tu dirección de internet.</li>
  <li><b>Al ver el mapa:</b> OpenStreetMap sabe qué zona miras.</li>
  <li><b>Al tocar “Cómo llegar”:</b> Google recibe ese punto.</li>
  <li><b>Al enviar tu informe o tu respaldo:</b> lo recibe la app y la persona que elijas.</li></ul>
  <h3>Tu ubicación</h3><p>Solo se usa cuando tú la pides para marcar una visita. La app no te sigue.</p>
  <h3>Las personas que visitas</h3><p>Anota iniciales, no nombres completos, y nada que no quisieran ver escrito. Borra las visitas que ya no continúan.</p>
  <h3>Ten en cuenta</h3><p>Quien use tu celular desbloqueado puede abrir la app. El respaldo no tiene clave: guárdalo en un lugar tuyo.</p>
  <h3>Borrar</h3><p>“Borrar todo”, en Datos, elimina lo guardado en este celular. Los respaldos que hayas enviado se borran aparte.</p></div>
  <button class="btn main wide" data-a="close">Cerrar</button>`);
const open = html => { dropMaps(sheet); sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; };
const entrySheet = (e, fromTimer) => {
  const isNew = !e.id, long = fromTimer && e.m >= 300;
  const num = (id, label, max, val, n) => `<div class="stepper"><label for="${id}">${label}</label><div><button type="button" data-a="step" data-f="${id}" data-n="-${n}" aria-label="Menos ${label.toLowerCase()}">−</button><input id="${id}" type="number" inputmode="numeric" min="0" max="${max}" value="${val}"><button type="button" data-a="step" data-f="${id}" data-n="${n}" aria-label="Más ${label.toLowerCase()}">+</button></div></div>`;
  open(`<form id="entry" data-id="${+e.id || 0}" ${fromTimer ? 'data-timer="1"' : ''} novalidate><h2>${isNew ? 'Anotar tiempo' : 'Editar registro'}</h2>
    ${long ? `<p class="note" style="margin-top:14px">El cronómetro marca ${C.fmt(e.m)}. Si lo olvidaste encendido, corrige el tiempo antes de guardar.</p>` : ''}
    ${S.easy ? `${num('eh', 'Horas', 24, e.m ? Math.floor(e.m / 60) : 0, 1)}${num('em', 'Minutos', 59, e.m ? e.m % 60 : 0, 15)}
    <label class="f" for="ed">Fecha<input id="ed" type="date" value="${esc(e.d)}" max="${today()}"></label>` : `<div class="two time"><label for="eh">Horas<input id="eh" type="number" inputmode="numeric" min="0" max="744" value="${e.m ? Math.floor(e.m / 60) : ''}" placeholder="0"></label><label for="em">Minutos<input id="em" type="number" inputmode="numeric" min="0" max="59" value="${e.m ? e.m % 60 : ''}" placeholder="0"></label></div>
    <div class="quick">${[30, 60, 90, 120].map(q => `<button type="button" data-q="${q}">${C.fmt(q)}</button>`).join('')}</div>
    <label class="f" for="ed">Fecha<input id="ed" type="date" value="${esc(e.d)}" max="${today()}"></label>
    <label class="f" for="en">Nota (opcional)<input id="en" maxlength="140" value="${esc(e.n || '')}" placeholder="Casa en casa, cartas, carrito…"></label>
    <label class="check" style="margin-top:12px"><input type="checkbox" id="ec" ${e.t === 'c' ? 'checked' : ''}><span>Son horas de crédito <span class="soft small">(se muestran aparte de la meta)</span></span></label>
    ${fromTimer ? '' : `<label class="check"><input type="checkbox" id="et" ${e.tot ? 'checked' : ''}><span>Es el total del mes <span class="soft small">(para meses pasados)</span></span></label>`}`}
    <p class="err" role="alert"></p><button class="btn main wide">Guardar</button>
    <div class="two" style="margin-top:8px">${isNew ? (fromTimer ? '<button type="button" class="btn text" data-a="drop">Descartar tiempo</button>' : '<span></span>') : '<button type="button" class="btn text" data-a="del">Borrar</button>'}<button type="button" class="btn text" data-a="close">${fromTimer ? 'Volver' : 'Cancelar'}</button></div></form>`);
};
const sheetId = () => sheet.querySelector('[data-id]').dataset.id;
const badPaste = t => /goo\.gl/.test(t) ? 'Los enlaces cortos no traen el punto. En Google Maps mantén pulsado el lugar y copia los números que aparecen.' : 'No encuentro el punto en ese texto. Pega los números que muestra Google Maps, como -13.16040, -74.22580.';
const studySheet = (x, k, held) => {
  loc = x && x.lat != null ? { lat: x.lat, lng: x.lng } : null; k = x ? x.k || 'e' : k; loc0 = JSON.stringify(loc);
  open(`<form id="studyf" data-id="${x ? +x.id : 0}" ${held ? 'data-held="1"' : ''} novalidate><h2>${x ? 'Editar visita' : k === 'e' ? 'Añadir estudio' : 'Añadir visita'}</h2>
  <fieldset class="seg"><legend>Tipo</legend>${[['r', 'Revisita'], ['e', 'Estudio']].map(([v, t]) => `<label><input type="radio" name="k" value="${v}" ${k === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
  <label class="f" for="sa">Iniciales o apodo<input id="sa" maxlength="30" value="${x ? esc(x.a) : ''}" autocomplete="off"></label><p class="soft small" style="margin-top:6px">No escribas su nombre completo, teléfono ni datos de salud.</p>
  <h3 class="lab">Lugar</h3>
  ${PREVIEW ? `<p class="soft small" style="margin-top:6px">${noMap()}</p>` : '<div class="two" style="margin-top:8px"><button type="button" class="btn" data-a="here">Usar mi ubicación</button><button type="button" class="btn" data-a="pickmap">Elegir en el mapa</button></div>'}
  <p class="soft small" id="locsay" role="status" style="margin-top:8px"></p>
  <div class="map" id="pmap" role="region" aria-label="Mapa para elegir el punto" hidden></div>
  <div class="note row" style="margin-top:10px" id="locok" ${loc ? '' : 'hidden'}><span><b>Ubicación lista</b><br><span class="small" id="coord">${loc ? `${loc.lat}, ${loc.lng}` : ''}</span></span><button type="button" class="btn text" data-a="noloc">Quitar</button></div>
  <details ${PREVIEW ? 'open' : ''}><summary>Pegar desde Google Maps</summary><label class="f" for="paste" style="margin-top:4px">Coordenadas o enlace<input id="paste" autocomplete="off" placeholder="-13.16040, -74.22580"></label></details>
  <label class="f" for="sr">Referencia<input id="sr" maxlength="120" value="${x ? esc(x.ref || '') : ''}" autocomplete="off" placeholder="Portón verde, junto a la tienda"></label>
  <label class="f" for="sn">Próxima visita (opcional)<input id="sn" type="date" value="${x ? esc(x.next || '') : ''}"></label>
  <p class="err" role="alert"></p><button class="btn main wide">Guardar</button><button type="button" class="btn text wide" data-a="close">Cancelar</button></form>`);
};
const visitSheet = x => open(`<div data-id="${+x.id}"><div class="row"><h2>${esc(x.a)}</h2><button class="btn text" data-a="editstudy" data-id="${+x.id}">Editar</button></div>
  <p class="soft">${KIND(x)}${x.next && !x.off ? `. ${C.when(x.next, today())}` : ''}</p>${x.ref ? `<p style="margin-top:6px">${esc(x.ref)}</p>` : ''}
  <div style="margin-top:14px">${x.lat != null ? wayBtn(x, 'hot wide') : `<button class="btn wide" data-a="editstudy" data-id="${+x.id}">Añadir lugar</button>`}</div>
  ${x.off ? '' : `<form id="logf" data-id="${+x.id}" novalidate><h3 class="lab">Anotar una visita</h3><label class="f" for="ld" style="margin-top:8px">Fecha<input id="ld" type="date" value="${today()}" max="${today()}"></label>
  <label class="f" for="lt">¿Qué quedó pendiente? (opcional)<input id="lt" maxlength="200" autocomplete="off" placeholder="Tema, lección o pregunta"></label>
  <label class="f" for="ln">Próxima visita (opcional)<input id="ln" type="date" min="${C.addD(today(), 1)}" value="${x.next > today() ? esc(x.next) : ''}"></label>
  <p class="err" role="alert"></p><button class="btn main wide">Guardar visita</button></form>`}
  ${x.log?.length ? `<h3 class="lab">Visitas anteriores</h3><ul class="log">${x.log.map((l, i) => `<li class="row"><span><b>${+l.d.slice(8)} de ${C.monthName(l.d)}</b>${l.n ? `<br>${esc(l.n)}` : ''}</span><button class="btn text" data-a="dellog" data-i="${i}" aria-label="Borrar la visita del ${+l.d.slice(8)} de ${C.monthName(l.d)}">Borrar</button></li>`).join('')}</ul>` : ''}
  <div class="two">${x.k === 'r' && !x.off ? '<button class="btn" data-a="tostudy">Pasar a estudio</button>' : ''}<button class="btn" data-a="offstudy">${x.off ? 'Reactivar' : 'Ya no continúa'}</button><button class="btn text" data-a="delstudy">Borrar visita</button></div>
  <button class="btn text wide" style="margin-top:6px" data-a="close">Cerrar</button></div>`);
const ask = (title, text, yes, act) => open(`<h2>${title}</h2><p style="margin-top:10px">${text}</p><button class="btn main wide" style="margin-top:20px" data-a="${act}">${yes}</button><button class="btn text wide" data-a="close">Cancelar</button>`);

const backupFile = () => ({ data: JSON.stringify({ app: 'espiga', saved: new Date().toISOString(), data: { ...S, timer: null, later: undefined } }, null, 1), name: `espiga-respaldo-${today()}` });
const backedUp = () => { S.backup = Date.now(); sheet.close(); commit(); toast('Respaldo guardado'); };
// Los celulares no dejan compartir archivos .json: se envía como .txt con el mismo contenido.
const shareable = () => { const b = backupFile(); return new File([b.data], b.name + '.txt', { type: 'text/plain' }); };
const canShare = () => { try { return !PREVIEW && !!navigator.canShare?.({ files: [shareable()] }); } catch { return false; } };
const exportFile = () => canShare() ? open(`<h2>Guardar respaldo</h2><p style="margin-top:10px">Envíatelo a ti, por ejemplo a tu propio chat de WhatsApp o a Drive. Así lo tendrás aunque pierdas el celular.</p><p class="note" style="margin-top:14px">Contiene tus horas y tus visitas con su ubicación. No lo mandes a otras personas.</p>
  <button class="btn main wide" style="margin-top:18px" data-a="sendfile">Enviármelo</button><button class="btn wide" style="margin-top:10px" data-a="savefile">Guardar en este celular</button><button class="btn text wide" data-a="close">Cancelar</button>`) : saveFile();
const sendFile = async () => { try { await navigator.share({ files: [shareable()], title: 'Respaldo de Espiga' }); backedUp(); } catch (e) { if (e.name !== 'AbortError') saveFile(); } };
const saveFile = async () => {
  const { data, name } = backupFile(), filename = name + '.json';
  try {
    if (window.claude?.use) {
      const d = await window.claude.use('downloads');
      if (!d) return toast('Aquí no se pueden guardar archivos');
      await d.save({ filename, data }); return backedUp();
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); backedUp();
  } catch { toast('No se guardó el respaldo'); }
};

/* ---------- acciones ---------- */
const act = {
  'm-'() { ym = C.addM(ym, -1); render(); }, 'm+'() { ym = C.addM(ym, 1); render(); },
  'y-'() { sy--; render(); }, 'y+'() { sy++; render(); },
  go(b) { ym = b.dataset.ym; location.hash = 'mes'; },
  report() { location.hash = 'informe'; },
  day(b) { const l = S.entries.filter(x => x.d === b.dataset.d && !x.tot); entrySheet(l.length === 1 ? l[0] : { d: b.dataset.d, t: 'p' }); },
  step(b) { const i = $('#' + b.dataset.f), max = +i.max; i.value = Math.min(max, Math.max(0, (+i.value || 0) + +b.dataset.n)); },
  due() { ym = C.addM(C.ymOf(today()), -1); location.hash = 'informe'; },
  start() { S.timer = { on: Date.now(), acc: 0, d: today() }; commit(); keep(); },
  pause() { const t = S.timer; if (!t) return render(); t.acc = C.elapsed(t, Date.now()); t.on = t.on ? null : Date.now(); commit(); },
  stop() { const t = S.timer; if (!t) return render(); entrySheet({ m: Math.max(1, Math.round(C.elapsed(t, Date.now()) / 6e4)), d: t.d, t: 'p' }, true); },
  drop() { const t = S.timer; S.timer = null; sheet.close(); commit(); toast('Tiempo descartado', () => { S.timer = t; }); },
  add() { const t = today(); entrySheet({ d: ym === C.ymOf(t) ? t : `${ym}-${C.pad(C.daysIn(ym))}`, t: 'p' }); },
  edit(b) { const e = S.entries.find(x => x.id === +b.dataset.id); if (e) entrySheet(e); },
  del() { const id = +$('#entry').dataset.id, e = S.entries.find(x => x.id === id); S.entries = S.entries.filter(x => x.id !== id); sheet.close(); commit(); toast('Registro borrado', () => { S.entries.push(e); }); },
  undo() { const f = undo; undo = null; toastEl.className = ''; if (f) { f(); commit(); } },
  study() { studySheet(null, 'e', true); }, editstudy(b) { const x = S.studies.find(s => s.id === +b.dataset.id); if (x) studySheet(x); },
  visits() { location.hash = 'visitas'; }, addvisit() { studySheet(null, kind || 'r'); },
  visit(b) { const x = S.studies.find(s => s.id === +b.dataset.id); if (x) visitSheet(x); },
  kind(b) { kind = b.dataset.id; render(); }, map() { mapOn = !mapOn; render(); },
  pickmap() { pickMap(); }, noloc() { setLoc(null, 'Ubicación quitada'); },
  here(b) {
    if (!navigator.geolocation) return setLoc(loc, 'Este celular no permite ver la ubicación. Elige el punto en el mapa.');
    b.disabled = true; $('#locsay').textContent = 'Buscando tu ubicación…';
    const done = () => b.isConnected && (b.disabled = false, true);
    navigator.geolocation.getCurrentPosition(p => { if (!done()) return; const r = Math.round(p.coords.accuracy); setLoc(C.point(p.coords.latitude, p.coords.longitude), r > 40 ? `Es aproximada, con un margen de ${r} metros. Corrige el punto en el mapa.` : ''); pickMap(); },
      e => { if (done()) $('#locsay').textContent = e.code === 1 ? 'No hay permiso para ver tu ubicación. Elige el punto en el mapa.' : 'No se encontró tu ubicación. Elige el punto en el mapa.'; }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 });
  },
  tostudy() { const x = S.studies.find(s => s.id === +sheetId()); delete x.k; sheet.close(); commit(); toast('Ahora es un estudio', () => { x.k = 'r'; }); },
  dellog(b) { const x = S.studies.find(s => s.id === +sheetId()), i = +b.dataset.i, l = x.log[i]; x.log.splice(i, 1); sheet.close(); commit(); toast('Visita borrada', () => { x.log.splice(i, 0, l); }); },
  delstudy() {
    const id = +sheetId(), i = S.studies.findIndex(s => s.id === id), x = S.studies[i];
    // Si ya contó en algún informe, queda solo un marcador sin datos para no cambiar ese número.
    const counted = Object.values(S.held).some(h => h.includes(id)), stub = { id, a: 'Estudio borrado', off: true, gone: true };
    S.studies.splice(i, 1, ...(counted ? [stub] : [])); sheet.close(); commit();
    toast('Visita borrada', () => { S.studies = S.studies.filter(s => s.id !== id).concat(x); });
  },
  offstudy() { const x = S.studies.find(s => s.id === +sheetId()); if (x.off) delete x.off; else x.off = true; sheet.close(); commit(); },
  async copy() { const t = C.report(S, ym); try { await navigator.clipboard.writeText(t); toast('Informe copiado'); } catch { const r = document.createRange(); r.selectNodeContents($('#paper')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Mantén pulsado el texto para copiarlo'); } },
  export: exportFile, sendfile: sendFile, savefile: saveFile,
  later(b) { (S.later ||= {})[b.dataset.id] = Date.now() + (b.dataset.id === 'backup' ? 7 : 30) * DAYMS; commit(); },
  help() { helpSheet(); },
  privacy() { privacySheet(); },
  reload() { location.reload(); },
  skip() { skip = true; render(); scrollTo(0, 0); },
  async install() { const p = prompter; if (!p) return; prompter = null; p.prompt(); const r = await p.userChoice.catch(() => ({})); if (r.outcome !== 'accepted') prompter = p; else { justInstalled = true; toast('Espiga quedó instalada'); } if (!sheet.open) render(); }, import() { $('#file').click(); },
  wipe() { ask('¿Borrar todo?', 'Se eliminarán tus registros, visitas, estudios e informes de este celular. Sin un respaldo no se pueden recuperar.', 'Borrar todo', 'wipeyes'); },
  wipeyes() { S = C.blank(); ym = C.ymOf(today()); sy = C.serviceYear(ym); sheet.close(); save(); location.hash = 'mes'; render(); scrollTo(0, 0); },
  real() { act.wipeyes(); }, demo() { S = C.demo(today()); commit(); scrollTo(0, 0); },
  close() { sheet.close(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b) return act[b.dataset.a](b);
  const q = e.target.closest('[data-q]'); if (q) { $('#eh').value = Math.floor(q.dataset.q / 60); $('#em').value = q.dataset.q % 60; return; }
  if (e.target === sheet) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top && !unsaved()) sheet.close(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, err = f.querySelector('.err');
  if (f.id === 'entry') {
    const h = +($('#eh').value || 0), m = +($('#em').value || 0), id = +f.dataset.id;
    if (![h, m].every(x => Number.isInteger(x) && x >= 0)) { err.textContent = 'Usa números enteros en horas y minutos.'; return; }
    const x = { id: id || newId(), d: $('#ed').value, m: h * 60 + m, t: 'p', n: '' }, was = S.entries.find(y => y.id === id);
    // La pantalla sencilla no muestra nota, crédito ni total: al editar se conservan.
    if (S.easy) { if (was) { x.t = was.t; x.n = was.n; if (was.tot) x.tot = true; } }
    else { x.t = $('#ec').checked ? 'c' : 'p'; x.n = $('#en').value.trim(); if ($('#et')?.checked) x.tot = true; }
    err.textContent = C.checkEntry(S, x, today()); if (err.textContent) return;
    S.entries = S.entries.filter(y => y.id !== id).concat(x);
    if (f.dataset.timer) S.timer = null;
    ym = C.ymOf(x.d); sheet.close(); commit(); toast(canSave ? `Guardado: ${C.fmt(x.m)}` : 'No se pudo guardar en este navegador');
  } else if (f.id === 'start') {
    const from = $('#from').value;
    if (!/^\d{4}-\d{2}$/.test(from) || from > C.ymOf(today())) { err.textContent = 'Elige el mes actual o uno anterior.'; return; }
    S.from = from; S.easy = $('#easy0').checked; keep(); commit(); scrollTo(0, 0);
  } else if (f.id === 'studyf') {
    const a = $('#sa').value.trim(), id = +f.dataset.id; if (!a) { err.textContent = 'Escribe iniciales o un apodo.'; $('#sa').focus(); return; }
    const paste = $('#paste')?.value.trim(); if (paste && !C.parsePoint(paste)) { err.textContent = badPaste(paste); $('#paste').focus(); return; }
    const x = id ? S.studies.find(s => s.id === id) : { id: newId() }, put = (k, v) => { if (v || v === 0) x[k] = v; else delete x[k]; };
    x.a = a; put('k', f.elements.k.value === 'r' ? 'r' : ''); put('ref', $('#sr').value.trim()); put('next', $('#sn').value); put('lat', loc?.lat); put('lng', loc?.lng);
    if (!id) { S.studies.push(x); if (f.dataset.held && x.k !== 'r') (S.held[ym] ||= []).push(x.id); }
    if (kind && kind !== (x.k || 'e')) kind = '';
    sheet.close(); commit(); toast(canSave ? 'Visita guardada' : 'No se pudo guardar en este navegador');
  } else if (f.id === 'logf') {
    const x = S.studies.find(s => s.id === +f.dataset.id), d = $('#ld').value, next = $('#ln').value;
    if (!d || d > today()) { err.textContent = 'Elige la fecha de la visita: hoy o un día anterior.'; return; }
    if (next && next <= d) { err.textContent = 'La próxima visita debe ser después de esta.'; return; }
    const was = JSON.stringify(x), m = C.ymOf(d), had = S.held[m]?.includes(x.id);
    (x.log ||= []).push({ d, n: $('#lt').value.trim() }); x.log.sort((p, q) => q.d.localeCompare(p.d)); if (next) x.next = next; else delete x.next;
    if (x.k !== 'r' && !had) (S.held[m] ||= []).push(x.id);
    sheet.close(); commit(); toast(x.k !== 'r' && !had ? `Visita anotada. El estudio cuenta en ${C.monthName(m)}` : 'Visita anotada', () => { S.studies = S.studies.map(s => s.id === x.id ? JSON.parse(was) : s); if (!had && x.k !== 'r') S.held[m] = S.held[m].filter(i => i !== x.id); });
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'from' && !t.form) {
    if (/^\d{4}-\d{2}$/.test(t.value) && t.value <= C.ymOf(today())) { S.from = t.value; commit(); toast('Mes de inicio actualizado'); }
    else { t.value = S.from; toast('Elige el mes actual o uno anterior'); }
  }
  else if (t.dataset.study) { const id = +t.dataset.study, h = new Set(S.held[ym] || []); t.checked ? h.add(id) : h.delete(id); S.held[ym] = [...h]; commit(); }
  else if (t.id === 'easy') { S.easy = t.checked; commit(); }
  else if (t.id === 'sent') { if (t.checked) S.sent[ym] = today(); else delete S.sent[ym]; commit(); }
  else if (t.id === 'file' && t.files[0]) t.files[0].text().then(x => {
    const s = C.restore(x); t.value = ''; if (!s) return toast('Ese archivo no es un respaldo de Espiga');
    const old = S; S = s; keep(); commit(); toast('Datos restaurados', () => { S = old; });
  });
});
document.addEventListener('input', e => {
  if (e.target.id === 'paste') { const t = e.target.value.trim(), p = t && C.parsePoint(t); p ? setLoc(p, 'Punto encontrado') : $('#locsay').textContent = t ? badPaste(t) : ''; if (p && !PREVIEW) pickMap(); }
  if (e.target.id === 'name') { S.name = e.target.value; save(); }
  if (e.target.id === 'notes') { S.notes[ym] = e.target.value; save(); const t = C.report(S, ym); $('#paper').textContent = t; $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(t); }
});
// Una versión nueva se avisa sin interrumpir: espera si hay una hoja abierta o alguien escribiendo.
let pendingFresh = false;
const showFresh = () => {
  pendingFresh = sheet.open; if (pendingFresh) return;
  fresh = true; if (!document.activeElement?.matches('input,textarea')) render();
};
addEventListener('hashchange', render);
sheet.addEventListener('close', () => { dropMaps(sheet); if (pendingFresh) showFresh(); });
// Con algo escrito, tocar fuera o el botón Atrás no cierran la hoja: hay que elegir Guardar o Cancelar.
const unsaved = () => {
  const dirty = [...sheet.querySelectorAll('input,textarea')].some(i => i.type === 'checkbox' || i.type === 'radio' ? i.checked !== i.defaultChecked : i.value !== i.defaultValue) || (!!sheet.querySelector('#studyf') && JSON.stringify(loc) !== loc0);
  if (dirty) { const err = sheet.querySelector('.err'); err.textContent = 'Lo que escribiste no se ha guardado. Usa los botones de abajo para guardarlo o salir.'; err.scrollIntoView({ block: 'center' }); }
  return dirty;
};
sheet.addEventListener('cancel', e => { if (unsaved()) e.preventDefault(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompter = e; if (!sheet.open && !view.contains(document.activeElement)) render(); });
addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); if (!sheet.open) render(); } });
let day = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== day && !sheet.open) { if (ym === C.ymOf(day)) ym = C.ymOf(today()); day = today(); sy = C.serviceYear(ym); render(); } });
setInterval(tick, 1000);
load(); save(); render();
if ('serviceWorker' in navigator && !window.claude && location.protocol.startsWith('http')) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (had) showFresh(); });
  sw.register('sw.js').then(reg => document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); })).catch(() => {});
}
}
