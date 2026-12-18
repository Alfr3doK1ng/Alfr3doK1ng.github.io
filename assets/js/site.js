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

  // 10d. zoom: the word FILMS has the reel inside its letters; scrolling flies you through the I
  const zoom = document.querySelector('[data-zoom]');
  const zsvg = zoom.querySelector('.zoom-word'), zvid = zoom.querySelector('video'), zcap = zoom.querySelector('.zoom-cap');
  const zstroke = zoom.querySelector('.zoom-stroke');
  function zoomOrigin() {
    let cx = 500, cy = 200;
    try { const e = zstroke.getExtentOfChar(1); cx = e.x + e.width / 2; cy = e.y + e.height / 2; } catch (_) {}
    const w = zsvg.clientWidth, h = zsvg.clientHeight, k = Math.min(w / 1000, h / 400);
    zsvg.style.transformOrigin = `${((w - 1000 * k) / 2 + cx * k).toFixed(1)}px ${((h - 400 * k) / 2 + cy * k).toFixed(1)}px`;
  }
  zoomOrigin();
  document.fonts?.ready.then(zoomOrigin);
  addEventListener('resize', zoomOrigin);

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
    if (y < vh * 1.2) {
      const dx = Math.min(y, vh) * 0.28;
      n1.style.translate = `${dx.toFixed(1)}px 0`;
      n2.style.translate = `${(-dx).toFixed(1)}px 0`;
      heroStatement.style.opacity = Math.max(0, 1 - y / (vh * 0.45)).toFixed(3);
    }
    // c
    const pc = prog(steps, 0.8, 0.42);
    steps.style.setProperty('--sp', pc.toFixed(3));
    const on = Math.min(6, Math.floor(pc * 6.001));
    stepItems.forEach((li, i) => { li.classList.toggle('lit', i < on); li.classList.toggle('now', i === on - 1 && pc < 1); });
    // d
    const zr = zoom.getBoundingClientRect();
    const pz = Math.min(1, Math.max(0, -zr.top / Math.max(1, zr.height - vh)));
    if (zr.bottom > 0 && zr.top < vh) {
      const t = Math.min(1, Math.max(0, (pz - 0.12) / 0.74));
      zsvg.style.transform = `scale(${Math.pow(90, t * t).toFixed(3)})`;
      zstroke.style.opacity = (1 - t * 2.2).toFixed(3);
      zcap.style.opacity = (1 - pz * 7).toFixed(3);
      zvid.style.opacity = (1 - Math.max(0, (pz - 0.86) / 0.12)).toFixed(3);
    }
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
