const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const day3 = (date) => DAYS[S23.weekday(date)].slice(0, 3);
const dayMonth = (date) => new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
const pretty = (date) => `${day3(date)} ${dayMonth(date)}`;
const span = (h) => (h ? `${S23.label(h[0])} to ${S23.label(h[1])}` : 'Closed');
const PANCAKE = MENU.find((m) => m.pancake);
const waLink = (text) => `https://wa.me/${encodeURIComponent(CONFIG.whatsapp)}?text=${encodeURIComponent(text)}`;
const guest = {
  get() { try { return JSON.parse(localStorage.getItem('s23-guest')) || {}; } catch { return {}; } },
  set(g) { try { localStorage.setItem('s23-guest', JSON.stringify(g)); } catch { /* storage blocked: no prefill next time */ } },
};

// Swap in new HTML only when it changed, keeping what the visitor typed, opened and focused.
function paint(el, html) {
  if (el.painted === html) return;
  const kept = [...el.querySelectorAll('input:not([type=radio]), textarea')].map((f) => [f.id, f.value]);
  const open = [...el.querySelectorAll('details[open]')].map((d) => d.id);
  const focus = el.contains(document.activeElement) && document.activeElement.id;
  el.innerHTML = el.painted = html;
  kept.forEach(([id, v]) => { if ($(id)) $(id).value = v; });
  open.forEach((id) => { if ($(id)) $(id).open = true; });
  if (focus && $(focus)) $(focus).focus({ preventScroll: true });
}
function fieldError(input, text) {
  $(input.id + '-err').textContent = text;
  text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
  return !text;
}
function checkPerson(name, phone) {
  const a = fieldError(name, name.value.trim() ? '' : 'Add your name.');
  const b = fieldError(phone, S23.phone(phone.value) ? '' : 'Enter an 8-digit Singapore mobile number, like 9123 4567.');
  if (!a) name.focus(); else if (!b) phone.focus();
  return a && b;
}

/* Menu: one world per category. Scrolling down flies you sideways through them. */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const flight = $('menu'), pin = $('pin'), track = $('track');
const worlds = CATS.map((c) => ({ ...c, items: MENU.filter((m) => m.cat === c.id), sel: 0, turn: 0 }));
const pic = (m, sm) => (m.img ? `<img src="assets/${sm ? 'sm' : 'food'}/${m.img}.webp" width="900" height="900" loading="lazy" alt="${sm ? '' : esc(m.name)}" draggable="false">` : `<span class="nopic">${esc(sm ? m.name[0] : m.name)}</span>`);
track.innerHTML = worlds.map((w, wi) => `<article class="world w-${w.id}" id="w-${w.id}" data-w="${wi}" aria-labelledby="wh-${w.id}">
  <h2 id="wh-${w.id}">${esc(w.name)}</h2><p class="mood">${esc(w.mood)}</p>
  <div class="orbit" style="--n:${w.items.length}">
    <div class="planet"></div>
    ${w.items.map((m, i) => `<button type="button" class="sat" style="--i:${i}" data-pick="${i}" data-item="${m.id}" tabindex="-1" aria-hidden="true">${pic(m, true)}</button>`).join('')}
  </div>
  <ul class="dishes">${w.items.map((m, i) => `<li data-item="${m.id}"><button type="button" class="dish" data-pick="${i}">
    <span class="dn">${esc(m.name)} <em class="sold" hidden>Sold out today</em></span><span class="dp">${esc(S23.price(m))}</span></button>
    <div class="more"><p>${esc(m.desc)}${m.pancake ? ' <a href="#pancakes">Order ahead</a>' : ''}</p></div></li>`).join('')}</ul>
  ${wi === worlds.length - 1 || wi === 0 ? '<p class="fine">Prices come from public reviews and are to be confirmed by Space 23. We are not halal-certified.</p>' : ''}
</article>`).join('');
$('rail').innerHTML = $('drop-cats').innerHTML = worlds.map((w, i) => `<a href="#w-${w.id}" data-go="${i}" class="r-${w.id}">${esc(w.name)}</a>`).join('');

function choose(wi, i) {
  const w = worlds[wi], el = track.children[wi], n = w.items.length;
  let step = (i - w.sel) % n; // turn the short way round
  if (step > n / 2) step -= n; else if (step < -n / 2) step += n;
  w.turn -= step; w.sel = i;
  el.querySelector('.orbit').style.setProperty('--turn', w.turn);
  const planet = el.querySelector('.planet');
  planet.innerHTML = pic(w.items[i]); planet.dataset.item = w.items[i].id;
  el.querySelectorAll('.dish').forEach((b, k) => { b.setAttribute('aria-pressed', k === i); b.parentElement.classList.toggle('on', k === i); b.nextElementSibling.inert = k !== i; });
  el.querySelectorAll('.sat').forEach((b, k) => b.classList.toggle('on', k === i));
  markSold(S23.get());
}
function markSold(st) {
  document.querySelectorAll('[data-item]').forEach((el) => {
    const out = st.soldOut.includes(el.dataset.item);
    el.classList.toggle('is-sold', out);
    const tag = el.querySelector('.sold'); if (tag) tag.hidden = !out;
  });
}
track.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b) choose(+b.closest('.world').dataset.w, +b.dataset.pick); });

const last = worlds.length - 1;
let world = -1;
const flightTop = () => flight.getBoundingClientRect().top + scrollY;
const legLength = () => (flight.offsetHeight - pin.offsetHeight) / last;
function goWorld(i, smooth = true) {
  if (calm) { track.scrollTo({ left: track.children[i].offsetLeft }); flight.scrollIntoView(); return; }
  const far = Math.abs(i - world) > 1 || scrollY < flightTop() - 10 || scrollY > flightTop() + flight.offsetHeight - innerHeight + 10;
  scrollTo({ top: flightTop() + i * legLength(), behavior: smooth && !far ? 'smooth' : 'instant' });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-go]');
  if (!a) return;
  e.preventDefault(); goWorld(+a.dataset.go);
});
// Tabbing into a dish brings its world along. A finger swipe sideways works too.
track.addEventListener('focusin', (e) => { const i = +e.target.closest('.world').dataset.w; if (i !== world && e.target.matches(':focus-visible')) { pin.scrollLeft = 0; goWorld(i, false); } });
let t0 = null;
pin.addEventListener('touchstart', (e) => { t0 = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
pin.addEventListener('touchend', (e) => {
  if (!t0 || calm) return;
  const dx = e.changedTouches[0].clientX - t0.clientX, dy = e.changedTouches[0].clientY - t0.clientY;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) goWorld(Math.max(0, Math.min(last, world + (dx < 0 ? 1 : -1))));
}, { passive: true });

function markWorld(i) {
  if (i === world) return;
  world = i; pin.dataset.world = worlds[i].id;
  $('rail').querySelectorAll('a').forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}

/* Pancakes ahead */
const form = $('order');
const pick = { date: null, time: null };
let placed = null;
form.elements.name.value = guest.get().name || '';
form.elements.phone.value = guest.get().phone || '';

const soldOn = (date, st) => date === S23.sgt().date && st.soldOut.includes(PANCAKE.id); // sold out is a today thing
const slotsOn = (date, st) => (soldOn(date, st) ? [] : S23.slots(date, new Date(), st));

// The clock face: the slice is the cooking, its end is when you eat.
$('ticks').innerHTML = Array.from({ length: 12 }, (_, i) => `<line x1="100" y1="14" x2="100" y2="22" transform="rotate(${i * 30} 100 100)"/>`).join('');
function drawClock(time, wait) {
  const end = time ? S23.toMins(time) : 0, a = ((end - wait) % 60) * 6, xy = (d) => `${100 + 84 * Math.sin(d * Math.PI / 180)} ${100 - 84 * Math.cos(d * Math.PI / 180)}`;
  $('wedge').setAttribute('d', !time ? '' : wait >= 60 ? 'M100 16a84 84 0 1 1-.1 0z' : `M100 100L${xy(a)}A84 84 0 ${wait > 30 ? 1 : 0} 1 ${xy(a + wait * 6)}Z`);
  $('hand-m').style.transform = `rotate(${end * 6}deg)`; $('hand-h').style.transform = `rotate(${end / 2}deg)`;
}

function renderOrder(st) {
  const today = S23.sgt().date;
  const week = Array.from({ length: 7 }, (_, i) => S23.addDays(today, i));
  const next = week.find((d) => slotsOn(d, st).length);
  if (!week.includes(pick.date) || !S23.hoursOn(pick.date, st)) pick.date = next || null;
  const times = pick.date ? slotsOn(pick.date, st) : [];
  const lost = pick.time && !times.includes(pick.time);
  if (lost) pick.time = null;

  $('wait').textContent = st.pancakeWait;
  paint($('days'), week.map((d, i) => {
    const h = S23.hoursOn(d, st), under = !h ? 'Closed' : i === 0 ? 'Today' : dayMonth(d).split(' ')[1];
    return `<label class="pick"><input type="radio" name="date" id="d-${d}" value="${d}"${h ? '' : ' disabled'}><small>${day3(d)}</small><b>${+d.slice(8)}</b><small>${under}</small></label>`;
  }).join(''));
  week.forEach((d) => { $('d-' + d).checked = d === pick.date; });

  const offer = next ? ` <button type="button" data-day="${next}">Order for ${pretty(next)}</button>` : ' Please check back soon.';
  const todayGone = soldOn(today, st) ? 'Pancakes are sold out today.' : S23.hoursOn(today, st) ? 'No pancake times left today.' : '';
  let msg = '';
  if (!pick.date) msg = 'No pancake times in the next 7 days. Please check back soon.';
  else if (!times.length) msg = (pick.date === today ? todayGone : `No pancake times on ${pretty(pick.date)}.`) + offer;
  else if (pick.date !== today && todayGone && !slotsOn(today, st).length) msg = `${todayGone} You're ordering for ${pretty(pick.date)}.`;
  paint($('day-msg'), msg);

  $('time-set').hidden = !times.length;
  paint($('times'), times.map((t) => `<label class="pick"><input type="radio" name="time" id="t-${t}" value="${t}">${S23.label(t)}</label>`).join(''));
  times.forEach((t) => { $('t-' + t).checked = t === pick.time; });
  if (lost) $('time-err').textContent = 'That time is no longer available. Pick another one.';

  $('live').hidden = !times.length;
  $('live').className = pick.time ? 'live' : 'live idle';
  const say = pick.time ? `The kitchen starts at ${S23.label(S23.startAt(pick.time, st.pancakeWait))}, you eat at ${S23.label(pick.time)}.` : "Pick a time and we'll work out when to start cooking.";
  if ($('live').textContent !== say) $('live').textContent = say;
  drawClock(pick.time, st.pancakeWait);
  form.querySelector('[type=submit]').disabled = !times.length;
}

const STATES = { new: 'Order placed', cooking: 'On the griddle now', ready: 'Ready for you', served: 'Served', cancelled: 'Cancelled by the cafe' };
function renderDone(st) {
  form.hidden = !!placed; $('done').hidden = !placed;
  if (!placed) return;
  const o = st.orders.find((x) => x.ref === placed.ref) || placed;
  const plates = `${o.qty} ${o.qty === 1 ? 'plate' : 'plates'} of blueberry pancakes`;
  const text = `Hi Space 23, I'd like to order pancakes ahead.\nRef: ${o.ref}\n${plates}\nArriving: ${pretty(o.date)}, ${S23.label(o.time)}\nPeople: ${o.pax}\nName: ${o.name}\nMobile: ${o.phone}${o.note ? `\nNote: ${o.note}` : ''}`;
  paint($('done'), `<p class="state" role="status">${esc(STATES[o.status] || STATES.new)}</p>
    <h3>See you ${esc(pretty(o.date))} at ${S23.label(o.time)}, ${esc(o.name)}</h3>
    <p class="lead">${plates}. The kitchen starts at ${S23.label(o.start)}, you eat at ${S23.label(o.time)}.</p>
    <p>Your order number is <b>${esc(o.ref)}</b>. Pay at the cafe. This doesn't reserve a table.</p>
    ${CONFIG.whatsapp ? '<p>Send the details on WhatsApp so the cafe gets them.</p>' : '<p>This is a demo, so nothing was sent to the cafe. The order shows in the owner dashboard on this device.</p>'}
    <p class="acts">${CONFIG.whatsapp ? `<a class="btn" href="${esc(waLink(text))}" target="_blank" rel="noopener">Send on WhatsApp</a>` : ''}<button class="link" type="button" id="again">Order another</button></p>`);
}

form.addEventListener('change', (e) => {
  if (e.target.name === 'date') { pick.date = e.target.value; $('time-err').textContent = ''; }
  else if (e.target.name === 'time') { pick.time = e.target.value; $('time-err').textContent = ''; }
  else return;
  renderOrder(S23.get());
});
form.addEventListener('click', (e) => {
  if (!e.target.dataset.day) return;
  pick.date = e.target.dataset.day; renderOrder(S23.get()); $('d-' + pick.date).focus();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  renderOrder(S23.get()); // the clock or the cafe may have moved on since the page was drawn
  const f = form.elements, person = checkPerson(f.name, f.phone);
  $('order-err').textContent = '';
  if (!pick.time) {
    $('time-err').textContent ||= 'Pick an arrival time.';
    $('times').querySelector('input')?.focus();
    return;
  }
  if (!person) return;
  const o = { name: f.name.value.trim(), phone: S23.phone(f.phone.value), date: pick.date, time: pick.time, pax: +f.pax.value, qty: +f.qty.value, note: f.note.value.trim() };
  placed = S23.addOrder(o);
  if (!placed) { $('order-err').textContent = "This browser wouldn't save the order, so it hasn't gone through. Turn off private browsing and try again."; return; }
  guest.set({ name: o.name, phone: o.phone });
  renderDone(S23.get());
  $('done').focus({ preventScroll: true });
  $('done').scrollIntoView({ block: 'center' });
});
$('done').addEventListener('click', (e) => {
  if (e.target.id !== 'again') return;
  placed = null; pick.time = null; form.elements.note.value = '';
  renderDone(S23.get()); renderOrder(S23.get());
  form.scrollIntoView(); $('d-' + pick.date)?.focus({ preventScroll: true });
});

/* Shop facts */
document.querySelectorAll('[data-ig]').forEach((a) => { a.href = CONFIG.instagram; });
$('address').textContent = CONFIG.address;
$('mrt').textContent = CONFIG.mrt;
$('stars').textContent = CONFIG.rating.stars;
$('rating').textContent = `from ${CONFIG.rating.count} Google reviews, as of ${CONFIG.rating.asOf}.`;
$('visit-links').innerHTML = `<a class="btn" href="${esc(CONFIG.maps)}" target="_blank" rel="noopener">Open in Google Maps</a>`
  + (CONFIG.grab ? `<a class="btn" href="${esc(CONFIG.grab)}" target="_blank" rel="noopener">Order on GrabFood</a>` : '')
  + `<a class="link" href="${esc(CONFIG.instagram)}" target="_blank" rel="noopener">@space23sg on Instagram</a>`;

function renderHours(st) {
  const today = S23.sgt().date, wd = S23.weekday(today), special = st.special.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const groups = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const last = groups.at(-1);
    if (last && span(last.h) === span(st.hours[d])) last.days.push(d); else groups.push({ days: [d], h: st.hours[d] });
  }
  const todaySpecial = special.some((s) => s.date === today);
  const row = (name, sub, h, on) => `<tr${on ? ' class="today"' : ''}><th scope="row">${name}${on ? '<small>Today</small>' : ''}${sub ? `<small>${sub}</small>` : ''}</th><td>${span(h)}</td></tr>`;
  paint($('hours'), groups.map(({ days, h }) => {
    const a = DAYS[days[0]], b = DAYS[days.at(-1)];
    return row(days.length === 1 ? a : `${a} ${days.length === 2 ? 'and' : 'to'} ${b}`, '', h, !todaySpecial && days.includes(wd));
  }).join('') + special.map((s) => row(esc(s.label), pretty(s.date), s.hours, s.date === today)).join(''));

  $('ld')?.remove();
  const ld = Object.assign(document.createElement('script'), { id: 'ld', type: 'application/ld+json' });
  const spec = (h, extra) => ({ '@type': 'OpeningHoursSpecification', opens: h ? h[0] : '00:00', closes: h ? h[1] : '00:00', ...extra });
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'CafeOrCoffeeShop', name: 'Space 23', image: new URL('assets/food/blueberry-pancakes.webp', location.href).href,
    address: { '@type': 'PostalAddress', streetAddress: '393 Jalan Besar', postalCode: '209005', addressLocality: 'Singapore', addressCountry: 'SG' },
    hasMap: CONFIG.maps, sameAs: [CONFIG.instagram], servesCuisine: 'Brunch',
    openingHoursSpecification: groups.filter((g) => g.h).map((g) => spec(g.h, { dayOfWeek: g.days.map((d) => DAYS[d]) })),
    specialOpeningHoursSpecification: special.map((s) => spec(s.hours, { validFrom: s.date, validThrough: s.date })),
  });
  document.head.append(ld);
}
function renderEvents(st) {
  const list = [...st.events].sort((a, b) => !!a.past - !!b.past);
  $('events-lead').textContent = list.some((e) => !e.past) ? '' : 'Nothing new announced yet. These dropped in lately.';
  paint($('events-list'), list.map((e) => `<li${e.past ? ' class="past"' : ''}><h3>${esc(e.title)}</h3><p class="when">${esc(e.when)}${e.past ? ' (past)' : ''}</p><p>${esc(e.desc)}</p></li>`).join(''));
}

function render(st) {
  $('notice').hidden = !st.notice;
  if ($('notice').textContent !== st.notice) $('notice').textContent = st.notice;
  const s = S23.status(new Date(), st);
  document.querySelectorAll('[data-status]').forEach((el) => { if (el.textContent !== s.text) el.textContent = s.text; });
  document.body.classList.toggle('open-now', s.open);
  markSold(st); renderOrder(st); renderDone(st); renderEvents(st); renderHours(st);
}
$('sats').innerHTML = ['lemon-drizzle', 'iced-matcha', 'croissant', 'salmon-soba', 'brownie'].map((n, i) => `<i style="--i:${i}"><img src="assets/sm/${n}.webp" alt=""></i>`).join('');
worlds.forEach((w, i) => choose(i, 0));
S23.subscribe(render);
setInterval(() => render(S23.get()), 60e3);

/* Page menu */
$('jump').addEventListener('click', (e) => { if (e.target.closest('a')) $('jump').hidePopover(); });
$('jump').addEventListener('toggle', (e) => { $('burger').classList.toggle('x', e.newState === 'open'); $('burger').setAttribute('aria-label', e.newState === 'open' ? 'Close the page menu' : 'Open the page menu'); });

/* Scroll: the hero flies into the pancake, the menu goes sideways, the hatch opens */
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => n * n * (3 - 2 * n);
const through = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };
const hero = $('top'), drift = $('drift'), door = $('space'), eventsList = $('events-list');
let queued = false;
function frame() {
  queued = false;
  hero.style.setProperty('--p', through(hero).toFixed(4));
  drift.style.setProperty('--p', through(drift).toFixed(4));
  door.style.setProperty('--p', ease(clamp(through(door) * 1.25)).toFixed(4));
  const at = through(flight) * last, i = Math.min(last - 1, Math.floor(at));
  const x = i + ease(clamp((at - i - 0.25) / 0.5)); // rest on each world, then fly to the next
  track.style.transform = `translate3d(${-x * 100}%,0,0)`;
  markWorld(Math.round(x));
  const r = eventsList.getBoundingClientRect();
  eventsList.style.setProperty('--slide', clamp((innerHeight - r.top) / (innerHeight * 0.5)).toFixed(4));
  document.body.classList.toggle('past-hero', scrollY > innerHeight * 0.5);
}
if (calm) { document.documentElement.classList.add('calm'); track.addEventListener('scroll', () => markWorld(Math.round(track.scrollLeft / track.clientWidth)), { passive: true }); markWorld(0); }
else { const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); frame(); }
const start = worlds.findIndex((w) => location.hash === '#w-' + w.id);
if (start >= 0) goWorld(start, false);
