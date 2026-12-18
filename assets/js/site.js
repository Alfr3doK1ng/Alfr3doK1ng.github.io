// Poster — fits the display words to the grid, drives the scroll wipe, plays loops, runs the film player.
const root = document.documentElement;
root.classList.add('js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 1. fit poster words to their grid boxes ---------- */
const fits = [...document.querySelectorAll('[data-fit]')]
  .sort((a, b) => (a.dataset.fit === 'h') - (b.dataset.fit === 'h')); // widths first, then verticals

function fitAll() {
  for (const el of fits) {
    if (!el.getClientRects().length) continue; // hidden at this breakpoint
    const box = el.parentElement;
    el.style.setProperty('--fs', '100px');
    const w = el.offsetWidth, h = el.offsetHeight;
    const bw = box.clientWidth, bh = box.clientHeight;
    if (!w || !h || !bw) continue;
    const s = el.dataset.fit === 'h' ? Math.min(bh / h, bw / w) : bw / w;
    el.style.setProperty('--fs', (100 * s * 0.995).toFixed(2) + 'px');
  }
}
let fitTimer;
const refit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { fitAll(); onScroll(); }, 60); };
fitAll();
document.fonts?.ready.then(fitAll);
addEventListener('resize', refit);

/* ---------- 2. scroll wipe: each sheet's word fills as the sheet arrives ---------- */
const sheets = [...document.querySelectorAll('[data-sheet]')];
let ticking = false;
function measure() {
  ticking = false;
  const vh = innerHeight;
  for (const s of sheets) {
    // follow the visible word itself: it starts filling as it enters, and is full by mid-screen
    const w = [...s.querySelectorAll('.word')].find(x => x.getClientRects().length) || s;
    const top = w.getBoundingClientRect().top;
    const p = Math.min(1, Math.max(0, (vh * 0.95 - top) / (vh * 0.5)));
    if (p > (s._p || 0)) { s._p = p; s.style.setProperty('--p', p.toFixed(3)); }
  }
}
function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(measure); } }
if (reduced.matches) sheets.forEach(s => s.style.setProperty('--p', 1));
else { addEventListener('scroll', onScroll, { passive: true }); measure(); }

/* ---------- 3. nav: mark the sheet in view ---------- */
const navLinks = new Map([...document.querySelectorAll('.bar-nav a')].map(a => [a.hash.slice(1), a]));
const navIO = new IntersectionObserver(entries => {
  for (const e of entries) {
    const a = navLinks.get(e.target.id);
    if (!a) continue;
    if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
}, { rootMargin: '-45% 0px -50% 0px' });
navLinks.forEach((_, id) => { const el = document.getElementById(id); if (el) navIO.observe(el); });

/* ---------- 4. loops: play only while visible (or hovered) ---------- */
const loops = [...document.querySelectorAll('video[data-loop]')];
function sync(v) {
  const want = v._hover || (v._vis && !reduced.matches);
  if (want && v.paused) v.play().catch(() => {});
  else if (!want && !v.paused) v.pause();
}
const loopIO = new IntersectionObserver(entries => {
  for (const e of entries) { e.target._vis = e.isIntersecting; sync(e.target); }
}, { threshold: 0.35 });
for (const v of loops) {
  v.muted = true;
  loopIO.observe(v);
  const host = v.closest('.film, .print') || v;
  host.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { v._hover = true; sync(v); } });
  host.addEventListener('pointerleave', () => { v._hover = false; sync(v); });
}

/* ---------- 5. film player ---------- */
const dlg = document.getElementById('player');
const video = dlg.querySelector('.pl-video');
const ui = {
  count: dlg.querySelector('.pl-count'), title: dlg.querySelector('.pl-title'), kind: dlg.querySelector('.pl-kind'),
  flag: dlg.querySelector('.pl-flag'), line: dlg.querySelector('.pl-line'),
};
const cards = [...document.querySelectorAll('[data-film]')];
const films = cards.map(a => {
  const [w, h] = a.dataset.ar.split('/').map(Number);
  return { id: a.dataset.film, title: a.dataset.title, kind: a.dataset.kind, len: a.dataset.len, ar: a.dataset.ar, arn: w / h, picture: a.dataset.sound === 'picture', line: a.dataset.line };
});
let current = 0, opener = null;
const pad = n => String(n).padStart(2, '0');

function load(i) {
  current = (i + films.length) % films.length;
  const f = films[current];
  video.pause();
  video.muted = f.picture;
  video.defaultMuted = f.picture;
  video.style.setProperty('--ar', f.ar.replace('/', ' / '));
  video.style.setProperty('--arn', f.arn.toFixed(4));
  video.poster = `assets/media/${f.id}.jpg`;
  video.src = `assets/media/${f.id}.mp4`;
  video.setAttribute('aria-label', f.title + (f.picture ? ', picture only' : ''));
  ui.count.textContent = `F.${pad(current + 1)} / ${pad(films.length)}`;
  ui.title.textContent = f.title;
  ui.kind.textContent = `${f.kind} · ${f.len} · ${f.ar.replace('/', ':')} · ${f.picture ? 'muted' : 'sound'}`;
  ui.flag.hidden = !f.picture;
  ui.line.textContent = f.line;
  video.play().catch(() => {});
}
function open(i, from) {
  opener = from || document.activeElement;
  loops.forEach(v => v.pause());
  if (!dlg.open) dlg.showModal();
  load(i);
  dlg.querySelector('.pl-close').focus();
}
cards.forEach((a, i) => a.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let new-tab clicks through
  e.preventDefault(); open(i, a);
}));
dlg.querySelector('.pl-close').addEventListener('click', () => dlg.close());
dlg.querySelector('.pl-prev').addEventListener('click', () => load(current - 1));
dlg.querySelector('.pl-next').addEventListener('click', () => load(current + 1));
dlg.addEventListener('close', () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
  loops.forEach(sync);
  if (opener && document.contains(opener)) opener.focus();
});
// click on the dark stage outside the video closes, like a lightbox
dlg.addEventListener('click', e => { if (e.target === dlg.querySelector('.pl-stage')) dlg.close(); });
dlg.addEventListener('keydown', e => {
  if (e.key === 'Tab') { // keep focus inside the player
    const f = [...dlg.querySelectorAll('button, video[controls], [href], [tabindex]:not([tabindex="-1"])')].filter(x => x.getClientRects().length);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  } else if (e.target !== video && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    load(current + (e.key === 'ArrowRight' ? 1 : -1));
  }
});

/* ---------- 6. hero reel (from "The cut"): hover a cut and it plays behind the name ---------- */
const hero = document.querySelector('[data-hero]');
const stage = hero.querySelector('.hero-stage');
const heroVideo = stage.querySelector('video');
const reel = hero.querySelector('[data-reel]');
const reelTitle = reel.querySelector('[data-reel-title]');
const reelMeta = reel.querySelector('[data-reel-meta]');
const clipBtns = [...reel.querySelectorAll('[data-clip]')];
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
if (!canHover) reelTitle.textContent = 'Tap a cut to play';
const restTitle = reelTitle.textContent, restMeta = reelMeta.textContent;

// ruler: timecodes across every cut laid end to end
const totalSec = films.reduce((t, f) => { const [m, s] = f.len.split(':').map(Number); return t + m * 60 + s; }, 0);
const tc = s => [Math.floor(s / 60), Math.floor(s % 60)].map(n => String(n).padStart(2, '0')).join(':');
const ruler = reel.querySelector('[data-reel-ruler]');
for (let i = 0; i <= 6; i++) { const sp = document.createElement('span'); sp.textContent = tc(totalSec * i / 6); ruler.append(sp); }

let leaveTimer;
function preview(btn) {
  clearTimeout(leaveTimer);
  clipBtns.forEach(b => b.parentElement.classList.toggle('is-on', b === btn));
  reelTitle.textContent = btn.dataset.title;
  reelMeta.textContent = btn.dataset.meta;
  if (reduced.matches) return;
  const f = films.find(x => x.id === btn.dataset.clip);
  hero.classList.add('is-preview');
  stage.classList.toggle('is-v', !!f && f.arn < 1);
  const src = `assets/media/${btn.dataset.clip}-loop.mp4`;
  if (!heroVideo.src.endsWith(src)) { heroVideo.poster = `assets/media/${btn.dataset.clip}.jpg`; heroVideo.src = src; }
  heroVideo.play().catch(() => {});
}
function unpreview() {
  clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => {
    hero.classList.remove('is-preview');
    clipBtns.forEach(b => b.parentElement.classList.remove('is-on'));
    reelTitle.textContent = restTitle;
    reelMeta.textContent = restMeta;
    setTimeout(() => { if (!hero.classList.contains('is-preview')) heroVideo.pause(); }, 500);
  }, 160);
}
clipBtns.forEach(btn => {
  if (canHover) btn.addEventListener('mouseenter', () => preview(btn));
  btn.addEventListener('focus', () => preview(btn));
  btn.addEventListener('blur', unpreview);
  btn.addEventListener('click', () => {
    heroVideo.pause();
    const i = films.findIndex(f => f.id === btn.dataset.clip);
    if (i >= 0) open(i, btn);
  });
});
reel.querySelector('.clips').addEventListener('mouseleave', unpreview);
dlg.addEventListener('close', () => { if (hero.classList.contains('is-preview') && !reduced.matches) heroVideo.play().catch(() => {}); });

/* ---------- 7. motion: the poster assembles itself as you scroll ---------- */
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
if (!reduced.matches) {
  root.classList.add('motion');

  // 7a. hero intro: stagger the ruler letters and the reel's cuts
  hero.querySelectorAll('.ruler span').forEach((s, i) => s.style.setProperty('--i', i));
  clipBtns.forEach((b, i) => b.parentElement.style.setProperty('--i', i));

  // 7b. reveals: each kind has its own entrance; things that arrive together are staggered
  const kinds = [
    ['.sheet-head, .p-lede, .intro-text, .p-foot, .shipped-ctx, .films-note, .films-legend, .contact-line, .agent-notes p, .tt-years, .train-body .entry, .quant-entries .entry, .stats > div, .paper-id, .paper > p:not(.paper-id), .paper .arrow', 'rise'],
    ['.mid-title, .side-title, .paper h3, .big-entry .fig', 'mask'],
    ['.method li, .index li, .tt li, .side li, .links a, .steps li', 'item'],
    ['.print, .film', 'paste'],
    ['.bars, .echo-diagram, .steps', 'run'],
  ];
  const reveal = arriving => arriving.forEach((el, n) => {
    el.style.setProperty('--d', Math.min(n, 7) * 85 + 'ms');
    el.classList.add('in');
    rv.unobserve(el);
    el.querySelectorAll('[data-count]').forEach(countUp);
    if (el.matches('.fig')) countUp(el);
  });
  const rv = new IntersectionObserver(entries => reveal(entries.filter(e => e.isIntersecting).map(e => e.target)), { rootMargin: '0px 0px -10% 0px' });
  // safety net once scrolling settles: anything on screen (or already passed) that a fast fling skipped, and the page's last lines
  const sweep = () => reveal([...document.querySelectorAll('.rv:not(.in)')].filter(el => el.getBoundingClientRect().top < innerHeight));
  for (const [sel, kind] of kinds) {
    document.querySelectorAll(sel).forEach(el => {
      if (el.closest('.hero')) return;
      el.classList.add('rv', 'rv-' + kind);
      rv.observe(el);
    });
  }
  document.querySelectorAll('.steps li').forEach((li, i) => li.style.setProperty('--i', i));
  document.querySelectorAll('.bars b, .stats dd').forEach(b => b.dataset.count = '');
  addEventListener('beforeprint', () => document.querySelectorAll('.rv').forEach(el => el.classList.add('in')));

  // numbers count up from zero, keeping their decimals and suffix (66.3% · 1.5B)
  function countUp(el) {
    const m = el.textContent.match(/^([\d.]+)(.*)$/);
    if (!m || el._counted) return;
    el._counted = true;
    const end = parseFloat(m[1]), dec = (m[1].split('.')[1] || '').length, suffix = m[2], t0 = performance.now(), dur = 1300;
    const tick = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (end * e).toFixed(dec) + suffix;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // 7c. scroll speed leans the big words; a red hairline in the bar shows how far down you are
  const bar = document.querySelector('.bar');
  let lastY = scrollY, vel = 0, spin = 0;
  function speedTick() {
    const y = scrollY, v = y - lastY;
    lastY = y;
    vel += (v - vel) * 0.18;
    const lean = Math.max(-9, Math.min(9, -vel * 0.22));
    root.style.setProperty('--lean', lean.toFixed(2) + 'deg');
    bar.style.setProperty('--sp', (y / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4));
    if (Math.abs(vel) > 0.05 || Math.abs(v) > 0) spin = requestAnimationFrame(speedTick);
    else { root.style.setProperty('--lean', '0deg'); spin = 0; sweep(); }
  }
  addEventListener('scroll', () => { if (!spin) spin = requestAnimationFrame(speedTick); }, { passive: true });
  speedTick();
}

/* ---------- 8. interactions for a mouse ---------- */
if (fine && !reduced.matches) {
  // 8a. prints tilt toward the cursor like paper on a wall, with a sheen where the light hits
  document.querySelectorAll('.film, .print').forEach(host => {
    host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      host.style.setProperty('--rx', ((x - 0.5) * 12).toFixed(2) + 'deg');
      host.style.setProperty('--ry', ((0.5 - y) * 10).toFixed(2) + 'deg');
      host.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      host.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    host.addEventListener('pointerleave', () => { host.style.setProperty('--rx', '0deg'); host.style.setProperty('--ry', '0deg'); });
  });

  // 8b. a tag follows the cursor and says what a click does
  const tag = document.createElement('div');
  tag.className = 'cursor-tag';
  tag.setAttribute('aria-hidden', 'true');
  document.body.append(tag);
  const lenOf = id => films.find(f => f.id === id)?.len || '';
  let tx = -100, ty = -100, cx = -100, cy = -100, follow = 0;
  function tagTick() {
    cx += (tx - cx) * 0.24; cy += (ty - cy) * 0.24;
    tag.style.translate = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;
    follow = Math.hypot(tx - cx, ty - cy) > 0.3 ? requestAnimationFrame(tagTick) : 0;
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX; ty = e.clientY;
    const t = e.target.closest?.('[data-film], [data-clip], .contact-word a, .side a, .links a');
    let text = '';
    if (t?.dataset.film) text = `▶ Play ${t.dataset.len}`;
    else if (t?.dataset.clip) text = `▶ Play ${lenOf(t.dataset.clip)}`;
    else if (t) text = t.closest('.contact-word') ? 'Say hello ↗' : 'Open ↗';
    if (text && tag.textContent !== text) tag.textContent = text;
    if (text && !tag.classList.contains('on')) { cx = tx; cy = ty; }
    tag.classList.toggle('on', !!text);
    if (!follow) follow = requestAnimationFrame(tagTick);
  }, { passive: true });
  document.addEventListener('pointerleave', () => tag.classList.remove('on'));

  // 8c. the hero's ruler finds the column under the cursor
  const rulerCols = [...hero.querySelectorAll('.ruler span')];
  const guide = document.createElement('div');
  guide.className = 'col-guide';
  guide.setAttribute('aria-hidden', 'true');
  stage.after(guide);
  let colOn = -1;
  hero.addEventListener('pointermove', e => {
    const hr = hero.getBoundingClientRect();
    const i = rulerCols.findIndex(s => { const r = s.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
    if (i === colOn) return;
    rulerCols[colOn]?.classList.remove('on');
    colOn = i;
    if (i < 0) { guide.classList.remove('on'); return; }
    const r = rulerCols[i].getBoundingClientRect();
    rulerCols[i].classList.add('on');
    guide.style.left = (r.left - hr.left) + 'px';
    guide.style.width = r.width + 'px';
    guide.classList.add('on');
  });
  hero.addEventListener('pointerleave', () => { rulerCols[colOn]?.classList.remove('on'); colOn = -1; guide.classList.remove('on'); });

  // 8d. press G to see the construction grid every sheet is set on
  const foot = document.querySelector('.foot .mono');
  if (foot) foot.insertAdjacentHTML('beforeend', ' · Press <kbd>G</kbd> to see the grid');
  const toast = document.createElement('div');
  toast.className = 'grid-toast';
  toast.setAttribute('role', 'status');
  document.body.append(toast);
  let toastTimer;
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'g' || e.metaKey || e.ctrlKey || e.altKey || dlg.open) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const on = root.classList.toggle('grid-on');
    toast.textContent = on ? 'Grid on · 12 columns, one hairline each · G to hide' : 'Grid off';
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 2200);
  });
}

/* ---------- 9. parallax: each layer of the poster scrolls at its own speed ---------- */
// k < 0 drifts behind (slower than the page), k > 0 floats in front (faster). Phones get half the depth.
if (!reduced.matches) {
  const depths = [
    ['.hero-v', -0.5],
    ['.pw > .fitbox, .films-title .fitbox', -0.22], ['.mid-title', -0.1],
    ['.intro-print', 0.14], ['.vfx-print', 0.1], ['.vfx-after', 0.26], ['.big-entry .fig', 0.16], ['.stats', 0.08],
    ['.f1', -0.07], ['.f2', 0.13], ['.f3', 0.05], ['.f4', -0.09], ['.f5', 0.18], ['.f6', -0.05], ['.f7', 0.11],
  ];
  const layers = [];
  for (const [sel, k] of depths) document.querySelectorAll(sel).forEach(el => layers.push({ el, k, c: 0, h: 0, a: 0 }));
  // where each layer sits on the page, ignoring transforms; a layer on the first screen is anchored where it starts
  function place() {
    const vh = innerHeight;
    for (const L of layers) {
      let top = 0, n = L.el;
      while (n) { top += n.offsetTop; n = n.offsetParent; }
      L.h = L.el.offsetHeight;
      L.c = top + L.h / 2;
      L.a = L.c < vh ? L.c : vh / 2;
    }
    drift();
  }
  let drifting = false;
  function drift() {
    drifting = false;
    const vh = innerHeight, y = scrollY, s = innerWidth < 760 ? 0.5 : 1;
    for (const L of layers) {
      const off = L.c - y - L.a;
      if (Math.abs(L.c - y - vh / 2) > vh + L.h) continue; // far off screen
      L.el.style.translate = `0 ${(off * L.k * s).toFixed(1)}px`;
    }
  }
  addEventListener('scroll', () => { if (!drifting) { drifting = true; requestAnimationFrame(drift); } }, { passive: true });
  let placeTimer;
  addEventListener('resize', () => { clearTimeout(placeTimer); placeTimer = setTimeout(place, 120); });
  document.fonts?.ready.then(place);
  addEventListener('load', place);
  place();
}

/* ---------- 10. scroll scenes ---------- */
if (!reduced.matches) {
  // progress of an element: 0 when its top reaches `start` (fraction of the viewport), 1 when its bottom reaches `end`
  const prog = (el, start, end) => {
    const r = el.getBoundingClientRect(), vh = innerHeight;
    return Math.min(1, Math.max(0, (vh * start - r.top) / (r.height + vh * (start - end))));
  };

  // 10a. the statement darkens word by word as you read down it; the key words turn red
  const intro = document.querySelector('.intro-text');
  const KEY = /^(agents|film|ad|evals|RL|quant)$/i;
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  intro.innerHTML = intro.textContent.split(/(\s+)/).map(t => /^\s*$/.test(t) ? t
    : `<span class="w${KEY.test(t.replace(/[^\w]/g, '')) ? ' key' : ''}">${esc(t)}</span>`).join('');
  const words = [...intro.querySelectorAll('.w')];

  // 10b. the hero name splits apart as you leave it: HANZHE slides out right, LONG slides under ALFRED; the statement fades
  const n1 = hero.querySelector('.n1'), n2 = hero.querySelector('.n2'), heroStatement = hero.querySelector('.hero-statement');

  // 10c. the agent's six steps light up as the scroll passes them, with a playhead along the top rule
  const steps = document.querySelector('.steps');
  const stepItems = [...steps.querySelectorAll('li')];

  // 10e. a timecode in the bar: how far into the reel you have scrolled, with a recording light
  const tcEl = document.createElement('span');
  tcEl.className = 'bar-tc';
  tcEl.setAttribute('aria-hidden', 'true');
  tcEl.innerHTML = '<i></i><b>00:00:00:00</b>';
  document.querySelector('.bar-id').after(tcEl);
  const tcText = tcEl.querySelector('b');
  const tc4 = s => { const f = Math.floor((s % 1) * 24); s = Math.floor(s); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, f].map(n => String(n).padStart(2, '0')).join(':'); };

  let sceneQueued = false;
  function scenes() {
    sceneQueued = false;
    const y = scrollY, vh = innerHeight;
    // a
    const pa = prog(intro, 0.85, 0.5), lit = Math.round(pa * words.length);
    words.forEach((w, i) => w.classList.toggle('lit', i < lit));
    // b
    const yh = -hero.getBoundingClientRect().top; // how far the hero has scrolled up past the top
    if (yh > -vh && yh < vh * 1.2) {
      const dx = Math.min(Math.max(0, yh), vh) * 0.28;
      n1.style.translate = `${dx.toFixed(1)}px 0`;
      n2.style.translate = `${(-dx).toFixed(1)}px 0`;
      heroStatement.style.opacity = Math.min(1, Math.max(0, 1 - yh / (vh * 0.45))).toFixed(3);
    }
    // c
    const pc = prog(steps, 0.8, 0.42);
    steps.style.setProperty('--sp', pc.toFixed(3));
    const on = Math.min(6, Math.floor(pc * 6.001));
    stepItems.forEach((li, i) => { li.classList.toggle('lit', i < on); li.classList.toggle('now', i === on - 1 && pc < 1); });
    // e
    const frac = y / Math.max(1, document.documentElement.scrollHeight - vh);
    tcText.textContent = tc4(frac * totalSec);
  }
  addEventListener('scroll', () => { if (!sceneQueued) { sceneQueued = true; requestAnimationFrame(scenes); } }, { passive: true });
  addEventListener('resize', scenes);
  scenes();

  // 10f. ticker: drifts on its own, speeds up with the scroll and turns around when you scroll back up
  const ticker = document.querySelector('[data-ticker]');
  const track = ticker.querySelector('.ticker-track');
  const unit = track.firstElementChild;
  for (let i = 0; i < 3; i++) track.append(unit.cloneNode(true));
  let tx = 0, dir = 1, lastTY = scrollY, tickerOn = false, tickerRaf = 0;
  function tickerTick() {
    const dy = scrollY - lastTY;
    lastTY = scrollY;
    if (dy) dir = dy > 0 ? 1 : -1;
    tx -= dir * (1.1 + Math.min(40, Math.abs(dy)) * 0.6);
    const w = unit.offsetWidth;
    if (w) { tx %= w; if (tx > 0) tx -= w; }
    track.style.transform = `translate3d(${tx.toFixed(1)}px,0,0)`;
    tickerRaf = tickerOn ? requestAnimationFrame(tickerTick) : 0;
  }
  new IntersectionObserver(([e]) => {
    tickerOn = e.isIntersecting;
    if (tickerOn && !tickerRaf) { lastTY = scrollY; tickerRaf = requestAnimationFrame(tickerTick); }
  }).observe(ticker);
}

/* ---------- 11. the prints are loose on the wall: drag them around (mouse) ---------- */
if (fine && !reduced.matches) {
  root.classList.add('drag-ok');
  const prints = [...document.querySelectorAll('.film')];
  const note = document.querySelector('.films-note');
  note.insertAdjacentHTML('beforeend', ' <span class="drag-hint">The prints are loose: drag them around.</span> <button type="button" class="tidy" hidden>Put them back</button>');
  const tidy = note.querySelector('.tidy');
  let order = [...prints], suppress = false;
  const restack = () => order.forEach((c, i) => { c.style.zIndex = 4 + i; });
  document.addEventListener('click', e => { if (suppress) { e.preventDefault(); e.stopPropagation(); suppress = false; } }, true);
  prints.forEach(card => {
    card.setAttribute('draggable', 'false');
    card.querySelectorAll('img, video').forEach(m => m.setAttribute('draggable', 'false'));
    card.addEventListener('dragstart', e => e.preventDefault());
    card.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const sx = e.clientX, sy = e.clientY;
      const bx = parseFloat(card.style.left) || 0, by = parseFloat(card.style.top) || 0;
      let moving = false;
      const move = ev => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moving) {
          if (Math.hypot(dx, dy) < 6) return;
          moving = true;
          card.classList.add('dragging');
          order = order.filter(c => c !== card).concat(card);
          restack();
        }
        card.style.left = (bx + dx) + 'px';
        card.style.top = (by + dy) + 'px';
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        if (!moving) return;
        card.classList.remove('dragging');
        suppress = true;
        setTimeout(() => { suppress = false; }, 80);
        tidy.hidden = false;
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
  });
  tidy.addEventListener('click', () => {
    root.classList.add('tidying');
    prints.forEach(c => { c.style.left = ''; c.style.top = ''; });
    tidy.hidden = true;
    setTimeout(() => root.classList.remove('tidying'), 800);
  });
}

// 12. opening: a dark corridor lined with the work. On load the camera dollies in and the panels settle on the walls.
// Scrolling flies down the corridor: the headline blurs away and the seven films come in one after another, left,
// right, left, out of the walls to the middle and past the camera; the last one grows to the full screen.
{
  const openEl = document.querySelector('[data-open]');
  const stageO = openEl.querySelector('.open-stage');
  const room = openEl.querySelector('[data-room]');
  const tilt = openEl.querySelector('.open-tilt');
  const copy = openEl.querySelector('.open-copy');
  const scrollHint = openEl.querySelector('.open-scroll');
  const filmsBox = openEl.querySelector('[data-open-films]');
  const cap = openEl.querySelector('.open-cap');
  const bar = document.querySelector('.bar');
  const M = 'assets/media/';

  const still = (id, name, len) => `<img src="${M}${id}.jpg" alt="" decoding="async"><span class="lab"><span>${name}</span><span>${len}</span></span>`;
  const ui = (hd, body) => `<p class="hd"><span>${hd[0]}</span><span>${hd[1]}</span></p>${body}`;
  const row = (k, w, v, red) => `<p class="row"><span>${k}</span><span class="bar-i"><i class="${red ? 'red' : ''}" style="--w:${w}%"></i></span><span>${v}</span></p>`;
  const T = {
    eval: ui(['Eval · ad draft', 'rubric'], row('Hook', 86, '✓') + row('Pacing', 72, '✓') + row('Brand', 91, '✓') + row('Sound', 64, '·', 1) + '<p class="ok">Ships ✓</p>'),
    log: ui(['director', 'run'], '<p class="log"><b>› brief</b> 30 s film, one take a scene\n  research  ✓ 8 refs\n  previs    ✓ 12 shots\n  takes     ✓ 36 / 36\n  cut       ✓ 0:30\n<b>› grade</b>  ships</p>'),
    curve: ui(['Agent-R1', 'reward'], '<svg viewBox="0 0 200 80" preserveAspectRatio="none"><path d="M0 74 C30 72 40 60 60 52 S100 30 120 26 S170 12 200 10" fill="none" stroke="#FF2D10" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M0 76 C40 74 70 66 100 58 S160 46 200 42" fill="none" stroke="rgba(242,240,234,.35)" stroke-width="1.5" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/></svg>'),
    steps: ui(['Ads Director', 'agent'], '<p class="chips"><span>Brief</span><span>Research</span><span class="on">Previs</span><span>Shoot</span><span>Cut</span><span>Grade</span></p>'),
    tl: ui(['Timeline', '00:00:30:00'], '<div class="tl">' + [[18, 30, 12, 26, 14], [40, 22, 38], [70, 30]].map((r, k) => '<div>' + r.map((w, i) => `<i style="flex:${w};background:${k === 0 && i === 1 ? '#FF2D10' : k === 2 ? '#3a3a3a' : '#2c2c2c'}"></i>`).join('') + '</div>').join('') + '</div>'),
    aoi: ui(['Research · AOI', 'arXiv 2603.03378'], row('AOI', 66.3, '66.3%', 1) + row('Baseline', 41.9, '41.9%')),
    quant: ui(['Quant', 'backtest'], '<p class="big">2.0</p><p>Sharpe · market-neutral</p>'),
    brief: ui(['Brief', 'chat'], '<p>“A 30-second film about a suitcase that refuses to stay home.”</p><p class="ok">→ plan · 6 scenes</p>'),
    train: ui(['Training', 'GRPO'], '<p class="big">1.5B</p><p>tool-use policy · multi-turn</p>'),
  };
  // [wall, depth from the near edge, length along the depth, across position, across size, html]
  const spec = [
    ['l', .07, .26, .12, .36, still('drivers-license', 'drivers license', '4:07')],
    ['l', .40, .22, .56, .30, T.eval],
    ['l', .11, .24, .58, .32, still('duimian', 'Across 对面', '1:02')],
    ['l', .38, .21, .12, .34, T.log],
    ['l', .68, .22, .32, .32, still('wrapper', 'Started From the Wrapper', '1:49')],
    ['r', .08, .27, .10, .36, still('dazhan-hongtu', '大展鴻圖', '3:29')],
    ['r', .41, .22, .52, .30, T.curve],
    ['r', .12, .24, .58, .32, still('from-the-start', 'From the Start', '2:50')],
    ['r', .38, .22, .14, .30, T.steps],
    ['r', .68, .22, .38, .28, T.tl],
    ['f', .10, .18, .06, .26, T.aoi],
    ['f', .30, .24, .40, .15, still('cant-wait-2028', 'Can’t Wait Till 2028', '0:32')],
    ['f', .11, .17, .68, .25, T.quant],
    ['f', .55, .20, .64, .14, still('same-song', 'Same Song', '0:52')],
    ['c', .10, .19, .08, .28, T.brief],
    ['c', .12, .16, .66, .22, T.train],
    ['c', .46, .19, .36, .26, T.tl],
  ];
  const walls = {};
  for (const w of ['l', 'r', 'f', 'c']) { walls[w] = document.createElement('div'); walls[w].className = 'open-wall ' + w; room.append(walls[w]); }
  const tiles = spec.map(([w, d, len, a, s, html], i) => {
    const t = document.createElement('div');
    t.className = 'tile' + (html.startsWith('<img') ? '' : ' ui');
    t.style.setProperty('--i', i);
    t.innerHTML = html;
    walls[w].append(t);
    return { t, w, d, len, a, s };
  });
  function layoutRoom() {
    const W = stageO.clientWidth, H = stageO.clientHeight;
    const D = parseFloat(getComputedStyle(openEl).getPropertyValue('--D')) || 2400;
    for (const { t, w, d, len, a, s } of tiles) {
      const L = len * D, A = s * (w === 'l' || w === 'r' ? H : W), across = a * (w === 'l' || w === 'r' ? H : W), near = d * D;
      if (w === 'l') Object.assign(t.style, { left: near + 'px', top: across + 'px', width: L + 'px', height: A + 'px' });
      if (w === 'r') Object.assign(t.style, { left: (D - near - L) + 'px', top: across + 'px', width: L + 'px', height: A + 'px' });
      if (w === 'f') Object.assign(t.style, { left: across + 'px', top: (D - near - L) + 'px', width: A + 'px', height: L + 'px' });
      if (w === 'c') Object.assign(t.style, { left: across + 'px', top: near + 'px', width: A + 'px', height: L + 'px' });
    }
  }
  layoutRoom();
  addEventListener('resize', layoutRoom);

  // the seven films, built from the name sheet's reel so titles and lengths live in one place
  const flights = clipBtns.map((btn, i) => {
    const id = btn.dataset.clip, img = btn.querySelector('img'), tall = +img.getAttribute('height') > +img.getAttribute('width');
    const len = btn.dataset.meta.split(' · ')[1] || '';
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ofilm';
    el.tabIndex = -1;
    el.setAttribute('aria-label', `Play ${btn.dataset.title}`);
    el.innerHTML = `<img src="${M}${id}.jpg" alt="" decoding="async"><video muted loop playsinline preload="none" poster="${M}${id}.jpg"><source src="${M}${id}-loop.mp4" type="video/mp4"></video><span class="of-lab"><span><b>${String(i + 1).padStart(2, '0')}</b>${btn.dataset.title}</span><span>${len}</span></span>`;
    el.addEventListener('click', () => { const k = films.findIndex(f => f.id === id); if (k >= 0) open(k, el); });
    filmsBox.append(el);
    return { el, v: el.querySelector('video'), lab: el.querySelector('.of-lab'), tall, side: i % 2 ? 1 : -1, title: btn.dataset.title };
  });

  // the bar goes dark while the opening fills the screen
  const barDark = () => bar.classList.toggle('dark', openEl.getBoundingClientRect().bottom > bar.offsetHeight);
  addEventListener('scroll', barDark, { passive: true });
  barDark();

  // the Poster's own entrance starts when its name sheet comes into view
  new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { hero.classList.add('go'); io.disconnect(); } }, { rootMargin: '0px 0px -20% 0px' }).observe(hero);

  if (!reduced.matches) {
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const ease = t => t * t * (3 - 2 * t);
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    const N = flights.length;
    // when each film sits in the middle (as a share of the scroll through the block), and how long the flights take
    const at = i => 0.13 + i * 0.1, IN = 0.12, OUT = 0.085, GROW = [at(N - 1) + 0.04, at(N - 1) + 0.15];
    const setPlay = (v, on) => { if (on) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); };
    let pending = false;
    function openScene() {
      pending = false;
      const r = openEl.getBoundingClientRect(), vh = innerHeight, W = stageO.clientWidth, H = stageO.clientHeight;
      if (r.bottom < 0 || r.top > vh) { flights.forEach(f => setPlay(f.v, false)); return; }
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      room.style.transform = `translateZ(${(ease(clamp(p / 0.9)) * (W < 760 ? 1100 : 1500)).toFixed(1)}px)`;
      const t1 = clamp(p / 0.12);
      copy.style.opacity = (1 - t1).toFixed(3);
      copy.style.filter = t1 > 0 ? `blur(${(t1 * 14).toFixed(1)}px)` : '';
      copy.style.scale = (1 + t1 * 0.22).toFixed(3);
      copy.querySelector('.open-cta').style.pointerEvents = t1 > 0.4 ? 'none' : '';
      scrollHint.style.opacity = clamp(1 - p * 10).toFixed(3);

      // card size in the middle: 16:9 films are wide, the two vertical ads stand tall
      const cw = Math.min(600, W * (W < 760 ? 0.8 : 0.46)), ch = cw * 9 / 16;
      const tw = Math.min(ch * 1.5 * 9 / 16, W * 0.5), th = tw * 16 / 9;
      flights.forEach((f, i) => {
        const c = at(i), last = i === N - 1;
        const ein = easeOut(clamp((p - (c - IN)) / IN));                  // 0 on the wall → 1 in the middle
        const eout = last ? 0 : ease(clamp((p - (c + 0.03)) / OUT));    // 0 in the middle → 1 past the camera
        const grow = last ? ease(clamp((p - GROW[0]) / (GROW[1] - GROW[0]))) : 0;
        const w0 = f.tall ? tw : cw, h0 = f.tall ? th : ch;
        const w = w0 + (W - w0) * grow, h = h0 + (H - h0) * grow;
        const k = 1 - ein;
        const x = f.side * k * W * 0.8, z = -k * 700 + eout * 520, ry = -f.side * k * 58, y = -k * H * 0.04;
        const op = ein <= 0 ? 0 : Math.min(1, ein * 2.2) * Math.pow(1 - eout, 2.4);
        Object.assign(f.el.style, {
          width: w.toFixed(1) + 'px', height: h.toFixed(1) + 'px',
          marginLeft: (-w / 2).toFixed(1) + 'px', marginTop: (-h / 2).toFixed(1) + 'px',
          borderRadius: (16 * (1 - grow)).toFixed(1) + 'px',
          transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`,
          opacity: op.toFixed(3), zIndex: String(10 + Math.round(eout * 10) + i),
        });
        f.lab.style.opacity = grow > 0.2 ? '0' : '';
        const live = op > 0.02;
        setPlay(f.v, live);
        const mid = ein > 0.9 && eout < 0.3;
        f.el.style.pointerEvents = mid ? 'auto' : 'none';
        f.el.tabIndex = mid ? 0 : -1;
      });
      cap.style.opacity = clamp((p - (GROW[1] - 0.03)) / 0.05).toFixed(3);
    }
    addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(openScene); } }, { passive: true });
    addEventListener('resize', openScene);
    openScene();

    // Watch the reel: glide down to where the first film sits in the middle
    openEl.querySelector('[data-open-go]').addEventListener('click', ev => {
      ev.preventDefault();
      const top = openEl.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (openEl.offsetHeight - innerHeight) * (at(0) + 0.02), behavior: 'smooth' });
    });

    // the corridor turns a little toward the cursor
    if (fine) {
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      const step = () => {
        cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
        tilt.style.transform = `rotateX(${(-cy * 3).toFixed(3)}deg) rotateY(${(cx * 5).toFixed(3)}deg)`;
        raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(step) : 0;
      };
      openEl.addEventListener('pointermove', ev => {
        tx = ev.clientX / innerWidth - 0.5; ty = ev.clientY / innerHeight - 0.5;
        if (!raf) raf = requestAnimationFrame(step);
      });
    }
  }
}
