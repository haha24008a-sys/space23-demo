/* Menu: one world per category. Scrolling down flies you sideways through them. */
const flight = $('menu'), pin = $('pin'), track = $('track');
const worlds = CATS.map((c) => ({ ...c, items: MENU.filter((m) => m.cat === c.id), sel: 0, turn: 0 }));
const pic = (m, sm) => (m.img ? `<img src="assets/${sm ? 'sm' : 'food'}/${m.img}.webp" width="900" height="900" loading="lazy" alt="${sm ? '' : esc(m.name)}" draggable="false">` : `<span class="nopic">${esc(sm ? m.name[0] : m.name)}</span>`);
track.innerHTML = worlds.map((w, wi) => `<article class="world w-${w.id}" id="w-${w.id}" data-w="${wi}" aria-labelledby="wh-${w.id}">
  <h2 id="wh-${w.id}">${esc(w.name)}</h2><p class="mood">${esc(w.mood)}</p>
  <div class="plate"><div class="orbit" style="--n:${w.items.length}">
    <button type="button" class="planet" data-open aria-hidden="true" tabindex="-1"></button>
    ${w.items.map((m, i) => `<button type="button" class="sat" style="--i:${i}" data-pick="${i}" data-item="${m.id}" tabindex="-1" aria-hidden="true">${pic(m, true)}</button>`).join('')}
  </div></div>
  <ul class="dishes">${w.items.map((m, i) => `<li data-item="${m.id}"><button type="button" class="dish" data-pick="${i}" aria-haspopup="dialog">
    <span class="dn">${esc(m.name)} <em class="sold" hidden>Sold out today</em></span><span class="dp">${esc(S23.price(m))}</span></button>
    <button type="button" class="plus" data-add="${m.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><b hidden></b></button></li>`).join('')}</ul>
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
  el.querySelectorAll('.dish').forEach((b, k) => b.parentElement.classList.toggle('on', k === i));
  el.querySelectorAll('.sat').forEach((b, k) => b.classList.toggle('on', k === i));
  markSold(S23.get());
}
track.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick], [data-open], [data-add]');
  if (!b) return;
  const wi = +b.closest('.world').dataset.w, w = worlds[wi];
  if (b.dataset.add) { const m = dish(b.dataset.add); m.opts ? openDish(m) : addToBag(m.id); return; }
  if (b.dataset.pick && +b.dataset.pick !== w.sel) choose(wi, +b.dataset.pick);
  openDish(w.items[w.sel]);
});
// With a mouse, pointing at a dish puts it on the big plate.
track.addEventListener('pointerover', (e) => {
  const b = e.pointerType === 'mouse' && e.target.closest('.dish');
  if (b) { const wi = +b.closest('.world').dataset.w; if (worlds[wi].sel !== +b.dataset.pick) choose(wi, +b.dataset.pick); }
});

const last = worlds.length - 1;
let world = -1;
const flightTop = () => flight.getBoundingClientRect().top + scrollY;
const legLength = () => (flight.offsetHeight - pin.offsetHeight) / last;
function goWorld(i, smooth = true) {
  if (calm) { track.scrollTo({ left: track.children[i].offsetLeft }); flight.scrollIntoView(); return; }
  const far = Math.abs(i - world) > 1 || scrollY < flightTop() - 10 || scrollY > flightTop() + flight.offsetHeight - pin.offsetHeight + 10;
  scrollTo({ top: flightTop() + i * legLength(), behavior: smooth && !far ? 'smooth' : 'instant' });
}
const inMenu = () => { const r = flight.getBoundingClientRect(); return r.top <= 10 && r.bottom >= innerHeight - 10; };
const toMenu = () => { if (!inMenu()) goWorld(0, false); }; // shop.js calls this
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

$('sats').innerHTML = ['lemon-drizzle', 'iced-matcha', 'croissant', 'salmon-soba', 'brownie'].map((n, i) => `<i style="--i:${i}"><img src="assets/sm/${n}.webp" alt=""></i>`).join('');
worlds.forEach((w, i) => choose(i, 0));
S23.subscribe(render);
setInterval(() => render(S23.get()), 60e3);

/* Page menu */
const burger = $('burger'), jump = $('jump');
const drawBurger = (on) => { burger.classList.toggle('x', on); burger.setAttribute('aria-label', on ? 'Close the page menu' : 'Open the page menu'); };
if ('popover' in HTMLElement.prototype) {
  jump.addEventListener('click', (e) => { if (e.target.closest('a')) jump.hidePopover(); });
  jump.addEventListener('toggle', (e) => drawBurger(e.newState === 'open'));
} else { // older phones
  const set = (on) => { jump.classList.toggle('on', on); drawBurger(on); };
  document.addEventListener('click', (e) => set(!!e.target.closest('#burger') && !jump.classList.contains('on') || (jump.contains(e.target) && !e.target.closest('a'))));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
}

/* Screen shape, measured with the browser's own bars showing so it holds still while they slide */
const ruler = document.body.appendChild(Object.assign(document.createElement('i'), { className: 'ruler' }));
let wide = innerWidth;
function shape() {
  if (!CSS.supports('height', '1svh') && (wide !== innerWidth || !root.style.getPropertyValue('--sv'))) root.style.setProperty('--sv', innerHeight / 100 + 'px');
  const h = ruler.offsetHeight, flat = h < 500 && innerWidth > Math.max(h, 520);
  root.classList.toggle('flat', flat); root.classList.toggle('short', !flat && h < 600); root.classList.toggle('tiny', !flat && h < 420);
  const turned = wide !== innerWidth && !calm && menuOn;
  wide = innerWidth;
  if (turned) goWorld(world, false); // turning the phone keeps you on the same part of the menu
}
let menuOn = false;
shape(); addEventListener('resize', shape);

/* Scroll: the hero flies into the pancake, the menu goes sideways, the hatch opens */
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => n * n * (3 - 2 * n);
const through = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - el.firstElementChild.offsetHeight)); };
const hero = $('top'), drift = $('drift'), door = $('space'), eventsList = $('events-list');
// The page has one background colour. It melts into the next section's as that section comes up.
const melts = [[flight, '#b23a22'], [drift, '#efe0c8'], [door, '#bcd0da'], [$('events'), '#c9b6dc'], [$('visit'), '#251f45']];
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
let pageColour = '';
const moon = hero.querySelector('.sun'); // it fills the screen by the time the menu comes up, so it melts too
function melt(at) {
  let colour = '#f2c66a';
  melts.forEach(([el, next], i) => {
    if (i === 1 && at > 2) colour = '#2b1812'; // by now the menu has moved on to Drinks
    const t = clamp((0.72 - el.getBoundingClientRect().top / innerHeight) / 0.62);
    if (t > 0) colour = mix(colour, next, t);
  });
  if (colour !== pageColour) { pageColour = colour; document.body.style.backgroundColor = moon.style.backgroundColor = colour; track.lastElementChild.style.setProperty('--edge', colour); }
}
const bar = document.querySelector('.bar'), reading = [document.querySelector('.facts'), $('events'), $('visit'), document.querySelector('footer')];
function drawBar() {
  const on = reading.find((el) => { const r = el.getBoundingClientRect(); return r.top <= 60 && r.bottom > 60; });
  bar.style.backgroundColor = !on ? '' : calm || on === reading[3] ? getComputedStyle(on).backgroundColor : pageColour;
}
let queued = false;
function frame() {
  queued = false;
  hero.style.setProperty('--p', through(hero).toFixed(4));
  drift.style.setProperty('--p', through(drift).toFixed(4));
  door.style.setProperty('--p', ease(clamp(through(door) * 1.25)).toFixed(4));
  const at = through(flight) * last, i = Math.min(last - 1, Math.floor(at));
  const x = i + ease(clamp((at - i - 0.25) / 0.5)); // rest on each world, then fly to the next
  melt(at); drawBar();
  // On a phone the next world's edge only shows while moving: at rest it looks like a stray stripe.
  const f = x - Math.floor(x);
  track.style.setProperty('--peek', (innerWidth < 900 || root.classList.contains('flat') ? 4 * f * (1 - f) : ease(clamp(1 - flight.getBoundingClientRect().top / (innerHeight * 0.12)))).toFixed(3));
  track.style.transform = `translate3d(${-x * 100}%,0,0)`;
  markWorld(Math.round(x)); menuOn = inMenu();
  const r = eventsList.getBoundingClientRect();
  eventsList.style.setProperty('--slide', clamp((innerHeight - r.top) / (innerHeight * 0.5)).toFixed(4));
  document.body.classList.toggle('past-hero', scrollY > innerHeight * 0.5);
}
if (calm) { root.classList.add('calm'); addEventListener('scroll', drawBar, { passive: true }); track.addEventListener('scroll', () => markWorld(Math.round(track.scrollLeft / track.clientWidth)), { passive: true }); markWorld(0); }
else { root.classList.add('melts'); const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); frame(); }
const start = worlds.findIndex((w) => location.hash === '#w-' + w.id);
if (start >= 0) goWorld(start, false);
