// Reglas y cálculos de la app. No toca la pantalla: se puede probar por separado.
const Core = (() => {
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Precursor regular: 50 horas al mes, 600 al año de servicio.
  const GOAL = 50 * 60;
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const ymOf = d => d.slice(0, 7);
  const addM = (ym, n) => {
    const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n;
    return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`;
  };
  const addD = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymd(x); };
  const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const monthName = ym => MONTHS[+ym.slice(5, 7) - 1];
  const monthLabel = ym => `${monthName(ym)} de ${ym.slice(0, 4)}`;
  // El año de servicio va de septiembre a agosto y se nombra por el año en que termina.
  const serviceYear = ym => +ym.slice(0, 4) + (+ym.slice(5) >= 9 ? 1 : 0);
  const yearMonths = sy => Array.from({ length: 12 }, (_, i) => addM(`${sy - 1}-09`, i));

  const fmt = (min, long) => {
    min = Math.round(min);
    const h = Math.floor(min / 60), m = min % 60;
    if (!m) return `${h} h`;
    if (!h) return `${m} min`;
    return `${h} h ${long === false ? m : m + ' min'}`;
  };

  const blank = () => ({ v: 1, name: '', from: '', entries: [], studies: [], held: {}, notes: {}, sent: {}, timer: null, backup: null, demo: false, easy: false });

  // Las primeras versiones guardaban varios tipos de servicio: se conserva solo el mes de inicio.
  const upgrade = s => {
    if (!s.from && Array.isArray(s.hist) && s.hist.length) s.from = s.hist[0].from;
    delete s.hist; delete s.only; delete s.took;
    return s;
  };

  const month = (s, ym) => {
    const list = s.entries.filter(e => ymOf(e.d) === ym).sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id);
    const sum = t => list.reduce((a, e) => a + (e.t === t ? e.m : 0), 0);
    const min = sum('p'), credit = sum('c'), goal = s.from && ym >= s.from ? GOAL : 0;
    const held = (s.held[ym] || []).filter(id => s.studies.some(x => x.id === id));
    return { ym, list, min, credit, goal, held, studies: held.length, left: Math.max(0, goal - min) };
  };

  const pace = (s, ym, today) => {
    const m = month(s, ym), cur = ymOf(today);
    if (!m.goal || !m.left || ym !== cur) return null;
    const days = daysIn(ym) - +today.slice(8) + 1;
    return { days, perDay: Math.ceil(m.left / days) };
  };

  const year = (s, sy, today) => {
    const cur = ymOf(today), months = yearMonths(sy).map(ym => month(s, ym));
    const done = months.reduce((a, m) => a + m.min, 0);
    const goal = months.reduce((a, m) => a + m.goal, 0);
    // Para comparar con la meta solo cuentan los meses desde que empezó la cuenta.
    const counted = months.reduce((a, m) => a + (m.goal ? m.min : 0), 0);
    const ahead = months.filter(m => m.ym >= cur && m.goal);
    const closed = months.filter(m => m.ym < cur && m.goal);
    const balance = closed.reduce((a, m) => a + m.min - m.goal, 0);
    const left = Math.max(0, goal - counted);
    return { sy, months, done, goal, counted, left, balance, closed: closed.length, monthsLeft: ahead.length, perMonth: ahead.length ? Math.ceil(left / ahead.length) : 0 };
  };

  const checkEntry = (s, e, today) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.d)) return 'Elige una fecha.';
    if (e.d > today) return 'Esa fecha todavía no llega. Elige hoy o un día anterior.';
    if (!Number.isInteger(e.m) || e.m < 1) return 'Escribe cuánto tiempo fue: al menos 1 minuto.';
    if (e.tot) return e.m > 744 * 60 ? 'Son más horas de las que tiene un mes. Revisa el número.' : '';
    const other = s.entries.filter(x => x.d === e.d && x.id !== e.id && !x.tot).reduce((a, x) => a + x.m, 0);
    if (other + e.m > 1440) return other ? `Ese día ya tiene ${fmt(other)}. Con esto pasaría de 24 horas.` : 'Un día tiene 24 horas. Si es el total del mes, marca esa opción.';
    return '';
  };

  const report = (s, ym) => {
    const m = month(s, ym), out = [`Informe de ${monthLabel(ym)}`];
    if (s.name.trim()) out.push(`Nombre: ${s.name.trim()}`);
    out.push('Servicio: precursor regular');
    out.push(`Horas: ${Math.floor(m.min / 60)}`);
    if (m.credit) out.push(`Horas de crédito: ${Math.floor(m.credit / 60)}`);
    out.push(`Cursos bíblicos: ${m.studies}`);
    const n = (s.notes[ym] || '').trim();
    if (n) out.push(`Comentarios: ${n}`);
    return out.join('\n');
  };

  // Visitas activas: primero las que tienen fecha más cercana, al final las que no tienen.
  const visits = (s, kind) => s.studies.filter(x => !x.off && (!kind || (x.k === 'r' ? 'r' : 'e') === kind))
    .sort((a, b) => (a.next || '9').localeCompare(b.next || '9') || a.a.localeCompare(b.a));
  const DAY = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const when = (d, today) => {
    const text = `${DAY[new Date(d + 'T12:00').getDay()]} ${+d.slice(8)} de ${monthName(d)}`;
    return d === today ? 'Hoy' : d < today ? `Atrasada: ${text}` : d === addD(today, 1) ? 'Mañana' : text[0].toUpperCase() + text.slice(1);
  };

  const point = (lat, lng) => {
    lat = +lat; lng = +lng;
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat: +lat.toFixed(5), lng: +lng.toFixed(5) } : null;
  };
  // Lee coordenadas o un enlace largo de Google Maps. Los cortos no traen el punto.
  const parsePoint = text => {
    let t = String(text).trim(); try { t = decodeURIComponent(t); } catch { /* se usa tal cual */ }
    const N = '(-?\\d{1,3}(?:\\.\\d+)?)', find = r => { const m = t.match(new RegExp(r)); return m && point(m[1], m[2]); };
    const g = t.match(/(\d+)°(\d+)['′]([\d.]+)["″]([NS])[\s,+]*(\d+)°(\d+)['′]([\d.]+)["″]([EWO])/);
    if (g) return point((+g[1] + g[2] / 60 + g[3] / 3600) * (g[4] === 'S' ? -1 : 1), (+g[5] + g[6] / 60 + g[7] / 3600) * (g[8] === 'E' ? 1 : -1));
    return find(`!3d${N}!4d${N}`) || find(`[?&](?:q|query|destination|daddr|ll)=(?:loc:)?${N},[ +]*${N}`) || find(`/(?:search|dir/[^/]*)/${N},[ +]*${N}`) || find(`@${N},${N}`) || find(`^\\(?${N}[,;\\s]+${N}\\)?$`);
  };
  const mapsUrl = x => `https://www.google.com/maps/dir/?api=1&destination=${x.lat}%2C${x.lng}`;

  const elapsed = (t, now) => t ? t.acc + (t.on ? Math.max(0, now - t.on) : 0) : 0;

  // Un respaldo es un archivo de fuera: se revisa y se copia campo por campo.
  const restore = text => {
    let o; try { o = JSON.parse(text); } catch { return null; }
    const isO = x => x && typeof x === 'object' && !Array.isArray(x), YM = /^\d{4}-(0[1-9]|1[0-2])$/, DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
    if (!isO(o) || o.app !== 'espiga' || !isO(o.data) || !Array.isArray(o.data.entries)) return null;
    const d = o.data, s = blank(), arr = x => Array.isArray(x) ? x : [], str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
    const each = (x, f) => { if (isO(x)) for (const k of Object.keys(x)) if (YM.test(k)) f(k, x[k]); };
    s.name = str(d.name, 60);
    s.demo = d.demo === true;
    s.easy = d.easy === true;
    const from = d.from || (arr(d.hist)[0] || {}).from;
    if (YM.test(from)) s.from = from;
    for (const e of arr(d.entries)) if (isO(e) && DATE.test(e.d) && Number.isInteger(e.m) && e.m > 0 && Number.isFinite(e.id))
      s.entries.push({ id: e.id, d: e.d, m: Math.min(e.m, 44640), t: e.t === 'c' ? 'c' : 'p', n: str(e.n, 140), ...(e.tot ? { tot: true } : {}) });
    for (const x of arr(d.studies)) if (isO(x) && Number.isFinite(x.id) && str(x.a, 30)) {
      const at = typeof x.lat === 'number' && typeof x.lng === 'number' && point(x.lat, x.lng), log = arr(x.log).filter(l => isO(l) && DATE.test(l.d)).slice(0, 500).map(l => ({ d: l.d, n: str(l.n, 200) }));
      s.studies.push({ id: x.id, a: str(x.a, 30), ...(x.k === 'r' ? { k: 'r' } : {}), ...(str(x.ref, 1) ? { ref: str(x.ref, 120) } : {}), ...(at || {}), ...(DATE.test(x.next) ? { next: x.next } : {}), ...(log.length ? { log } : {}), ...(x.off ? { off: true } : {}), ...(x.gone ? { gone: true } : {}) });
    }
    each(d.held, (k, x) => { s.held[k] = arr(x).filter(Number.isFinite); });
    each(d.notes, (k, x) => { s.notes[k] = str(x, 300); });
    each(d.sent, (k, x) => { if (x) s.sent[k] = str(x, 30); });
    return s.from ? s : null;
  };

  const demo = today => {
    const s = blank(), cur = ymOf(today), sy = serviceYear(cur);
    s.demo = true;
    s.from = `${sy - 1}-09`;
    // Personas inventadas, con puntos en la plaza central de Ayacucho y sus alrededores.
    s.studies = [
      { id: 1, a: 'R. M.', ref: 'Portón verde, segundo piso', lat: -13.1604, lng: -74.2258, next: today, log: [{ d: addD(today, -7), n: 'Lección 4. Quedó una pregunta sobre la oración.' }] },
      { id: 2, a: 'Familia Q.', ref: 'Al costado de la panadería', lat: -13.1581, lng: -74.2239, next: addD(today, 3), log: [{ d: addD(today, -4), n: 'Lección 12' }] },
      { id: 3, a: 'J.', ref: 'Casa de dos pisos con rejas' },
      { id: 4, a: 'Sra. L.', k: 'r', ref: 'Tienda de la esquina, sale por las tardes', lat: -13.1627, lng: -74.2231, next: addD(today, -2), log: [{ d: addD(today, -9), n: 'Le interesó el tema de la familia.' }] },
      { id: 5, a: 'T.', k: 'r', ref: 'Frente al parque, puerta de madera', lat: -13.1569, lng: -74.2272, next: addD(today, 1) }
    ];
    let id = 100;
    const plan = { 0: [90, 'Salida de grupo'], 2: [120, ''], 4: [150, 'Cartas y llamadas'], 6: [240, 'Casa en casa'] };
    for (const ym of yearMonths(sy)) {
      if (ym > cur) break;
      for (let d = 1; d <= daysIn(ym); d++) {
        const date = `${ym}-${pad(d)}`; if (date > today) break;
        const p = plan[new Date(date + 'T12:00').getDay()];
        if (p && d % 9 !== 4) s.entries.push({ id: id++, d: date, m: p[0] + (d % 4) * 15, t: 'p', n: p[1] });
      }
      s.held[ym] = ym === cur ? [1, 2] : [1, 2, 3];
      if (ym < addM(cur, -1)) s.sent[ym] = `${addM(ym, 1)}-01`;
    }
    return s;
  };

  return { MONTHS, GOAL, pad, ymd, ymOf, addM, addD, daysIn, monthName, monthLabel, serviceYear, yearMonths, fmt, blank, upgrade, month, pace, year, checkEntry, report, visits, when, point, parsePoint, mapsUrl, elapsed, restore, demo };
})();
if (typeof module !== 'undefined') module.exports = Core;
