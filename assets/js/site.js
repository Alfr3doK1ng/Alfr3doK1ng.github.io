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
