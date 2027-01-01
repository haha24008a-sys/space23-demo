// Dishes, bag, ordering and shop facts, shared by index.html and quiet.html. Each page brings its own toMenu().
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const day3 = (date) => DAYS[S23.weekday(date)].slice(0, 3);
const dayMonth = (date) => new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
const pretty = (date) => `${day3(date)} ${dayMonth(date)}`;
const span = (h) => (h ? `${S23.label(h[0])} to ${S23.label(h[1])}` : 'Closed');
const dish = (id) => MENU.find((m) => m.id === id);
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

function markSold(st) {
  document.querySelectorAll('[data-item]').forEach((el) => {
    const out = st.soldOut.includes(el.dataset.item);
    el.classList.toggle('is-sold', out);
    const tag = el.querySelector('.sold'); if (tag) tag.hidden = !out;
  });
}
/* The bag: lines of { id, opt, qty }, kept between visits */
const MOST = 12;
let bag = [];
try { bag = (JSON.parse(localStorage.getItem('s23-bag')) || []).filter((l) => dish(l.id) && l.qty > 0); } catch { /* blocked or corrupt storage: start empty */ }
const bagCount = () => bag.reduce((n, l) => n + l.qty, 0);
function saveBag() {
  bag = bag.filter((l) => l.qty > 0);
  try { localStorage.setItem('s23-bag', JSON.stringify(bag)); } catch { /* storage blocked: the bag lasts until the page closes */ }
  renderBag(S23.get()); renderOrder(S23.get());
}
function addToBag(id, opt = '', qty = 1) {
  const line = bag.find((l) => l.id === id && l.opt === opt);
  if (line) line.qty = Math.min(MOST, line.qty + qty); else bag.push({ id, opt, qty });
  $('bag-err').textContent = '';
  saveBag();
  $('said').textContent = `${S23.lineName({ id, opt })} added. ${bagCount()} in your order.`;
  $('bag-btn').classList.remove('bump'); void $('bag-btn').offsetWidth; $('bag-btn').classList.add('bump');
}
// "$42", "from $42", and a note when something has no public price
function total(lines) {
  let sum = 0, from = false, ask = false;
  lines.forEach((l) => { const p = S23.linePrice(l); if (p == null) ask = true; else sum += p * l.qty; if (dish(l.id).from) from = true; });
  return { text: sum ? (from ? 'from ' : '') + S23.money(sum) : '', ask, exact: sum > 0 && !from && !ask };
}
function renderBag(st) {
  const n = bagCount(), sum = total(bag);
  $('bag-count').hidden = !n; $('bag-count').textContent = n;
  $('bag-btn').setAttribute('aria-label', n ? `Your order, ${n} ${n === 1 ? 'item' : 'items'}` : 'Your order, empty');
  document.querySelectorAll('[data-add]').forEach((b) => {
    const q = bag.filter((l) => l.id === b.dataset.add).reduce((x, l) => x + l.qty, 0), tag = b.querySelector('b'), m = dish(b.dataset.add);
    tag.hidden = !q; tag.textContent = q;
    b.setAttribute('aria-label', `Add ${m.name}${q ? `, ${q} in your order` : ''}`);
  });
  paint(document.querySelector('[data-lines]'), !n
    ? `<p class="lead">Nothing here yet. Tap the plus next to anything on the menu.</p>`
    : `<ul class="lines">${bag.map((l, i) => {
      const p = S23.linePrice(l), m = dish(l.id), name = esc(S23.lineName(l));
      return `<li>${m.img ? `<img src="assets/sm/${m.img}.webp" alt="" width="56" height="56">` : '<i></i>'}<p><b>${name}</b><span>${p == null ? 'Price in store' : (m.from ? 'from ' : '') + S23.money(p * l.qty)}${st.soldOut.includes(l.id) ? ', sold out today' : ''}</span></p>
      <span class="step"><button type="button" id="s-${i}-less" data-line="${i}" data-by="-1" aria-label="${l.qty === 1 ? 'Remove' : 'One less'} ${name}">&minus;</button><output>${l.qty}</output><button type="button" id="s-${i}-more" data-line="${i}" data-by="1" aria-label="One more ${name}"${l.qty >= MOST ? ' disabled' : ''}>+</button></span></li>`;
    }).join('')}</ul>${sum.text ? `<p class="total"><span>Total</span><b>${sum.text}</b></p>` : ''}${sum.ask ? '<p class="hint">Some prices are only shown in store, so you pay for this order at the cafe.</p>' : ''}<p><button type="button" class="link" data-shut="menu">Add something else</button></p>`);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-line]');
  if (!b) return;
  const l = bag[+b.dataset.line]; l.qty = Math.min(MOST, l.qty + +b.dataset.by);
  $('said').textContent = l.qty ? `${S23.lineName(l)}, ${l.qty}` : `${S23.lineName(l)} removed`;
  saveBag();
});

/* Everything about one dish */
const card = $('dish');
let shown = null;
function openDish(m) {
  shown = { m, qty: 1, opt: m.opts ? m.opts[0][0] : '', pic: 0 };
  card.className = `dish-card w-${m.cat}`;
  const pics = m.img ? [m.img, ...(m.more || [])] : [];
  card.innerHTML = `<button type="button" class="card-x" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    <div class="card-pics">${pics.length ? `<img id="card-pic" src="assets/food/${pics[0]}.webp" alt="${esc(m.name)}">` : `<img id="card-pic" src="assets/place/interior.webp" alt="Inside Space 23" style="object-position: 22% 50%">`}
      ${pics.length > 1 ? `<div class="card-thumbs">${pics.map((p, i) => `<button type="button" data-pic="${p}" aria-label="Photo ${i + 1} of ${pics.length}" aria-pressed="${!i}"><img src="assets/sm/${p}.webp" alt=""></button>`).join('')}</div>` : ''}</div>
    <div class="card-text">
      <h2 id="dish-name">${esc(m.name)}</h2>
      <p class="card-price"><b id="card-price"></b>${S23.get().soldOut.includes(m.id) ? ' <em class="sold">Sold out today</em>' : ''}</p>
      <p class="card-desc">${esc(m.desc)}</p>
      ${m.parts ? `<h3>What's in it</h3><ul class="parts">${m.parts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      <p class="card-small">This isn't a full allergen list. If you have an allergy, ask our staff before you order.</p>
      ${m.pancake ? `<p><b>Cooked to order, about ${S23.get().pancakeWait} minutes.</b> Order ahead and they start before you arrive.</p>` : ''}
      ${m.opts ? `<fieldset class="card-opts"><legend>Which one?</legend>${m.opts.map(([o, p], i) => `<label class="pick"><input type="radio" name="opt" value="${esc(o)}"${i ? '' : ' checked'}><span>${esc(o)}, ${S23.money(p)}</span></label>`).join('')}</fieldset>` : ''}
      <p class="card-small">${m.asOf ? `Price last seen publicly: ${esc(m.asOf)}. To be confirmed by Space 23.` : 'No public price yet. Ask in store.'}</p>
      <div class="card-buy"><span class="step"><button type="button" data-qty="-1" aria-label="One less">&minus;</button><output id="card-qty">1</output><button type="button" data-qty="1" aria-label="One more">+</button></span>
      <button type="button" class="btn" data-buy></button></div>
    </div>`;
  priceCard();
  card.showModal(); card.scrollTop = 0;
}
function priceCard() {
  const { m, qty, opt } = shown, p = S23.linePrice({ id: m.id, opt });
  $('card-price').textContent = m.opts ? S23.money(p) : S23.price(m);
  $('card-qty').textContent = qty;
  card.querySelector('[data-buy]').textContent = p == null ? 'Add to order' : `Add to order, ${S23.money(p * qty)}`;
}
card.addEventListener('click', (e) => {
  if (e.target === card) return card.close(); // the backdrop
  const b = e.target.closest('button');
  if (!b) return;
  if ('close' in b.dataset) card.close();
  else if (b.dataset.qty) { shown.qty = Math.max(1, Math.min(MOST, shown.qty + +b.dataset.qty)); priceCard(); }
  else if (b.dataset.pic) { $('card-pic').src = `assets/food/${b.dataset.pic}.webp`; card.querySelectorAll('[data-pic]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
  else if ('buy' in b.dataset) { addToBag(shown.m.id, shown.opt, shown.qty); card.close(); }
});
card.addEventListener('change', (e) => { if (e.target.name === 'opt') { shown.opt = e.target.value; priceCard(); } });

/* Ordering ahead */
const form = $('order');
const pick = { date: null, time: null };
let placed = null;
form.elements.name.value = guest.get().name || '';
form.elements.phone.value = guest.get().phone || '';

const soldLine = (date, st) => (date === S23.sgt().date ? bag.find((l) => st.soldOut.includes(l.id)) : null); // sold out is a today thing
// Half hours keep the choice short. Late in the day the quarter hours may be all that is left.
function slotsOn(date, st) {
  if (soldLine(date, st)) return [];
  const all = S23.slots(date, new Date(), st, S23.waitFor(bag, st)), half = all.filter((t) => /[03]0$/.test(t));
  return half.length ? half : all;
}

function renderOrder(st) {
  const today = S23.sgt().date;
  const week = Array.from({ length: 7 }, (_, i) => S23.addDays(today, i));
  const next = week.find((d) => slotsOn(d, st).length);
  if (!week.includes(pick.date) || !S23.hoursOn(pick.date, st)) pick.date = next || null;
  const times = pick.date ? slotsOn(pick.date, st) : [];
  const lost = pick.time && !times.includes(pick.time);
  if (lost) pick.time = null;

  paint($('days'), week.map((d, i) => {
    const h = S23.hoursOn(d, st), under = !h ? 'Closed' : i === 0 ? 'Today' : dayMonth(d).split(' ')[1];
    return `<label class="pick"><input type="radio" name="date" id="d-${d}" value="${d}"${h ? '' : ' disabled'}><small>${day3(d)}</small><b>${+d.slice(8)}</b><small>${under}</small></label>`;
  }).join(''));
  week.forEach((d) => { $('d-' + d).checked = d === pick.date; });

  const offer = next ? ` <button type="button" data-day="${next}">Order for ${pretty(next)}</button>` : ' Please check back soon.';
  const gone = soldLine(today, st);
  const todayGone = gone ? `${esc(dish(gone.id).name)}: sold out today.` : S23.hoursOn(today, st) ? 'No times left today.' : '';
  let msg = '';
  if (!pick.date) msg = 'No times in the next 7 days. Please check back soon.';
  else if (!times.length) msg = (pick.date === today ? todayGone : `No times on ${pretty(pick.date)}.`) + offer;
  else if (pick.date !== today && todayGone && !slotsOn(today, st).length) msg = `${todayGone} You're ordering for ${pretty(pick.date)}.`;
  paint($('day-msg'), msg);

  $('time-set').hidden = !times.length;
  paint($('times'), times.map((t) => `<label class="pick"><input type="radio" name="time" id="t-${t}" value="${t}">${S23.label(t)}</label>`).join(''));
  times.forEach((t) => { $('t-' + t).checked = t === pick.time; });
  if (lost) $('time-err').textContent = 'That time is no longer available. Pick another one.';

  $('live').hidden = !pick.time;
  const start = pick.time && S23.label(S23.startAt(pick.time, S23.waitFor(bag, st)));
  const say = !pick.time ? '' : bag.some((l) => dish(l.id).pancake)
    ? `Pancakes take about ${st.pancakeWait} minutes, so we'll start at ${start}. They're ready when you sit down at ${S23.label(pick.time)}.`
    : `We'll start at ${start}, so it's ready at ${S23.label(pick.time)}.`;
  if ($('live').textContent !== say) $('live').textContent = say;
  if (pick.time) $('recap').textContent = `${bagCount()} ${bagCount() === 1 ? 'item' : 'items'}, ${pretty(pick.date)} at ${S23.label(pick.time)}`;
  drawPay();
  drawFoot(times);
}

/* Four steps: food, time, you, pay */
const checkout = $('checkout');
let step = 1, stepAt = 0;
let payWay = '', payRef = S23.newRef(), payTimer = 0;
const CARD = 'Visa ending 4242'; // the sample card drawn in index.html
function drawPay() {
  const { text, ask, exact } = total(bag);
  if (bag.length && !exact) payWay = 'cafe'; // nobody can pay an exact amount for a "from" or unknown price
  $('pay-why').hidden = exact;
  $('pay-sum').textContent = `${bagCount()} ${bagCount() === 1 ? 'item' : 'items'}, ${text || 'price in store'}${text && ask ? ', plus items priced in store' : ''}`;
  document.querySelector('[data-sum]').textContent = text;
  $('pay-ref').textContent = payRef;
  form.elements.pay.forEach((r) => {
    r.checked = r.value === payWay; r.disabled = !exact && r.value !== 'cafe';
    const way = r.closest('.way'); way.classList.toggle('on', r.checked); way.classList.toggle('off', r.disabled);
    way.querySelector('.way-in').hidden = !r.checked;
  });
}
// A made-up pattern with round corner marks and no real data in it, so no bank app can read it.
$('qr').innerHTML = `<path d="${Array.from({ length: 625 }, (_, n) => [n % 25, Math.floor(n / 25)])
  .filter(([x, y]) => !((x < 8 || x > 16) && y < 8) && !(x < 8 && y > 16) && Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 < .48)
  .map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')}"/>${[[3.5, 3.5], [21.5, 3.5], [3.5, 21.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="none" stroke="currentColor"/><circle cx="${x}" cy="${y}" r="1.2"/>`).join('')}<g transform="rotate(-14 12.5 12.5)"><rect x="-.5" y="8.5" width="26" height="8" rx="4" fill="#b23a22"/><text x="12.5" y="14.8" text-anchor="middle" font-size="6.4" font-weight="900" letter-spacing=".6" fill="#fff">DEMO</text></g>`;
function drawFoot(times) {
  const { text } = total(bag);
  $('back').hidden = step === 1;
  $('next').textContent = !bag.length ? 'See the menu' : step < 4 ? ['Choose a time', 'Next', 'Next'][step - 1] : { paynow: 'Pretend I paid', card: `Pay ${text}`, cafe: 'Place order' }[payWay] || 'Pick one above';
  $('next').disabled = (step === 2 && !times.length) || (step === 4 && !payWay);
  $('stages').querySelectorAll('button').forEach((b, i) => {
    i + 1 === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
    b.classList.toggle('did', i + 1 < step);
    b.disabled = i + 1 > step; // forward only through the button, back any time
  });
}
function goStep(n, focus = true) {
  step = n; stepAt = performance.now();
  [1, 2, 3, 4].forEach((k) => { $('stage-' + k).hidden = k !== n; });
  renderOrder(S23.get());
  $('stage-' + n).scrollTop = checkout.scrollTop = 0;
  if (focus) $('stage-' + n).querySelector('h2').focus({ preventScroll: true });
}
function openCheckout() {
  if (placed) { placed = null; renderDone(S23.get()); }
  $('bag-err').textContent = '';
  if (!checkout.open) checkout.showModal();
  goStep(1);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-order], [data-step], [data-shut]');
  if (e.target === checkout) return checkout.close(); // the backdrop
  if (!b) return;
  if ('order' in b.dataset) { e.preventDefault(); openCheckout(); }
  else if (b.dataset.step) goStep(+b.dataset.step);
  else { checkout.close(); if (b.dataset.shut === 'menu') toMenu(); }
});
$('back').addEventListener('click', () => goStep(step - 1));

const STATES = { new: 'Order placed', cooking: 'Cooking now', ready: 'Ready for you', served: 'Served', cancelled: 'Cancelled by the cafe' };
const paidLine = (o) => ({ paynow: 'Paid with PayNow (demo)', card: `Paid with ${CARD} (demo)` })[o.pay] || 'Pay at the cafe';
function renderDone(st) {
  form.hidden = !!placed; $('done').hidden = !placed;
  if (!placed) return;
  const o = st.orders.find((x) => x.ref === placed.ref) || placed;
  const lines = S23.lines(o).map((l) => `${l.qty} x ${S23.lineName(l)}`), sum = total(S23.lines(o));
  const text = `Hi Space 23, I'd like to order ahead.\nRef: ${o.ref}\n${lines.join('\n')}\nArriving: ${pretty(o.date)}, ${S23.label(o.time)}\nPeople: ${o.pax}\nName: ${o.name}\nMobile: ${o.phone}${o.note ? `\nNote: ${o.note}` : ''}\nPayment: ${paidLine(o)}`;
  paint($('done'), `<p class="state" role="status">${esc(STATES[o.status] || STATES.new)}</p>
    <h3>See you ${esc(pretty(o.date))} at ${S23.label(o.time)}, ${esc(o.name)}</h3>
    <ul class="placed">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${sum.text ? `<p>Total ${sum.text}${sum.ask ? ", plus items priced in store" : ""}</p>` : ""}
    <p class="paid">${paidLine(o)}</p>
    <p class="lead">We start cooking at ${S23.label(o.start)}, so it's ready when you arrive.</p>
    <p>Your order number is <b class="ref">${esc(o.ref)}</b>. This doesn't reserve a table.</p>
    <p><b>This is a demo. No money moves.</b> ${CONFIG.whatsapp ? 'Send the details on WhatsApp so the cafe gets them.' : 'Nothing was sent to the cafe. The order shows in the owner dashboard on this device.'}</p>
    <p class="acts">${CONFIG.whatsapp ? `<a class="btn" href="${esc(waLink(text))}" target="_blank" rel="noopener">Send on WhatsApp</a>` : ''}<button class="btn" type="button" id="again">Done</button></p>`);
}

form.addEventListener('change', (e) => {
  if (e.target.name === 'date') { pick.date = e.target.value; $('time-err').textContent = ''; }
  else if (e.target.name === 'time') { pick.time = e.target.value; $('time-err').textContent = ''; }
  else if (e.target.name === 'pay') { payWay = e.target.value; $('order-err').textContent = ''; }
  else return;
  renderOrder(S23.get());
  if (e.target.name === 'pay') { // show the whole step if it fits, else bring the open choice to the top, so the heading is never half cut
    const way = e.target.closest('.way'), box = $('stage-4'), scroller = root.classList.contains('flat') ? checkout : box;
    const low = way.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top + scroller.scrollTop;
    low <= scroller.clientHeight ? scroller.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) : way.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }
});
form.addEventListener('click', (e) => {
  if (!e.target.dataset.day) return;
  pick.date = e.target.dataset.day; renderOrder(S23.get()); $('d-' + pick.date).focus();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (payTimer || placed || (step === 4 && performance.now() - stepAt < 500)) return; // a double tap never pays or orders twice
  if (!bag.length) { checkout.close(); toMenu(); return; }
  renderOrder(S23.get()); // the clock or the cafe may have moved on since the page was drawn
  if (step === 1) return goStep(2);
  if (!pick.time) {
    if (step > 2) goStep(2);
    $('time-err').textContent ||= 'Pick a time.';
    $('times').querySelector('input')?.focus();
    return;
  }
  $('time-err').textContent = '';
  if (step === 2) return goStep(3);
  const f = form.elements, person = checkPerson(f.name, f.phone);
  if (!person) { if (step === 4) { goStep(3, false); checkPerson(f.name, f.phone); } return; }
  if (step === 3) return goStep(4);
  if (!payWay) return;
  $('order-err').textContent = '';
  const o = { ref: payRef, pay: payWay, name: f.name.value.trim(), phone: S23.phone(f.phone.value), date: pick.date, time: pick.time, pax: +f.pax.value, items: bag.map((l) => ({ ...l })), note: f.note.value.trim() };
  // shortcut: a timer stands in for the bank, replace with a payment provider and a server that hears "paid" from it before taking real money.
  showPaying({ paynow: 'Checking with the bank', card: `Paying ${total(bag).text}`, cafe: 'Placing your order' }[o.pay]);
  payTimer = setTimeout(() => placeOrder(o), o.pay === 'cafe' ? 700 : 1500);
});
function showPaying(text) {
  form.classList.add('is-paying'); $('paying').hidden = false; $('paying').classList.remove('ok');
  $('paying-text').textContent = text; $('paying').focus({ preventScroll: true });
}
function stopPaying() {
  clearTimeout(payTimer); payTimer = 0;
  form.classList.remove('is-paying'); $('paying').hidden = true;
}
checkout.addEventListener('close', stopPaying); // closed too early: nothing is ordered and the bag stays
function placeOrder(o) {
  placed = S23.addOrder(o);
  if (!placed) { stopPaying(); $('order-err').textContent = "This browser wouldn't save the order, so it hasn't gone through. Turn off private browsing and try again."; $('order-err').scrollIntoView({ block: 'nearest' }); return; }
  guest.set({ name: o.name, phone: o.phone });
  bag = []; payWay = ''; payRef = S23.newRef(); saveBag();
  $('paying').classList.add('ok');
  $('paying-text').textContent = o.pay === 'cafe' ? 'Order placed' : 'Paid';
  payTimer = setTimeout(() => {
    stopPaying(); renderDone(S23.get());
    $('done').scrollTop = checkout.scrollTop = 0; $('done').focus({ preventScroll: true });
  }, 1000);
}
$('done').addEventListener('click', (e) => {
  if (e.target.id !== 'again') return;
  pick.time = null; form.elements.note.value = '';
  checkout.close();
});

/* Shop facts */
document.querySelectorAll('[data-ig]').forEach((a) => { a.href = CONFIG.instagram; });
$('address').textContent = CONFIG.address;
$('mrt').textContent = CONFIG.mrt;
$('stars').prepend(CONFIG.rating.stars);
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
  markSold(st); renderBag(st); renderOrder(st); renderDone(st); renderEvents(st); renderHours(st);
}
