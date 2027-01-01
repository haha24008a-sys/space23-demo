/* Menu: one printed list, one large photo that changes as you read down it */
const list = $('list'), photo = $('photo');
list.innerHTML = CATS.map((c) => `<section id="c-${c.id}" aria-labelledby="h-${c.id}"><h3 id="h-${c.id}">${esc(c.name)}</h3><ul>${MENU.filter((m) => m.cat === c.id).map((m) => `<li class="row" data-item="${m.id}">
  <button type="button" class="dish" data-open="${m.id}" aria-haspopup="dialog"><span class="dn">${esc(m.name)}</span><em class="sold" hidden>Sold out today</em></button>
  <span class="dp">${esc(S23.price(m))}</span>
  <button type="button" class="plus" data-add="${m.id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><b hidden></b></button></li>`).join('')}</ul></section>`).join('');
$('cats').innerHTML = CATS.map((c) => `<a href="#c-${c.id}">${esc(c.name)}</a>`).join('');
const rows = [...list.querySelectorAll('.row')], catLinks = [...$('cats').children];
const go = (el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(el).scrollMarginTop), behavior: calm ? 'auto' : 'smooth' });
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

/* Scroll: the shopfront window opens until you are inside, and its sign becomes the logo */
const clamp = (n) => Math.max(0, Math.min(1, n));
const front = $('top'), sign = $('sign'), logo = $('logo'), bar = $('bar'), story = $('story');
const narrow = matchMedia('(max-width: 559px), (max-width: 799px) and (orientation: portrait)'); // same as in quiet.css
let base = null;
function measure() {
  root.classList.toggle('flat', innerHeight < 500 && innerWidth > innerHeight);
  sign.style.transform = '';
  const a = sign.getBoundingClientRect(), s = front.firstElementChild.getBoundingClientRect(), b = logo.getBoundingClientRect();
  base = { x: b.left - a.left, y: b.top - (a.top - s.top), k: b.width / a.width };
  frame();
}
function frame() {
  const r = front.getBoundingClientRect();
  let p = clamp(-r.top / (r.height - innerHeight) / .8);
  p = calm ? +(p > .4) : p * p * (3 - 2 * p);
  front.style.setProperty('--p', p.toFixed(4));
  const q = clamp(p * 1.7); // the sign keeps ahead of the window's rising edge
  sign.style.transform = `translate(${base.x * q}px, ${base.y * q}px) scale(${1 + (base.k - 1) * q})`;
  document.body.classList.toggle('inside', p > .995);

  const line = narrow.matches ? $('pane').getBoundingClientRect().bottom + 70 : innerHeight * .42;
  const m = $('menu').getBoundingClientRect();
  if (m.top < innerHeight && m.bottom > 0) show(rows.find((x) => x.getBoundingClientRect().bottom > line) || rows.at(-1));

  const s = story.getBoundingClientRect();
  story.style.setProperty('--q', clamp((innerHeight - s.top) / (s.height + innerHeight)).toFixed(4));
  const under = [visit, story, $('menu')].find((el) => el.getBoundingClientRect().top <= 40);
  bar.style.backgroundColor = under ? getComputedStyle(under).backgroundColor : '';
  bar.style.color = under === visit ? getComputedStyle(visit).color : '';
}
let queued = false;
function ask() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', measure);
visit.addEventListener('transitionend', ask);
measure(); document.fonts?.ready.then(measure);

const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('.rise').forEach((el) => seen.observe(el));
