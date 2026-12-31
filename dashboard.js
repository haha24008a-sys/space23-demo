const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayName = (d) => `${DAYS[S23.weekday(d)].slice(0, 3)} ${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const clock = (t) => { const n = S23.toMins(t), h = Math.floor(n / 60); return `${h % 12 || 12}:${String(n % 60).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`; };
const bigClock = (t) => esc(clock(t)).replace(/(am|pm)$/, '<small>$1</small>');
const span = (h) => (h ? `${S23.label(h[0])} to ${S23.label(h[1])}` : 'Closed');
const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const ago = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);
const wa = (phone, text) => `https://wa.me/65${phone}?text=${encodeURIComponent(text)}`;
const isActive = (o) => !['served', 'cancelled'].includes(o.status);
const items = (list) => list.flatMap(S23.lines).reduce((n, l) => n + l.qty, 0);
const payTag = (o) => (o.pay === 'paynow' ? 'Paid, PayNow' : o.pay === 'card' ? 'Paid, card' : 'Pay at counter');
const lineList = (o) => S23.lines(o).map((l) => `${l.qty} x ${esc(S23.lineName(l))}`);

let viewDay = null; // null = today, so the page rolls over at midnight
let doneOpen = false;
let editDate = null, editEvent = null;
let undo = null, toastTimer = 0;
const hourErrors = {}; // day index -> { hours, text } for a rejected choice still on screen

/* ---------- saving ---------- */
// Every change reads the state again first, so an order that arrives meanwhile is never overwritten.
function save(change, msg, undoChange) {
  const ok = S23.set(change(S23.get()));
  toast(ok ? msg : 'Not saved. This browser is blocking storage.', ok && undoChange);
  return ok;
}
function toast(msg, undoChange) {
  undo = undoChange || null;
  $('#toast p').textContent = msg;
  $('#toast [data-do=undo]').hidden = !undo;
  $('#toast').classList.add('on');
  hideLater();
}
function hideLater() {
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').matches(':hover, :focus-within') ? hideLater() : hideToast()), 10000);
}
function hideToast() { undo = null; $('#toast').classList.remove('on'); }
const patchOrder = (ref, patch) => (st) => ({ orders: st.orders.map((o) => (o.ref === ref ? { ...o, ...patch } : o)) });

/* ---------- painting ---------- */
// Only touches the DOM when the HTML changed, and puts keyboard focus back where it was.
const painted = {};
function paint(id, html) {
  if (painted[id] === html) return;
  painted[id] = html;
  const el = document.getElementById(id);
  const had = el.contains(document.activeElement) ? document.activeElement : null;
  el.innerHTML = html;
  if (had) ((had.dataset.k && [...el.querySelectorAll('[data-k]')].find((x) => x.dataset.k === had.dataset.k)) || $('#main')).focus({ preventScroll: true });
}

// Something nice to start on. The line changes every day.
const CHEER = {
  before: ["Let's make someone's day.", 'First coffee is for you.', "You've got this, team.", 'Ready when you are.'],
  open: ['Nice work so far.', 'Looking good out there.', "You're doing great.", 'One order at a time.'],
};
function greeting(st, now) {
  const h = S23.hoursOn(now.date, st), n = now.mins, lines = CHEER[h && n < S23.toMins(h[0]) + 120 ? 'before' : 'open'];
  return {
    hi: n < 720 ? 'Good morning' : n < 1080 ? 'Good afternoon' : 'Good evening',
    line: !h ? "It's a day off. Enjoy it." : n >= S23.toMins(h[1]) ? "That's a wrap. Thanks for today." : lines[+now.date.slice(8) % lines.length],
  };
}

function render() {
  const st = S23.get(), now = S23.sgt();
  const samples = st.orders.some((o) => o.sample);
  paint('sample', `<button class="btn quiet" data-k="sample" data-do="${samples ? 'clear' : 'load'}-sample">${samples ? 'Clear sample data' : 'Load sample day'}</button>`);
  const left = st.orders.filter((o) => o.date === now.date && isActive(o)).length;
  paint('badge', left ? `<b>${left}<span class="sr"> open orders</span></b>` : '');
  paint('moon-time', esc(clock(S23.toTime(now.mins))));
  renderToday(st, now);
  renderMenu(st);
  renderHours(st, now);
  renderEvents(st);
}

function timing(o, now) {
  const start = S23.toMins(o.start), due = S23.toMins(o.time), n = now.mins;
  if (o.date < now.date) return { late: true, text: `Never finished. It was due ${dayName(o.date)}.` };
  if (o.date > now.date) return { text: o.status === 'new' ? '' : { cooking: 'Cooking', ready: 'Ready' }[o.status] };
  const guest = due > n ? `Guest due in ${ago(due - n)}` : due === n ? 'Guest due now' : `Guest was due ${ago(n - due)} ago`;
  if (o.status === 'ready') return { text: `Ready. ${guest}.` };
  if (o.status === 'cooking') return { hot: true, late: due < n, text: due < n ? `Running late. ${guest}.` : `Cooking. ${guest}.` };
  if (start < n) return { late: true, due: true, text: `${ago(n - start)} late. Start cooking now.` };
  if (start === n) return { due: true, text: 'Start cooking now.' };
  return { text: `Start in ${ago(start - n)}` };
}
const STEP = { new: ['cooking', 'Start cooking', 'cooking'], cooking: ['ready', 'Mark ready', 'ready'], ready: ['served', 'Mark served', 'served'] };

// One step back, for when someone taps by accident.
const BACK = { cooking: ['new', 'not started'], ready: ['cooking', 'cooking'], served: ['ready', 'ready'] };
const UNDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>Undo';
let touched = { ref: '', at: 0 }; // the order tapped last
let leaving = '', leaveTimer = 0; // an order just served or cancelled keeps its place for a while, with Undo
function tap(ref) { // false for the second tap of a double tap
  if (touched.ref === ref && Date.now() - touched.at < 600) return false;
  touched = { ref, at: Date.now() };
  return true;
}
function linger(ref) {
  leaving = ref;
  clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => ($('.gone')?.matches(':focus-within') ? linger(ref) : (leaving = '', render())), 12000);
}
const isJust = (o) => touched.ref === o.ref && Date.now() - touched.at < 600;
const goneRow = (o) => `<li class="order gone${isJust(o) ? ' just' : ''}"><p><b>${esc(o.name)}</b> is ${o.status === 'served' ? 'served. Nice work.' : 'cancelled.'}</p>
    <button class="btn quiet undo" data-k="step-${esc(o.ref)}" data-do="back" data-id="${esc(o.ref)}">${UNDO}<span class="sr"> for ${esc(o.name)}</span></button></li>`;

function orderRow(o, now) {
  const t = timing(o, now), ref = esc(o.ref), step = STEP[o.status], phone = S23.phone(o.phone);
  const contact = o.sample ? 'Sample, no phone' : phone ? `<a href="tel:+65${phone}">${phone.slice(0, 4)} ${phone.slice(4)}</a>` : esc(o.phone);
  const msg = `Hi ${o.name}, your order is ready at Space 23, ${CONFIG.address}. Your order number is ${o.ref}. See you soon.`;
  const message = o.status !== 'ready' ? '' : o.sample || !phone
    ? `<span class="btn quiet off">${o.sample ? 'WhatsApp is off for samples' : 'No mobile number to message'}</span>`
    : `<a class="btn quiet" data-k="wa-${ref}" href="${esc(wa(phone, msg))}" target="_blank" rel="noopener">Message guest on WhatsApp</a>`;
  return `<li class="order ${esc(o.status)}${t.late ? ' late' : ''}${t.due ? ' due' : ''}${isJust(o) ? ' just' : ''}">
    <div class="start"><span>${o.status === 'new' ? 'Start cooking' : 'Planned start'}</span><strong>${bigClock(o.start)}</strong></div>
    <div class="who">
      <p class="say">${esc(t.text)}</p>
      <h2>${esc(o.name)}</h2>
      <ul class="items">${S23.lines(o).map((l, i) => { const img = MENU.find((m) => m.id === l.id)?.img; return `<li>${img ? `<img src="assets/sm/${esc(img)}.webp" alt="" width="44" height="44">` : '<i></i>'}${lineList(o)[i]}</li>`; }).join('')}</ul>
      <p class="facts"><span>Arrives <b>${esc(clock(o.time))}</b></span> <span>Party of <b>${esc(o.pax)}</b></span> <span class="pay-tag">${payTag(o)}</span></p>
      ${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
      <p class="small"><span>${ref}</span> <span>${contact}</span></p>
    </div>
    <div class="acts">
      <button class="btn main step" data-k="step-${ref}" data-do="step" data-id="${ref}">${step[1]}<span class="sr"> for ${esc(o.name)}</span></button>
      ${BACK[o.status] ? `<button class="btn quiet undo" data-k="undo-${ref}" data-do="back" data-id="${ref}">${UNDO}<span class="sr">, ${esc(o.name)} is ${BACK[o.status][1]}</span></button>` : ''}
      ${message}
      <button class="btn quiet" data-k="cancel-${ref}" data-do="cancel" data-id="${ref}">Cancel<span class="sr"> order for ${esc(o.name)}</span></button>
    </div></li>`;
}

function renderToday(st, now) {
  const day = viewDay || now.date, isToday = day === now.date, h = S23.hoursOn(day, st);
  const all = st.orders.filter((o) => o.date === day).sort((a, b) => S23.toMins(a.start) - S23.toMins(b.start) || S23.toMins(a.time) - S23.toMins(b.time));
  const active = all.filter(isActive), done = all.filter((o) => !isActive(o) && o.ref !== leaving), shown = all.filter((o) => isActive(o) || o.ref === leaving);
  const toMake = active.filter((o) => o.status !== 'ready');
  const fresh = active.filter((o) => o.status === 'new');
  const overdue = isToday ? fresh.filter((o) => S23.toMins(o.start) <= now.mins) : [];
  const next = fresh.find((o) => !overdue.includes(o));
  const closedNow = isToday && h && now.mins >= S23.toMins(h[1]);

  let line;
  if (!all.length) line = !h ? `Closed ${isToday ? 'today' : 'this day'}` : closedNow ? 'Closed for the day' : 'No orders yet';
  else if (!active.length) line = 'All done';
  else if (overdue.length) line = `Start ${overdue.length === 1 ? '1 order' : overdue.length + ' orders'} now${next ? `, next at ${clock(next.start)}` : ''}`;
  else line = next ? `Next start ${clock(next.start)}` : 'Nothing left to start';
  if (!active.length && all.length) line += isToday ? '. Nice work today.' : '.';
  else if (all.length) line += `. ${count(items(toMake), 'item')} left ${isToday ? 'today' : 'to make'}.`;

  const soon = !h ? '' : `Open ${span(h)}.`;
  const warn = [
    active.length && !h ? `The cafe is closed ${isToday ? 'today' : 'this day'}, but ${count(active.length, 'order')} ${active.length === 1 ? 'is' : 'are'} booked. Tell the guests.` : '',
    h && active.some((o) => S23.toMins(o.time) >= S23.toMins(h[1]) || S23.toMins(o.time) < S23.toMins(h[0])) ? 'Some guests are booked outside the opening hours for this day.' : '',
    isToday && st.soldOut.includes('blueberry-pancakes') ? 'Pancakes are marked sold out on the website.' : '',
  ].filter(Boolean);
  const hello = greeting(st, now), kept = all.filter((o) => o.status !== 'cancelled'); // one little moon per order, filling up as it goes
  paint('today-head', `
    <div class="days">
      <button class="btn quiet" data-k="prev" data-do="day" data-id="${S23.addDays(day, -1)}" aria-label="${dayName(S23.addDays(day, -1))}, previous day">${dayName(S23.addDays(day, -1)).slice(0, -4)}</button>
      <p><b>${isToday ? 'Today, ' : ''}${dayName(day)}</b> <span>${isToday ? `<span class="sr">It is ${clock(S23.toTime(now.mins))}.</span>` : ''}${soon}</span></p>
      <button class="btn quiet" data-k="next" data-do="day" data-id="${S23.addDays(day, 1)}" aria-label="${dayName(S23.addDays(day, 1))}, next day">${dayName(S23.addDays(day, 1)).slice(0, -4)}</button>
      ${isToday ? '' : '<button class="btn quiet" data-k="today" data-do="day" data-id="">Go to today</button>'}
    </div>
    <p class="hi">${isToday ? `${hello.hi}. ${hello.line}` : ''}</p>
    <h1 id="h-today">${line}</h1>
    ${kept.length ? `<p class="phases">${kept.map((o) => `<i class="${esc(o.status)}"></i>`).join('')}<span>${kept.filter((o) => o.status === 'served').length} of ${kept.length} served</span></p>` : ''}
    ${warn.map((w) => `<p class="warn">${w}</p>`).join('')}`);

  const later = [...new Set(st.orders.filter((o) => isActive(o) && o.date > day).map((o) => o.date))].sort()[0];
  const laterBtn = later ? `<button class="btn quiet" data-k="later" data-do="day" data-id="${esc(later)}">See ${dayName(later)}, ${count(st.orders.filter((o) => o.date === later && isActive(o)).length, 'order')}</button>` : '';
  let html = '';
  if (shown.length) {
    html = '<ol class="queue">';
    let marked = !isToday;
    for (const o of shown) {
      if (!marked && S23.toMins(o.start) > now.mins) { html += `<li class="now"><span>Now, ${clock(S23.toTime(now.mins))}</span></li>`; marked = true; }
      html += isActive(o) ? orderRow(o, now) : goneRow(o);
    }
    html += '</ol>';
  } else {
    html = `<div class="empty"><p>${!st.orders.length
      ? 'When a guest orders ahead on the website, the order lands here with the time to start cooking. Load a sample day to see it working.'
      : all.length ? 'Every order for this day is served or cancelled.' : 'Orders from the website show up here by themselves.'}</p>
      ${!st.orders.length ? '<button class="btn main" data-k="load2" data-do="load-sample">Load sample day</button>' : ''}</div>`;
  }
  html += laterBtn && `<p class="later">${laterBtn}</p>`;
  if (done.length) html += `<details class="done"${doneOpen ? ' open' : ''}><summary data-k="done">Served and cancelled (${done.length})</summary><ul>${done.map((o) => `
    <li><p><b>${esc(clock(o.time))}</b> ${esc(o.name)}, ${lineList(o).join(', ')}. ${o.status === 'served' ? 'Served' : 'Cancelled'}. ${payTag(o)}. <span class="small">${esc(o.ref)}${o.sample ? '' : ' ' + esc(o.phone)}</span></p>
    <button class="btn quiet" data-k="back-${esc(o.ref)}" data-do="back" data-id="${esc(o.ref)}">Put back<span class="sr"> ${esc(o.name)}</span></button></li>`).join('')}</ul></details>`;
  paint('today-list', html);
}

const WAIT = [5, 120]; // shortest and longest pancake wait, in minutes
function setWait(n) {
  const was = S23.get().pancakeWait, to = Math.min(WAIT[1], Math.max(WAIT[0], n));
  if (to !== was) save(() => ({ pancakeWait: to }), `${LIVE} Pancakes take ${to} minutes.${to !== n ? ` It can be ${WAIT[0]} to ${WAIT[1]}.` : ''}`, () => ({ pancakeWait: was }));
}
function renderMenu(st) {
  paint('wait', `<div class="wait"><div><h2>Pancake wait</h2><p>Orders with pancakes start this long before the guest arrives, everything else ${esc(st.otherWait)} minutes before. Orders already in keep their time.</p></div>
    <div class="stepper"><button class="btn quiet" data-k="w-" data-do="wait" data-id="-1" aria-label="1 minute less"${st.pancakeWait <= WAIT[0] ? ' aria-disabled="true"' : ''}>&minus;</button>
    <label><input type="number" inputmode="numeric" id="wait-min" data-k="w-in" min="${WAIT[0]}" max="${WAIT[1]}" value="${esc(st.pancakeWait)}" aria-label="Pancake wait in minutes"> min</label>
    <button class="btn quiet" data-k="w+" data-do="wait" data-id="1" aria-label="1 minute more"${st.pancakeWait >= WAIT[1] ? ' aria-disabled="true"' : ''}>+</button></div></div>`);
  paint('menu-list', CATS.map((c) => `<div class="cat w-${c.id}"><h2>${esc(c.name)}</h2><ul>${MENU.filter((m) => m.cat === c.id).map((m) => {
    const on = !st.soldOut.includes(m.id);
    return `<li><button class="dish${on ? '' : ' out'}" role="switch" aria-checked="${on}" aria-label="${esc(m.name)}, on the menu" data-k="m-${m.id}" data-do="dish" data-id="${m.id}">
      ${m.img ? `<img src="assets/food/${m.img}.webp" alt="" loading="lazy" width="56" height="56">` : '<i></i>'}
      <span><b>${esc(m.name)}</b><small>${esc(S23.price(m))}</small></span><em>${on ? 'On' : 'Sold out'}</em></button></li>`;
  }).join('')}</ul></div>`).join(''));
}

const TIMES = Array.from({ length: 72 }, (_, i) => S23.toTime(360 + 15 * i)); // 6am to 11:45pm
const timeOptions = (sel) => [...new Set([...TIMES, sel])].sort().map((t) => `<option value="${esc(t)}"${t === sel ? ' selected' : ''}>${clock(t)}</option>`).join('');

function renderHours(st, now) {
  const s = S23.status(new Date(), st), h = S23.hoursOn(now.date, st);
  paint('preview', `<p class="preview"><span>The website says</span> <b>${esc(s.text)}</b> <span>Today, ${dayName(now.date)}: ${esc(span(h))}.</span></p>`);
  paint('weekly', [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const bad = hourErrors[d], x = bad ? bad.hours : st.hours[d];
    return `<div class="row day" role="group" aria-label="${DAYS[d]}"><label class="check"><input type="checkbox" data-k="open-${d}" data-hour="open" data-day="${d}"${x ? ' checked' : ''}> <b>${DAYS[d]}</b></label>
      ${x ? `<select aria-label="${DAYS[d]} opens" data-k="from-${d}" data-hour="from" data-day="${d}"${bad ? ` aria-invalid="true" aria-describedby="err-${d}"` : ''}>${timeOptions(x[0])}</select><span>to</span><select aria-label="${DAYS[d]} closes" data-k="to-${d}" data-hour="to" data-day="${d}"${bad ? ` aria-invalid="true" aria-describedby="err-${d}"` : ''}>${timeOptions(x[1])}</select>` : '<span class="shut">Closed</span>'}
      ${bad ? `<p class="err" role="alert" id="err-${d}">${bad.text}</p>` : ''}</div>`;
  }).join(''));
  const list = st.special.filter((x) => x.date >= now.date).sort((a, b) => a.date.localeCompare(b.date));
  paint('special-list', list.map((x) => `<div class="row"><p><b>${dayName(x.date)} ${x.date.slice(0, 4)}</b> ${esc(x.label)}<br>${esc(span(x.hours))}</p>
    <button class="btn quiet" data-k="se-${esc(x.date)}" data-do="edit-date" data-id="${esc(x.date)}">Edit<span class="sr"> ${dayName(x.date)}</span></button>
    <button class="btn quiet" data-k="sr-${esc(x.date)}" data-do="remove-date" data-id="${esc(x.date)}">Remove<span class="sr"> ${dayName(x.date)}</span></button></div>`).join('') || '<p class="none">No special dates coming up.</p>');
  const input = $('#notice-form').notice;
  if (input.dataset.saved !== st.notice) input.value = input.dataset.saved = st.notice; // leaves half-typed text alone
  $('#clear-notice').hidden = !st.notice;
}

function renderEvents(st) {
  paint('event-list', st.events.map((e) => `<div class="row"><p><b>${esc(e.title)}</b><br>${esc(e.when)}${e.past ? ', finished' : ''}</p>
    <button class="btn quiet" data-k="ee-${esc(e.id)}" data-do="edit-event" data-id="${esc(e.id)}">Edit<span class="sr"> ${esc(e.title)}</span></button>
    <button class="btn quiet" data-k="er-${esc(e.id)}" data-do="remove-event" data-id="${esc(e.id)}">Remove<span class="sr"> ${esc(e.title)}</span></button></div>`).join('') || '<p class="none">Nothing listed. Add the next one below.</p>');
}

/* ---------- sample day ---------- */
function loadSample() {
  const st = S23.get(), now = S23.sgt(), wait = st.pancakeWait;
  let day, slots, i = -1;
  for (let n = 0; n < 15 && i < 0; n++) {
    day = S23.addDays(now.date, n);
    slots = S23.slots(day, new Date(day + 'T00:00:00+08:00'), st);
    i = slots.findIndex((t) => n > 0 || S23.toMins(t) - wait > now.mins); // first start still ahead of us
  }
  if (i < 0) return toast('No open day in the next two weeks. Set opening hours first.');
  const from = Math.max(0, Math.min(i - 4, slots.length - 6));
  const picks = slots.slice(from, from + 6);
  const behind = i - from; // how many of these should have started already
  const extra = [[2, 1, ''], [4, 2, 'One without butter, please'], [2, 1, ''], [3, 2, 'Bringing a pram'], [2, 1, ''], [5, 3, 'Birthday, one candle']];
  const also = [[['white', 'Hot']], [['mushroom-toast']], [['iced-matcha']], [['big-breakfast'], ['black', 'Iced']], [], [['lemon-drizzle']]];
  const orders = picks.map((time, n) => {
    const back = day === now.date ? behind - n : 0; // 1 = latest one due, left unstarted so the queue shows a late order
    return { ref: `SAMPLE-${n + 1}`, name: `Sample guest ${n + 1}`, phone: '', date: day, time, pax: extra[n][0], items: [{ id: 'blueberry-pancakes', opt: '', qty: extra[n][1] }, ...also[n].map(([id, opt = '']) => ({ id, opt, qty: 1 }))], note: extra[n][2], start: S23.startAt(time, wait), status: back <= 1 ? 'new' : back === 2 ? 'cooking' : back === 3 ? 'ready' : 'served', created: new Date().toISOString(), sample: true };
  });
  viewDay = day === now.date ? null : day;
  save((s) => ({ orders: [...s.orders.filter((o) => !o.sample), ...orders] }),
    viewDay ? `Sample day loaded for ${dayName(day)}, the next open day.` : 'Sample day loaded.');
  location.hash = '#today';
}

/* ---------- actions ---------- */
const LIVE = 'Live on the website.';
const act = {
  'load-sample': loadSample,
  'clear-sample'() {
    const so = S23.get().orders.filter((o) => o.sample);
    save((s) => ({ orders: s.orders.filter((o) => !o.sample) }), 'Sample data cleared. Real orders are untouched.',
      (s) => ({ orders: [...s.orders, ...so] }));
  },
  undo() { const u = undo; if (u) { $('#main').focus({ preventScroll: true }); save(u, 'Undone.'); } },
  dismiss: hideToast,
  day(id) { viewDay = id && id !== S23.sgt().date ? id : null; render(); },
  step(ref) {
    const o = S23.get().orders.find((x) => x.ref === ref), step = STEP[o?.status];
    if (!step || !tap(ref)) return;
    if (step[0] === 'served') linger(ref);
    save(patchOrder(ref, { status: step[0] }), step[0] === 'served' ? `${o.name} is served. Nice work.` : `Saved. ${o.name} is ${step[2]}.`, patchOrder(ref, { status: o.status }));
  },
  cancel(ref) {
    const o = S23.get().orders.find((x) => x.ref === ref);
    if (!o || !tap(ref)) return;
    linger(ref);
    save(patchOrder(ref, { status: 'cancelled', was: o.status }), `Cancelled ${o.name}.${o.sample ? '' : ' The guest has not been told.'}`, patchOrder(ref, { status: o.status }));
  },
  back(ref) {
    const o = S23.get().orders.find((x) => x.ref === ref);
    if (!o || !tap(ref)) return;
    const to = BACK[o.status]?.[0] || (STEP[o.was] ? o.was : 'new');
    if (leaving === ref) leaving = '';
    save(patchOrder(ref, { status: to }), `Undone. ${o.name} is ${{ new: 'not started', cooking: 'cooking', ready: 'ready' }[to]}.`);
  },
  dish(id) {
    const out = S23.get().soldOut.includes(id), name = MENU.find((m) => m.id === id).name;
    const flip = (off) => (s) => ({ soldOut: off ? [...new Set([...s.soldOut, id])] : s.soldOut.filter((x) => x !== id) });
    save(flip(!out), `${LIVE} ${name} is ${out ? 'back on' : 'sold out'}.`, flip(out));
  },
  wait(d) { setWait(S23.get().pancakeWait + Number(d)); },
  'edit-date'(date) {
    const x = S23.get().special.find((s) => s.date === date), f = $('#special-form');
    f.reset(); editDate = date;
    f.date.value = date; f.label.value = x.label || ''; f.closed.checked = !x.hours;
    if (x.hours) fillTimes(x.hours);
    openEdit(f, `Edit ${dayName(date)}`); toggleTimes();
  },
  'remove-date'(date) {
    const x = S23.get().special.find((s) => s.date === date);
    if (editDate === date) $('#special-form').reset();
    save((s) => ({ special: s.special.filter((y) => y.date !== date) }), `${LIVE} ${dayName(date)} is back to weekly hours.`, (s) => ({ special: [...s.special.filter((y) => y.date !== date), x] }));
  },
  'clear-notice'() {
    const was = S23.get().notice;
    $('#notice-form').notice.dataset.saved = '\0'; // force the field to follow the cleared state
    save(() => ({ notice: '' }), `${LIVE} Notice removed.`, () => ({ notice: was }));
  },
  'edit-event'(id) {
    const e = S23.get().events.find((x) => x.id === id), f = $('#event-form');
    f.reset(); editEvent = id;
    f.title.value = e.title; f.when.value = e.when; f.desc.value = e.desc || ''; f.past.checked = !!e.past;
    openEdit(f, `Edit ${e.title}`);
  },
  'remove-event'(id) {
    const list = S23.get().events, at = list.findIndex((x) => x.id === id), e = list[at];
    if (editEvent === id) $('#event-form').reset();
    save((s) => ({ events: s.events.filter((x) => x.id !== id) }), `${LIVE} ${e.title} removed.`, (s) => ({ events: s.events.toSpliced(at, 0, e) }));
  },
  'show-new'(id) { viewDay = id === S23.sgt().date ? null : id; clearArrivals(); render(); location.hash = '#today'; },
  'hide-new': clearArrivals,
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b) act[b.dataset.do](b.dataset.id, b);
});

/* ---------- hours and forms ---------- */
document.addEventListener('keydown', (e) => { if (e.target.id === 'wait-min' && e.key === 'Enter') e.target.blur(); });
document.addEventListener('focusin', (e) => { if (e.target.id === 'wait-min') e.target.select(); });
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.hour) {
    const d = Number(el.dataset.day), kind = el.dataset.hour, was = S23.get().hours[d];
    const setDay = (h) => (s) => ({ hours: s.hours.map((x, i) => (i === d ? h : x)) });
    let h = null;
    if (kind === 'open') h = el.checked ? DEFAULTS.hours[d] || ['10:00', '17:00'] : null;
    else { h = [...(hourErrors[d]?.hours || was)]; h[kind === 'from' ? 0 : 1] = el.value; }
    if (h && h[1] <= h[0]) {
      hourErrors[d] = { hours: h, text: `Not saved. ${DAYS[d]} must close after it opens. The website still says ${span(was).toLowerCase()}.` };
      hideToast();
      return render();
    }
    delete hourErrors[d];
    save(setDay(h), `${LIVE} ${DAYS[d]}: ${span(h).toLowerCase()}.`, setDay(was));
  }
  if (el.id === 'wait-min') {
    if (el.value) setWait(Math.round(el.value));
    const now = $('#wait-min'); now.value = S23.get().pancakeWait; // an empty or out of range number goes back to what is saved
  }
  if (el.name === 'closed') toggleTimes();
});
const toggleTimes = () => { $('#special-times').hidden = $('#special-form').closed.checked; };
function fillTimes(h) { const f = $('#special-form'); f.from.innerHTML = timeOptions(h[0]); f.to.innerHTML = timeOptions(h[1]); }
function openEdit(f, title) {
  $('h3', f).textContent = title;
  $('[type=reset]', f).hidden = false;
  f.scrollIntoView({ block: 'center' });
  f.elements[0].focus({ preventScroll: true });
}
function fail(f, name, text) {
  $('.err', f).textContent = text;
  f[name].setAttribute('aria-invalid', 'true');
  f[name].focus();
}
for (const f of document.querySelectorAll('.form')) {
  f.addEventListener('input', () => { $('.err', f).textContent = ''; f.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid')); });
}
$('#special-form').addEventListener('reset', (e) => {
  editDate = null;
  $('#special-title').textContent = 'Add a date';
  $('.err', e.target).textContent = '';
  $('[type=reset]', e.target).hidden = true;
  fillTimes(['10:00', '17:00']);
  setTimeout(toggleTimes); // the browser clears the fields after this event
});
$('#event-form').addEventListener('reset', (e) => {
  editEvent = null;
  $('#event-title').textContent = 'Add an event';
  $('.err', e.target).textContent = '';
  $('[type=reset]', e.target).hidden = true;
});
$('#special-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, date = f.date.value, old = editDate, before = S23.get().special;
  if (!date) return fail(f, 'date', 'Pick a date.');
  if (date < S23.sgt().date) return fail(f, 'date', 'That date has passed. Pick today or later.');
  if (date !== old && before.some((x) => x.date === date)) return fail(f, 'date', `${dayName(date)} is already in the list. Edit that one instead.`);
  const hours = f.closed.checked ? null : [f.from.value, f.to.value];
  if (hours && hours[1] <= hours[0]) return fail(f, 'to', 'Closing time must be after opening time.');
  const entry = { date, label: f.label.value.trim(), hours };
  if (save((s) => ({ special: [...s.special.filter((x) => x.date !== old && x.date !== date), entry] }), `${LIVE} ${dayName(date)}: ${span(hours).toLowerCase()}.`, () => ({ special: before }))) f.reset();
});
$('#notice-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, text = f.notice.value.trim(), was = S23.get().notice;
  if (!text) return was ? act['clear-notice']() : fail(f, 'notice', 'Type the notice first.');
  save(() => ({ notice: text }), `${LIVE} Notice is showing.`, () => ({ notice: was }));
});
$('#event-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, before = S23.get().events;
  const entry = { title: f.title.value.trim(), when: f.when.value.trim(), desc: f.desc.value.trim(), past: f.past.checked };
  if (!entry.title) return fail(f, 'title', 'Give the event a title.');
  if (!entry.when) return fail(f, 'when', 'Say when it is.');
  const id = editEvent;
  if (save((s) => ({ events: s.events.some((x) => x.id === id) ? s.events.map((x) => (x.id === id ? { ...x, ...entry } : x)) : [{ id: `e${Date.now()}`, ...entry }, ...s.events] }), `${LIVE} ${entry.title} saved.`, () => ({ events: before }))) f.reset();
});

/* ---------- orders arriving from the website ---------- */
let seen = null, arrivals = [];
function noticeArrivals(st) {
  const all = st.orders;
  if (seen) arrivals.push(...all.filter((x) => !x.sample && !seen.has(x.ref)));
  seen = new Set([...(seen || []), ...all.map((x) => x.ref)]);
  if (!arrivals.length) return;
  const x = arrivals.at(-1), more = arrivals.length > 1 ? ` ${arrivals.length} new since you last looked.` : '';
  paint('arrival', `<div class="arrival"><p><b>New order from ${esc(x.name)}.</b> ${lineList(x).join(', ')}. ${dayName(x.date)}, start cooking at ${esc(clock(x.start))}.${more}</p>
    <button class="btn" data-do="show-new" data-id="${esc(x.date)}">Show</button><button class="btn" data-do="hide-new">Close</button></div>`);
}
function clearArrivals() { arrivals = []; paint('arrival', ''); }

/* ---------- start ---------- */
function route() {
  const tab = ['today', 'menu', 'hours', 'events'].find((t) => location.hash === `#${t}`);
  if (!tab && location.hash && document.body.dataset.tab) return; // the skip link, not a tab
  const on = tab || 'today';
  document.body.dataset.tab = on;
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== `p-${on}`;
  for (const a of document.querySelectorAll('.nav a')) a.hash === `#${on}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
document.addEventListener('toggle', (e) => { if (e.target.matches('.done')) doneOpen = e.target.open; }, true);
{ // the hello screen: tap or press any key to skip it
  const g = greeting(S23.get(), S23.sgt()), el = $('#hello'), skip = () => el.classList.add('skip-it');
  $('#hello-hi').textContent = `${g.hi}.`; $('#hello-line').textContent = g.line;
  el.addEventListener('click', skip); addEventListener('keydown', skip, { once: true });
}
fillTimes(['10:00', '17:00']);
S23.subscribe((st) => { noticeArrivals(st); render(); });
setInterval(render, 10000); // minutes move on
route();
