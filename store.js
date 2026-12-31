// Shared state for the website and the dashboard.
// shortcut: state lives in this browser only (localStorage), move to a hosted database before staff use it on real orders.
const S23 = (() => {
  const KEY = 's23-state';
  const subs = [];
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function get() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* blocked or corrupt storage: use defaults */ }
    // sold-out marks last one Singapore day
    if (saved.soldOut && saved.soldOutDay !== sgt().date) saved.soldOut = [];
    return { ...clone(DEFAULTS), ...saved };
  }
  function set(patch) {
    if (patch.soldOut) patch = { ...patch, soldOutDay: sgt().date };
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* same as above */ }
    try { localStorage.setItem(KEY, JSON.stringify({ ...saved, ...patch })); } catch { return false; }
    subs.forEach((fn) => fn(get()));
    return true;
  }
  function reset() { localStorage.removeItem(KEY); subs.forEach((fn) => fn(get())); }
  function subscribe(fn) { subs.push(fn); fn(get()); }
  if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) subs.forEach((fn) => fn(get())); });

  // Singapore is UTC+8 all year, so shift and read UTC fields.
  function sgt(now = new Date()) {
    const d = new Date(now.getTime() + 8 * 3600e3);
    return { date: d.toISOString().slice(0, 10), mins: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
  const toMins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const toTime = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const label = (t) => { const n = toMins(t), h = Math.floor(n / 60), m = n % 60; return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };
  const weekday = (date) => new Date(date + 'T00:00:00Z').getUTCDay();
  const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

  // ['10:00','17:00'] or null when closed. A special date beats the weekly hours.
  function hoursOn(date, st = get()) {
    const s = st.special.find((x) => x.date === date);
    return s ? s.hours : st.hours[weekday(date)];
  }
  // { open, text } e.g. "Open now, until 5pm" / "Closed now, opens Tue 10am"
  function status(now = new Date(), st = get()) {
    const { date, mins } = sgt(now);
    const h = hoursOn(date, st);
    if (h && mins >= toMins(h[0]) && mins < toMins(h[1])) return { open: true, text: `Open now, until ${label(h[1])}` };
    for (let i = 0; i < 15; i++) {
      const d = addDays(date, i), x = hoursOn(d, st);
      if (!x || (i === 0 && mins >= toMins(x[0]))) continue;
      const day = i === 0 ? 'today' : i === 1 ? 'tomorrow' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekday(d)];
      return { open: false, text: `Closed now, opens ${day} ${label(x[0])}` };
    }
    return { open: false, text: 'Closed for now' };
  }
  // Arrival times: the kitchen needs `wait` minutes after opening (or after now), last arrival an hour before closing.
  function slots(date, now = new Date(), st = get(), wait = st.pancakeWait) {
    const h = hoursOn(date, st), t = sgt(now);
    if (!h || date < t.date) return [];
    const earliest = Math.max(toMins(h[0]), date === t.date ? t.mins : 0) + wait;
    const out = [];
    for (let n = Math.ceil(earliest / 15) * 15; n <= toMins(h[1]) - 60; n += 15) out.push(toTime(n));
    return out;
  }
  const startAt = (time, wait) => toTime(Math.max(0, toMins(time) - wait));
  // "9123 4567" / "+65 9123 4567" -> "91234567", or null
  function phone(raw) { const d = String(raw).replace(/\D/g, '').replace(/^65(?=\d{8}$)/, ''); return /^[89]\d{7}$/.test(d) ? d : null; }
  const ref = (p) => `${p}-${Array.from({ length: 4 }, () => '23456789ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 31)]).join('')}`;

  const newRef = () => ref('S23');

  // Lines are { id, opt, qty }. Orders from before the bag only had a number of pancake plates.
  const PANCAKES = 'blueberry-pancakes';
  const lines = (o) => o.items || [{ id: PANCAKES, opt: '', qty: Number(o.qty) || 1 }];
  const waitFor = (items, st = get()) => (!items.length || items.some((l) => l.id === PANCAKES) ? st.pancakeWait : st.otherWait);
  function lineName(l) { const m = MENU.find((x) => x.id === l.id); return (m ? m.name : 'Removed dish') + (l.opt ? `, ${l.opt.toLowerCase()}` : ''); }
  function linePrice(l) { const m = MENU.find((x) => x.id === l.id), o = m?.opts?.find((x) => x[0] === l.opt); return o ? o[1] : m?.price ?? null; }

  // o: { name, phone, date, time, pax, items, note, pay }. pay: 'paynow', 'card' or 'cafe' (older orders have none, so they pay at the cafe). status: new -> cooking -> ready -> served, or cancelled
  function addOrder(o) {
    const st = get();
    const order = { ...o, ref: o.ref || newRef(), start: startAt(o.time, waitFor(lines(o), st)), status: 'new', created: new Date().toISOString() };
    return set({ orders: [...st.orders, order] }) ? order : null;
  }
  const money = (n) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
  const price = (m) => (m.price == null ? 'Ask in store' : (m.from ? 'from ' : '') + money(m.price));

  return { get, set, reset, subscribe, sgt, hoursOn, status, slots, startAt, newRef, addOrder, lines, lineName, linePrice, waitFor, phone, label, weekday, addDays, toMins, toTime, money, price };
})();
