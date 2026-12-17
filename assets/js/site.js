// Preprint — progressive enhancement only. The page reads fully without this file.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const canHover = matchMedia('(hover: hover) and (pointer: fine)');
const wideLayout = matchMedia('(min-width: 1000px)');

/* ------------------------------------------------------------------ *
 * 1. Contents: active section + per-section progress + running bar
 * ------------------------------------------------------------------ */
function initProgress() {
  const links = $$('[data-toc]');
  const secs = links.map((a) => document.getElementById(a.dataset.toc)).filter(Boolean);
  const pct = $('[data-toc-pct]');
  const runbar = $('.runbar');
  const runSec = $('[data-runbar-sec]');
  const runFill = $('[data-runbar-fill]');
  const titleBlock = $('.title-block');
  const stamp = $('.stamp');
  let ticking = false;

  const label = (a) => {
    const n = a.querySelector('.n').textContent.trim();
    const t = a.querySelector('.t').textContent.trim();
    return n && n !== '✉' ? (/\d/.test(n) ? `§${n} ${t}` : `${n}. ${t}`) : t;
  };

  function update() {
    ticking = false;
    const y = scrollY;
    const vh = innerHeight;
    const probe = y + vh * 0.32;
    const docH = document.documentElement.scrollHeight - vh;
    let active = -1;
    secs.forEach((s, i) => {
      const top = s.getBoundingClientRect().top + y;
      const next = secs[i + 1] ? secs[i + 1].getBoundingClientRect().top + y : document.documentElement.scrollHeight;
      const h = Math.max(1, next - top);
      const p = Math.min(1, Math.max(0, (probe - top) / h));
      const a = links[i];
      a.querySelector('.bar i').style.transform = `scaleX(${p.toFixed(3)})`;
      if (probe >= top) active = i;
      a.classList.toggle('is-done', p >= 1);
    });
    if (y >= docH - 4) active = secs.length - 1;
    links.forEach((a, i) => {
      const on = i === active;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    const total = docH > 0 ? Math.min(1, y / docH) : 0;
    if (pct) pct.textContent = Math.round(total * 100);
    if (runFill) runFill.style.transform = `scaleX(${total.toFixed(3)})`;
    if (runSec) runSec.textContent = active >= 0 ? label(links[active]) : 'Title';
    if (runbar && titleBlock) runbar.classList.toggle('is-on', titleBlock.getBoundingClientRect().bottom < 0);
    if (stamp) stamp.style.opacity = y > vh * 0.6 ? '0' : '1';
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
}

/* ------------------------------------------------------------------ *
 * 2. Citations: hover [n] to see the reference in the margin
 * ------------------------------------------------------------------ */
function initCitations() {
  const card = $('[data-cite-card]');
  const paper = $('#paper');
  if (!card || !paper) return;
  let hideT;
  let shownAt = 0;

  function show(a) {
    if (!wideLayout.matches) return;
    const id = a.getAttribute('href').slice(1);
    const ref = document.getElementById(id);
    if (!ref) return;
    clearTimeout(hideT);
    const n = ref.querySelector('.ref-n').textContent;
    card.innerHTML = `<span class="cc-n">${n} Reference</span>${ref.querySelector('.ref-b').innerHTML}`;
    const pr = paper.getBoundingClientRect();
    const ar = a.getBoundingClientRect();
    card.style.top = `${Math.round(ar.top - pr.top - 8)}px`;
    // If the citation already sits in the margin (rare), keep the card from overlapping it.
    shownAt = scrollY;
    card.classList.add('is-on');
    $$('.cite.is-hot').forEach((c) => c.classList.remove('is-hot'));
    a.classList.add('is-hot');
  }
  function hide() {
    hideT = setTimeout(() => {
      card.classList.remove('is-on');
      $$('.cite.is-hot').forEach((c) => c.classList.remove('is-hot'));
    }, 120);
  }

  $$('.cite').forEach((a) => {
    a.addEventListener('mouseenter', () => show(a));
    a.addEventListener('mouseleave', hide);
    a.addEventListener('focus', () => show(a));
    a.addEventListener('blur', hide);
    a.addEventListener('click', () => {
      const ref = document.getElementById(a.getAttribute('href').slice(1));
      if (!ref) return;
      ref.classList.remove('is-flash');
      void ref.offsetWidth;
      ref.classList.add('is-flash');
      setTimeout(() => ref.classList.remove('is-flash'), 1800);
    });
  });
  addEventListener('scroll', () => {
    if (card.classList.contains('is-on') && Math.abs(scrollY - shownAt) > 80 && !document.activeElement?.classList.contains('cite')) hide();
  }, { passive: true });
}

/* ------------------------------------------------------------------ *
 * 3. Fig. 1: the eval loop
 * ------------------------------------------------------------------ */
function initLoop() {
  const fig = $('[data-loop-fig]');
  if (!fig) return;
  const steps = $$('[data-step]', fig);
  const nodes = $$('.node', fig);
  const edges = $$('.edge', fig);
  const status = $('[data-loop-status]', fig);
  const ctrl = $('[data-loop-ctrl]', fig);
  ctrl.hidden = false;

  // Each stage lights its node and the edge(s) it hands off along.
  const OUT = { 1: ['2'], 2: ['3'], 3: ['4'], 4: ['5'], 5: ['6', '5b'], 6: ['2b'] };
  const EXTRA_NODES = { 5: ['5b'] };
  let cur = 1;
  let auto = null;
  let touched = false;

  function set(i, announce = true) {
    cur = ((i - 1 + 6) % 6) + 1;
    steps.forEach((li) => li.classList.toggle('is-on', +li.dataset.step === cur));
    steps.forEach((li) => li.querySelector('button').setAttribute('aria-pressed', String(+li.dataset.step === cur)));
    const litNodes = [String(cur), ...(EXTRA_NODES[cur] || [])];
    nodes.forEach((g) => {
      const on = litNodes.includes(g.dataset.node);
      g.classList.toggle('is-on', on);
    });
    edges.forEach((e) => {
      const on = OUT[cur].includes(e.dataset.edge);
      e.classList.toggle('is-on', on);
      const m = e.dataset.m || 'ah';
      e.setAttribute('marker-end', on ? `url(#${m}-on)` : `url(#${m})`);
    });
    if (status && announce) status.textContent = `Stage ${cur} of 6: ${steps[cur - 1].querySelector('.st-t').textContent}`;
  }
  function stopAuto() { touched = true; clearInterval(auto); auto = null; }

  steps.forEach((li) => {
    const b = li.querySelector('button');
    b.addEventListener('click', () => { stopAuto(); set(+li.dataset.step); });
    li.addEventListener('mouseenter', () => { if (canHover.matches) { stopAuto(); set(+li.dataset.step); } });
  });
  nodes.forEach((g) => {
    const n = +g.dataset.node;
    if (!n) return;
    g.addEventListener('mouseenter', () => { stopAuto(); set(n); });
    g.addEventListener('click', () => { stopAuto(); set(n); });
  });
  $('[data-loop-prev]', fig).addEventListener('click', () => { stopAuto(); set(cur - 1); });
  $('[data-loop-next]', fig).addEventListener('click', () => { stopAuto(); set(cur + 1); });
  fig.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { if (e.target.closest('[data-steps]')) { e.preventDefault(); stopAuto(); set(cur + 1); steps[cur - 1].querySelector('button').focus(); } }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { if (e.target.closest('[data-steps]')) { e.preventDefault(); stopAuto(); set(cur - 1); steps[cur - 1].querySelector('button').focus(); } }
  });

  set(1, false);
  status.textContent = 'Stage 1 of 6: Case bank';

  // Gentle auto-advance while the figure is on screen, until the reader takes over.
  if (!reduceMotion.matches && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      if (touched) return;
      if (en.isIntersecting && !auto) auto = setInterval(() => set(cur + 1, false), 2600);
      else if (!en.isIntersecting && auto) { clearInterval(auto); auto = null; }
    }, { threshold: 0.45 }).observe(fig);
  }
}

/* ------------------------------------------------------------------ *
 * 4. Silent loops: load only on hover (mouse) or when visible (touch)
 * ------------------------------------------------------------------ */
function attachLoop(host, video) {
  if (!video) return;
  const load = () => { if (!video.src) { video.src = video.dataset.src; } };
  const play = () => {
    if (reduceMotion.matches) return;
    load();
    video.play().then(() => video.classList.add('is-on')).catch(() => {});
  };
  const pause = () => { video.pause(); video.classList.remove('is-on'); };
  if (canHover.matches) {
    host.addEventListener('mouseenter', play);
    host.addEventListener('mouseleave', pause);
    host.addEventListener('focus', play);
    host.addEventListener('blur', pause);
  } else if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { en.isIntersecting ? play() : pause(); }, { threshold: 0.6 }).observe(host);
  }
}

function initLoops() {
  $$('[data-film-open]').forEach((a) => attachLoop(a, a.querySelector('video')));
  const vfx = $('[data-vfx]');
  if (vfx) {
    const v = vfx.querySelector('video');
    // The VFX clip is a before → after demo: play it once it is on screen, on any device.
    if ('IntersectionObserver' in window && !reduceMotion.matches) {
      new IntersectionObserver(([en]) => {
        if (en.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().then(() => v.classList.add('is-on')).catch(() => {}); }
        else v.pause();
      }, { threshold: 0.5 }).observe(vfx);
    }
  }
}

/* ------------------------------------------------------------------ *
 * 5. Player dialog
 * ------------------------------------------------------------------ */
function initPlayer() {
  const dlg = $('[data-player]');
  if (!dlg || typeof dlg.showModal !== 'function') return; // links still open the mp4
  const video = $('[data-player-video]', dlg);
  const els = {
    fig: $('[data-player-fig]', dlg), title: $('[data-player-title]', dlg), meta: $('[data-player-meta]', dlg),
    cap: $('[data-player-cap]', dlg), count: $('[data-player-count]', dlg),
    prevL: $('[data-prev-label]', dlg), nextL: $('[data-next-label]', dlg),
    prev: $('[data-player-prev]', dlg), next: $('[data-player-next]', dlg), close: $('[data-player-close]', dlg),
  };
  const films = $$('.film[data-film]').map((f) => ({
    el: f,
    id: f.dataset.film,
    fig: f.dataset.fig,
    title: f.dataset.title,
    kind: f.dataset.kind,
    length: f.dataset.length,
    ar: f.dataset.ar,
    picture: f.dataset.sound === 'picture',
    src: f.querySelector('[data-film-open]').getAttribute('href'),
    poster: f.querySelector('img').getAttribute('src'),
    line: f.querySelector('.line').textContent.trim(),
  }));
  let idx = 0;
  let opener = null;

  function load(i) {
    idx = (i + films.length) % films.length;
    const f = films[idx];
    const [w, h] = f.ar.split('/').map(Number);
    els.fig.textContent = `Fig. ${f.fig}`;
    els.title.textContent = f.title;
    els.meta.innerHTML = '';
    els.meta.append(`${f.kind} · ${f.length} · ${w > h ? '16:9' : '9:16'}`);
    if (f.picture) {
      const s = document.createElement('span');
      s.className = 'po'; s.textContent = 'picture only';
      els.meta.append(s);
    }
    els.cap.textContent = f.picture ? `${f.line} The file has no audio track, so it plays muted.` : f.line;
    video.style.setProperty('--ar', (w / h).toFixed(4));
    video.pause();
    video.muted = f.picture;
    video.defaultMuted = f.picture;
    video.poster = f.poster;
    video.src = f.src;
    video.setAttribute('aria-label', `${f.title}${f.picture ? ' (picture only, muted)' : ''}`);
    const p = films[(idx - 1 + films.length) % films.length];
    const n = films[(idx + 1) % films.length];
    els.prevL.textContent = p.title;
    els.nextL.textContent = n.title;
    els.prev.setAttribute('aria-label', `Previous film: ${p.title}`);
    els.next.setAttribute('aria-label', `Next film: ${n.title}`);
    els.count.textContent = `${idx + 1} / ${films.length}`;
    video.play().catch(() => {});
  }

  function open(i, from) {
    opener = from || document.activeElement;
    // Silence any hover loops while the player is up.
    $$('.film-open video').forEach((v) => { v.pause(); v.classList.remove('is-on'); });
    dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
    load(i);
    els.close.focus();
  }
  function close() { if (dlg.open) dlg.close(); }

  dlg.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    document.documentElement.style.overflow = '';
    if (opener && document.contains(opener)) opener.focus();
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  els.close.addEventListener('click', close);
  els.prev.addEventListener('click', () => load(idx - 1));
  els.next.addEventListener('click', () => load(idx + 1));

  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const f = $$('button, video[controls], a[href]', dlg).filter((el) => el.offsetParent !== null || el === video);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!dlg.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
    if (e.target !== video && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.altKey && !e.metaKey) {
      e.preventDefault(); load(idx + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });

  $$('[data-open-film]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      const i = films.findIndex((f) => f.id === a.dataset.openFilm);
      if (i < 0) return;
      e.preventDefault();
      open(i, a);
    });
  });

  films.forEach((f, i) => {
    f.el.querySelector('[data-film-open]').addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      open(i, e.currentTarget);
    });
  });
}

initProgress();
initCitations();
initLoop();
initLoops();
initPlayer();
