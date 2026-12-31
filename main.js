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

/* Menu: built once, sold-out marks change live */
const dishText = (m) => `<div class="dish-text"><h3>${esc(m.name)}</h3><p class="price">${esc(S23.price(m))} <span class="sold" hidden>Sold out today</span></p><p class="desc">${esc(m.desc)}</p>${m.pancake ? '<a class="link" href="#pancakes">Order ahead</a>' : ''}</div>`;
const SCENES = ['latte-table', 'black-coffee', 'blueberry-pancakes']; // not shot whole on the concrete, so they need a rounder fade
$('table').innerHTML = CATS.map((c) => {
  const all = MENU.filter((m) => m.cat === c.id), plain = all.filter((m) => !m.img);
  return all.filter((m) => m.img).map((m) => `<li class="dish${SCENES.includes(m.img) ? ' scene' : ''}" data-cat="${c.id}" data-item="${m.id}"><img src="assets/food/${m.img}.webp" srcset="assets/sm/${m.img}.webp 480w, assets/food/${m.img}.webp 900w" sizes="(min-width: 572px) 400px, 70vw" width="900" height="900" loading="lazy" alt="${esc(m.name)}">${dishText(m)}</li>`).join('')
    + (plain.length ? `<li class="also dish" data-cat="${c.id}"><ul>${plain.map((m) => `<li data-item="${m.id}">${dishText(m)}</li>`).join('')}</ul></li>` : '');
}).join('');
$('cats').innerHTML = CATS.map((c) => `<button type="button" data-cat="${c.id}">${c.name}</button>`).join('');
const table = $('table');
const firstOf = (cat) => table.querySelector(`:scope > [data-cat="${cat}"]`);
const inset = () => parseFloat(getComputedStyle(table).paddingLeft);
function markCat(cat) { $('cats').querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.cat === cat)); }
let aimed = null; // category just pressed: the last ones can't reach the left edge, so scrolling alone would mark the wrong one
$('cats').addEventListener('click', (e) => {
  const cat = e.target.dataset.cat;
  if (!cat) return;
  aimed = cat; markCat(cat);
  table.scrollTo({ left: firstOf(cat).offsetLeft - inset() });
});
document.querySelector('.arrows').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { aimed = null; table.scrollBy({ left: b.dataset.slide * table.clientWidth * 0.75 }); }
});
['pointerdown', 'wheel', 'keydown'].forEach((t) => table.addEventListener(t, () => { aimed = null; }, { passive: true }));
table.addEventListener('scroll', () => {
  if (aimed) return;
  const x = table.scrollLeft + inset() + 40;
  const end = table.scrollLeft + table.clientWidth >= table.scrollWidth - 4;
  markCat(end ? CATS.at(-1).id : CATS.findLast((c) => firstOf(c.id).offsetLeft <= x)?.id || CATS[0].id);
}, { passive: true });
markCat(CATS[0].id);

/* Pancakes ahead */
const form = $('order');
const pick = { date: null, time: null };
let placed = null;
form.elements.name.value = guest.get().name || '';
form.elements.phone.value = guest.get().phone || '';

const soldOn = (date, st) => date === S23.sgt().date && st.soldOut.includes(PANCAKE.id); // sold out is a today thing
const slotsOn = (date, st) => (soldOn(date, st) ? [] : S23.slots(date, new Date(), st));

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

/* Jobs */
const sent = {};
function renderJobs(st) {
  const jobs = st.jobs.filter((j) => j.open);
  $('jobs-intro').textContent = jobs.length ? 'We have openings. Leave your name and number and tell us a little about yourself.' : 'No openings right now. Follow us on Instagram for the next one.';
  paint($('jobs-list'), jobs.map((j) => {
    const id = esc(j.id), a = sent[j.id];
    const body = a
      ? `<div class="sent" id="sent-${id}" tabindex="-1"><p><b>Thanks, ${esc(a.name)}. Your application number is ${esc(a.ref)}.</b></p>${CONFIG.whatsapp
        ? `<p><a class="btn" target="_blank" rel="noopener" href="${esc(waLink(`Hi Space 23, I'd like to apply for ${j.title}.\nRef: ${a.ref}\nName: ${a.name}\nMobile: ${a.phone}${a.note ? `\nAbout me: ${a.note}` : ''}`))}">Send on WhatsApp</a></p>`
        : '<p>This is a demo, so nothing was sent to the cafe. It shows in the owner dashboard on this device.</p>'}</div>`
      : `<form data-job="${id}" novalidate>
        <div class="field"><label for="jn-${id}">Name</label><input id="jn-${id}" name="name" autocomplete="name" maxlength="60" aria-describedby="jn-${id}-err"><p class="err" id="jn-${id}-err"></p></div>
        <div class="field"><label for="jp-${id}">Singapore mobile</label><input id="jp-${id}" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="9123 4567" aria-describedby="jp-${id}-err"><p class="err" id="jp-${id}-err"></p></div>
        <div class="field"><label for="jt-${id}">About you (optional)</label><textarea id="jt-${id}" name="note" rows="3" maxlength="500"></textarea></div>
        <button class="btn" type="submit">Send application</button><p class="err" role="alert"></p></form>`;
    return `<details id="job-${id}"><summary><span><b>${esc(j.title)}</b><small>${esc(j.team)}</small></span><span>Apply</span></summary>${body}</details>`;
  }).join(''));
}
$('jobs-list').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements, job = e.target.dataset.job;
  if (!checkPerson(f.name, f.phone)) return;
  const a = S23.addApplicant({ name: f.name.value.trim(), phone: S23.phone(f.phone.value), job, note: f.note.value.trim() });
  if (!a) { e.target.lastElementChild.textContent = "This browser wouldn't save the application. Turn off private browsing and try again."; return; }
  sent[job] = a;
  renderJobs(S23.get());
  $('sent-' + job).focus();
});

/* Shop facts */
document.querySelectorAll('[data-ig]').forEach((a) => { a.href = CONFIG.instagram; });
$('address').textContent = CONFIG.address;
$('mrt').textContent = CONFIG.mrt;
$('rating').textContent = `${CONFIG.rating.stars} stars from ${CONFIG.rating.count} Google reviews, as of ${CONFIG.rating.asOf}.`;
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
  paint($('events-list'), (list.some((e) => !e.past) ? '' : '<li><h3>Nothing announced yet</h3><p>New dates go up here and on Instagram.</p></li>')
    + list.map((e) => `<li${e.past ? ' class="past"' : ''}><h3>${esc(e.title)}</h3><p class="when">${esc(e.when)}${e.past ? ' (past)' : ''}</p><p>${esc(e.desc)}</p></li>`).join(''));
}

function render(st) {
  $('notice').hidden = !st.notice;
  if ($('notice').textContent !== st.notice) $('notice').textContent = st.notice;
  const s = S23.status(new Date(), st);
  $('status').textContent = s.text; $('status').classList.toggle('open', s.open);
  document.querySelectorAll('[data-item]').forEach((li) => {
    const out = st.soldOut.includes(li.dataset.item);
    li.classList.toggle('is-sold', out); li.querySelector('.sold').hidden = !out;
  });
  renderOrder(st); renderDone(st); renderEvents(st); renderJobs(st); renderHours(st);
}
S23.subscribe(render);
setInterval(() => render(S23.get()), 60e3);

/* Jump nav */
const links = [...document.querySelectorAll('#jump a')];
$('jump').addEventListener('click', (e) => { if (e.target.closest('a') && $('jump').matches(':popover-open')) $('jump').hidePopover(); });
const spy = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) links.forEach((a) => (a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
}), { rootMargin: '-45% 0px -50%' });
document.querySelectorAll('main > section').forEach((s) => spy.observe(s));
