/* Menu: one printed list, one large photo that changes as you read down it */
const list = $('list'), photo = $('photo');
list.innerHTML = CATS.map((c) => `<section id="c-${c.id}" aria-labelledby="h-${c.id}"><h3 id="h-${c.id}">${esc(c.name)}</h3><ul>${MENU.filter((m) => m.cat === c.id).map((m) => `<li class="row" data-item="${m.id}">
  <button type="button" class="dish" data-open="${m.id}" aria-haspopup="dialog"><span class="dn">${esc(m.name)}</span><em class="sold" hidden>Sold out today</em></button>
  <span class="dp">${esc(S23.price(m))}</span>
  <button type="button" class="plus" data-add="${m.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><b hidden></b></button></li>`).join('')}</ul></section>`).join('');
$('cats').innerHTML = CATS.map((c) => `<a href="#c-${c.id}">${esc(c.name)}</a>`).join('');
const rows = [...list.querySelectorAll('.row')], catLinks = [...$('cats').children];
let glide = null;
const travel = (top) => glide ? glide.scrollTo(top, { duration: 1.3 }) : scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
const go = (el) => travel(el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(el).scrollMarginTop));
const toMenu = () => go($('menu')); // shop.js calls this

// A dish with no photo yet shows the cafe itself. Photos are added when first needed and then kept, so each one fades over the last.
function frameFor(m) {
  let el = photo.querySelector(`[data-pic="${m.id}"]`);
  if (!el) {
    el = Object.assign(document.createElement('img'), m.img ? { alt: '', sizes: '(min-width: 800px) 50vw, 100vw', srcset: `assets/sm/${m.img}.webp 480w, assets/food/${m.img}.webp 900w`, src: `assets/food/${m.img}.webp` } : { alt: '', className: 'room', src: 'assets/place/interior.webp' });
    el.dataset.pic = m.id; photo.append(el); void el.offsetWidth;
  }
  return el;
}
let now = null;
function show(row) {
  if (row === now || !row) return;
  now?.classList.remove('on'); now = row; row.classList.add('on');
  const el = frameFor(dish(row.dataset.item)), swap = () => { if (now === row) [...photo.children].forEach((x) => x.classList.toggle('on', x === el)); };
  el.decode ? el.decode().then(swap, swap) : swap();
  const next = rows[rows.indexOf(row) + 1]; if (next) frameFor(dish(next.dataset.item));
  const cat = row.closest('section').id;
  catLinks.forEach((a) => {
    const on = a.hash === '#' + cat;
    on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    if (on) $('cats').scrollTo({ left: a.offsetLeft - 20, behavior: calm ? 'auto' : 'smooth' });
  });
}
list.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') show(e.target.closest('.row')); });
list.addEventListener('focusin', (e) => show(e.target.closest('.row')));
list.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open], [data-add]');
  if (!b) return;
  const m = dish(b.dataset.open || b.dataset.add);
  b.dataset.open || m.opts ? openDish(m) : addToBag(m.id);
});

/* Opening hours as the lamp over the door: lit when the cafe is open. Pull it if you like. */
const visit = $('visit'), lamp = $('lamp');
let pulled = null;
function drawLamp(open) {
  const on = pulled ?? open;
  document.body.classList.toggle('lit', on);
  lamp.setAttribute('aria-pressed', on);
}
lamp.addEventListener('click', () => { pulled = !document.body.classList.contains('lit'); drawLamp(); lamp.classList.remove('tug'); void lamp.offsetWidth; lamp.classList.add('tug'); ask(); });

S23.subscribe((st) => { render(st); drawLamp(S23.status(new Date(), st).open); });
setInterval(() => { render(S23.get()); drawLamp(S23.status().open); }, 60e3);

/* Splitting text. Screen readers still get whole words and links keep their names. */
const words = (el) => { const walk = (n) => { [...n.childNodes].forEach((k) => {
  if (k.nodeType === 1) return walk(k);
  if (k.nodeType === 3) k.replaceWith(...k.data.split(/(\s+)/).filter(Boolean).map((w) => { if (!w.trim()) return ' '; const o = document.createElement('span'), s = document.createElement('span'); o.className = 'wd'; s.textContent = w; o.append(s); return o; }));
}); }; walk(el); return [...el.querySelectorAll('.wd')]; };
document.querySelectorAll('[data-roll]').forEach((el) => {
  const t = el.textContent.trim();
  el.innerHTML = `<span class="sr">${t}</span><span class="roll" aria-hidden="true">${[...t].map((c, n) => `<i data-c="${c}" style="--n:${n}">${c}</i>`).join('')}</span>`;
});
document.querySelectorAll('[data-price]').forEach((el) => { el.textContent = S23.price(dish(el.dataset.price)); });
document.querySelector('.first ul').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openDish(dish(b.dataset.open)); });
$('how-many').textContent = MENU.length;
document.querySelectorAll('.swing').forEach((el) => words(el).forEach((w, n) => w.style.setProperty('--n', n)));
document.querySelectorAll('.lines').forEach(words);
const lights = [...document.querySelectorAll('.light')].map((el) => ({ el, w: words(el) }));
const seen = new IntersectionObserver((es) => es.forEach(({ isIntersecting, target: t }) => {
  if (!isIntersecting) return;
  if (t.classList.contains('lines')) { let top, n = -1; t.querySelectorAll('.wd').forEach((w) => { if (w.offsetTop !== top) { top = w.offsetTop; n++; } w.style.setProperty('--n', n * 1.6); }); }
  t.classList.add('in'); seen.unobserve(t);
}), { rootMargin: '0px 0px -10% 0px' });
document.querySelectorAll('.swing:not(.big), .lines').forEach((el) => calm ? el.classList.add('in') : seen.observe(el));

/* Everything tied to the scroll */
const clamp = (n) => Math.max(0, Math.min(1, n));
const front = $('top'), sign = $('sign'), halves = [...sign.children], logo = $('logo'), bar = $('bar'), fly = $('fly'), big = document.querySelector('.big'), facade = document.querySelector('.facade');
const narrow = matchMedia('(max-width: 559px), (max-width: 799px) and (orientation: portrait)'); // same as in quiet.css
const tones = [...document.querySelectorAll('[data-tone]')], frames = [...document.querySelectorAll('.frame')], grow = document.querySelector('.grow'), grown = grow.firstElementChild, panels = [...document.querySelectorAll('.three li')];
const foot = document.querySelector('footer'), theme = document.querySelector('meta[name=theme-color]');
// when it starts, which way it goes, how big, how far it turns, in front of the words or behind
const things = [[0, -.5, -.42, 1, -14, 1], [.11, .5, .2, .8, 8, 0], [.22, -.46, .46, 1.15, -6, 1], [.33, .44, -.52, 1.25, 4, 0], [.44, -.56, -.14, 1, 16, 0], [.52, .5, .5, 1.2, -8, 1], [.58, -.3, -.56, 1.1, 12, 1]].map((t, i) => { const el = $('things').children[i]; return { el, t }; });
const walk = $('walk'), run = walk.querySelector('.run');
let dock = [], over = 0;
function measure() {
  root.classList.toggle('flat', innerHeight < 500 && innerWidth > innerHeight);
  over = calm ? 0 : Math.max(0, run.scrollWidth - innerWidth); walk.style.setProperty('--over', over);
  halves.forEach((h) => { h.style.transform = ''; });
  dock = halves.map((h, i) => { const a = h.getBoundingClientRect(), b = logo.children[i].getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, k: b.width / a.width }; });
  halves.forEach((h, i) => { dock[i].y += (logo.children[i].offsetHeight - h.offsetHeight * dock[i].k) / 2; });
  frame();
}
function frame() {
  const H = innerHeight, y = scrollY;
  // the name folds up into the logo
  const p = clamp(y / (H * .7)), e = calm ? +(p > .5) : p * p * (3 - 2 * p);
  halves.forEach((h, i) => { const d = dock[i]; h.style.transform = `translate(${d.x * e}px, ${d.y * e}px) scale(${1 + (d.k - 1) * e})`; });
  sign.style.setProperty('--e', clamp((e - .84) * 8).toFixed(3));
  document.body.classList.toggle('docked', e > .995);
  if (!calm) front.style.setProperty('--p', clamp(y / H).toFixed(4));

  lights.forEach(({ el, w }) => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) return; const q = (calm ? 1 : clamp((H * .86 - r.top) / (r.height * .55 + H * .42))) * (w.length + 5); w.forEach((x, n) => { x.style.opacity = clamp((q - n) / 5) * .84 + .16; }); });

  const g = grow.getBoundingClientRect();
  if (g.top < H && g.bottom > 0 && !calm) {
    const q = clamp((H - g.top) / H), s = .5 + .5 * q; grown.style.setProperty('--s', s.toFixed(4)); grown.style.setProperty('--r', ((1 - q) * Math.min(160, innerWidth * .16)).toFixed(1));
    grown.style.setProperty('--y', (clamp(-g.top / H) * 22).toFixed(2)); grown.style.setProperty('--t', clamp((q - .86) * 8).toFixed(2));
  }
  if (!calm) frames.forEach((f) => {
    const r = f.getBoundingClientRect(); if (r.top > H || r.bottom < 0) return;
    f.style.setProperty('--y', (clamp((H - r.top) / (H + r.height)) * 15).toFixed(2));
    f.firstElementChild.style.opacity = (.35 + .65 * clamp(r.bottom / (H * .4))).toFixed(3);
    if (f.classList.contains('arch')) f.style.setProperty('--r', ((1 - clamp((H - r.top) / (H * .62))) * Math.min(160, r.width * .3)).toFixed(1));
  });
  if (!calm) panels.forEach((li, i) => { const r = li.parentElement.getBoundingClientRect(), top = narrow.matches ? r.top + li.offsetTop - li.parentElement.offsetTop : r.top; const q = clamp((H * (narrow.matches ? 1 : .98) - top) / (H * .34) - (narrow.matches ? 0 : i * .28)); li.style.setProperty('--d', ((1 - q) * (1 - q) * 180).toFixed(1)); });

  const f = fly.getBoundingClientRect();
  if (!calm && f.top < H && f.bottom > 0) {
    const q = clamp(-f.top / (f.height - H));
    big.classList.toggle('in', f.top < H * .35); big.classList.toggle('out', q > .985);
    facade.style.transform = `scale(${(.45 * 14 ** q).toFixed(4)})`; facade.style.opacity = (.55 * clamp(q * 9 + .2) * clamp((1 - q) * 4)).toFixed(3);
    things.forEach(({ el, t: [at, dx, dy, size, turn, over] }) => {
      const t = clamp((q - at) / .42), live = t > 0 && t < 1; el.style.opacity = live ? clamp(t * 5) * clamp((1 - t) * 9) : 0; if (!live) return;
      const far = .16 + 1.75 * t ** 2.4, sc = .13 * 25 ** t * size;
      el.style.transform = `translate(${(dx * far * innerWidth).toFixed(1)}px, ${(dy * far * H).toFixed(1)}px) rotate(${(turn * (t * 2 - .6)).toFixed(2)}deg) scale(${sc.toFixed(4)})`; el.style.zIndex = over;
    });
    $('things').style.zIndex = 1;
  }

  if (!calm) run.style.transform = `translateX(${-clamp(-walk.getBoundingClientRect().top / (over || 1)) * over}px)`;

  const line = narrow.matches ? $('pane').getBoundingClientRect().bottom + 70 : H * .42, m = $('menu').getBoundingClientRect();
  if (m.top < H && m.bottom > 0) show(rows.find((x) => x.getBoundingClientRect().bottom > line) || rows.at(-1));

  const now = tones.findLast((s) => s.getBoundingClientRect().top <= H * .5) || tones[0], tone = now.dataset.tone;
  if (document.body.dataset.toneNow !== tone) { document.body.dataset.toneNow = tone; setTimeout(() => { theme.content = getComputedStyle(document.body).backgroundColor; }, 750); }
  const under = [...tones, foot].findLast((s) => s.getBoundingClientRect().top <= 30) || tones[0];
  bar.classList.toggle('low', under === foot);
  [bar, sign].forEach((x) => x.classList.toggle('over', under === front));
  bar.classList.toggle('solid', !((under === front && y < H * .3) || under === grow || under === fly));
}
let queued = false;
function ask() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', measure);
measure(); document.fonts?.ready.then(measure);

/* Opening: letters rise, the name parts sideways, then up and down, and the room opens in the middle */
if (calm) big.classList.add('in');
else if (scrollY < 40 && !location.hash) {
  const ease = 'cubic-bezier(.76, 0, .18, 1)', rise = 'cubic-bezier(.22, .8, .24, 1)', W = innerWidth, H = sign.offsetHeight, [a, b] = halves.map((h) => h.getBoundingClientRect());
  const gap = a.height * .12, k = Math.min(1, (W * .84) / (a.width + b.width + gap)), left = (W - (a.width + b.width + gap) * k) / 2, mid = (H - a.height * k) / 2;
  const at = (r, x, y, s) => `translate(${x - r.left}px, ${y - r.top}px) scale(${s})`;
  const T = 3000, spots = [[a, left, W > 700 ? a.left : left], [b, left + (a.width + gap) * k, W > 700 ? b.left : left + (a.width + gap) * k]];
  halves.forEach((h, i) => {
    const s = h.firstElementChild, [r, x0, x1] = spots[i]; s.style.transformOrigin = '0 0';
    s.innerHTML = [...s.textContent].map((c) => `<i>${c}</i>`).join('');
    [...s.children].forEach((c, n) => c.animate([{ transform: 'translateY(70%) rotate(12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, delay: 80 + (n + i * 5) * 75, easing: rise, fill: 'backwards' }));
    if (i) s.animate([{ color: '#1e1d1b' }, { color: '#1e1d1b', offset: .9 }, { color: '#f8eedd', offset: .97 }, { color: '#f8eedd' }], { duration: T, fill: 'backwards' });
    s.animate([{ transform: at(r, x0, mid, k), easing: ease }, { transform: at(r, x0, mid, k), offset: .46, easing: ease }, { transform: at(r, x1, mid, k), offset: .7, easing: ease }, { transform: 'none' }], { duration: T, fill: 'backwards' });
  });
  document.querySelector('.window').animate([{ clipPath: 'inset(46% 47% 46% 47% round 80px)', opacity: 0 }, { clipPath: 'inset(40% 40% 40% 40% round 90px)', opacity: 1, offset: .2 }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', opacity: 1 }], { duration: 1250, delay: T - 950, easing: ease, fill: 'backwards' });
  document.querySelector('.window img').animate([{ scale: 1.25 }, { scale: 1 }], { duration: 1900, delay: T - 950, easing: rise, fill: 'backwards' });
  bar.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: T - 300, fill: 'backwards' });
  [...document.querySelector('.hello').children].forEach((el, n) => el.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: T - 100 + n * 90, easing: rise, fill: 'backwards' }));
  // Anyone who scrolls before it ends gets the finished page straight away.
  const opening = document.getAnimations().filter((x) => !(x instanceof CSSAnimation) && !(x instanceof CSSTransition));
  const skip = () => { if (scrollY > 8) { opening.forEach((x) => x.finish()); removeEventListener('scroll', skip); } };
  addEventListener('scroll', skip, { passive: true });
}

/* Smooth wheel scrolling on computers. Phones and tablets keep their own. */
if (!calm && window.Lenis && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  glide = new Lenis({ autoRaf: true, lerp: .11, prevent: (n) => !!n.closest?.('dialog') });
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a || a.classList.contains('skip')) return;
  const el = document.querySelector(a.hash); if (!el) return;
  e.preventDefault(); history.replaceState(null, '', a.hash === '#top' ? location.pathname : a.hash); el === front ? travel(0) : go(el);
});
