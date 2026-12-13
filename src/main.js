import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { archSVGPath } from './core/arch.js';
import { audio } from './core/audio.js';
import { createGate } from './gate/gate.js';
import { createWorld, lineageState, TL } from './world/world.js';
import { createSalon } from './world/salon.js';
import { ERAS } from './world/eras.js';
import { CATEGORIES } from './jewels/necklace.js';
import { COLLECTION } from './jewels/pieces.js';

gsap.registerPlugin(ScrollTrigger);

/* Where appointment requests are sent. Set this to your form endpoint
   (e.g. a Formspree / Basin / your own server URL) to receive them by email. */
const FORM_ENDPOINT = '';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
document.getElementById('yr').textContent = new Date().getFullYear();

/* ---------------- shared SVG clip paths (cusped arch, objectBoundingBox) ---------------- */
{
  const defs = document.getElementById('svg-defs');
  const ns = 'http://www.w3.org/2000/svg';
  const mk = (id, d) => { const cp = document.createElementNS(ns, 'clipPath'); cp.setAttribute('id', id); cp.setAttribute('clipPathUnits', 'objectBoundingBox'); const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); cp.appendChild(p); defs.appendChild(cp); };
  mk('arch-clip', archSVGPath({ lobes: 7, depth: 0.05, spring: 0.68, rise: 0.36 }, 1, 1));
  mk('round-clip', archSVGPath({ lobes: 1, depth: 0, cusped: false, spring: 0.72, rise: 0.5 }, 1, 1));
}

/* ---------------- photo slots: show real photographs when they are added ---------------- */
$$('.photo-slot[data-photo]').forEach(slot => {
  const img = new Image();
  img.onload = () => { slot.appendChild(img); slot.classList.add('has-photo'); };
  img.alt = slot.dataset.label?.replace('Photograph: ', '') || '';
  img.src = slot.dataset.photo;
});

/* ---------------- cursor ---------------- */
const cursor = $('#cursor');
const cur = { x: innerWidth / 2, y: innerHeight / 2, rx: innerWidth / 2, ry: innerHeight / 2 };
addEventListener('pointermove', e => { cur.x = e.clientX; cur.y = e.clientY; });
gsap.ticker.add(() => {
  cur.rx += (cur.x - cur.rx) * 0.18; cur.ry += (cur.y - cur.ry) * 0.18;
  cursor.querySelector('.dot').style.transform = `translate(${cur.x}px, ${cur.y}px)`;
  cursor.querySelector('.ring').style.transform = `translate(${cur.rx}px, ${cur.ry}px)`;
  cursor.querySelector('.label').style.transform = `translate(${cur.rx}px, ${cur.ry}px) translate(-50%, -50%)`;
});
document.addEventListener('pointerover', e => {
  const h = e.target.closest('a, button, .school, label, select, input, textarea, .col-list li');
  cursor.classList.toggle('hover', !!h);
  const lab = e.target.closest('[data-cursor]');
  cursor.classList.toggle('has-label', !!lab);
  cursor.querySelector('.label').textContent = lab ? lab.dataset.cursor : '';
});

/* ---------------- text splitting ---------------- */
function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          const o = document.createElement('span'); o.className = 'ln'; o.style.display = 'inline-block'; o.style.overflow = 'hidden'; o.style.verticalAlign = 'top';
          const i = document.createElement('span'); i.textContent = w; i.style.display = 'inline-block';
          o.appendChild(i); frag.appendChild(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el);
  return $$('.ln > span', el);
}
const heroTitle = $('.hero-title .split');
heroTitle.innerHTML = [...heroTitle.textContent].map(c => `<span class="ch">${c}</span>`).join('');

/* ---------------- gate ---------------- */
const gateEl = $('#gate');
const veil = $('#veil');
const loadBar = $('#load-bar');
let world = null, salon = null, gate = null, lenis = null;
let progress = 0;
const bump = (v) => { progress = Math.max(progress, v); loadBar.style.width = (progress * 100) + '%'; };
bump(0.1);

const soundBtn = $('#sound-toggle');
soundBtn.addEventListener('click', (e) => { e.stopPropagation(); const on = soundBtn.getAttribute('aria-pressed') !== 'true'; soundBtn.setAttribute('aria-pressed', on); audio.setEnabled(on); });
addEventListener('gate:knock', () => audio.knock());
addEventListener('gate:open', () => audio.open());
addEventListener('gate:through', () => (worldReady ? worldReady.then(enterSite) : enterSite()));

let worldReady;
(async () => {
  gate = await createGate($('#gate-canvas'), {});
  bump(0.6);
  setTimeout(() => { gateEl.classList.add('ready'); if (new URLSearchParams(location.search).has('skip')) openGate(true); }, 300);
  // the rest of the house loads while the visitor stands at the gate
  worldReady = (async () => {
    world = await createWorld($('#world'));
    world.setActive(false);
    bump(0.85);
    salon = await createSalon(world.R, { section: $('#collection') });
    world.setSalon(salon);
    bump(1);
  })();
})();

function openGate(fast = false) {
  if (!gate || !gateEl.classList.contains('ready') || gateEl.classList.contains('leaving')) return;
  audio.unlock();
  gateEl.classList.add('leaving');
  gate.open({ fast });
}
$('#gate-enter').addEventListener('click', (e) => { e.stopPropagation(); openGate(); });
$('#gate-skip').addEventListener('click', (e) => { e.stopPropagation(); openGate(true); });
$('#gate-canvas').addEventListener('click', () => { if (gateEl.classList.contains('ready') && !gateEl.classList.contains('leaving')) { audio.unlock(); gateEl.classList.add('leaving'); } });
addEventListener('keydown', (e) => { if (e.key === 'Enter' && document.body.classList.contains('is-gated')) openGate(); });

function enterSite() {
  if (document.body.classList.contains('entered')) return;
  gsap.timeline()
    .to(veil, { opacity: 1, duration: 0.7, ease: 'power2.in' })
    .call(() => {
      gate.destroy();
      gateEl.remove();
      document.body.classList.remove('is-gated');
      document.body.classList.add('entered');
      window.scrollTo(0, 0);
      startSite();
    })
    .to(veil, { opacity: 0, duration: 2.2, ease: 'power2.out' }, '+=0.15')
    .call(() => audio.fadeDrone(7), null, '-=1.2');
}

/* ---------------- the site ---------------- */
function startSite() {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  world.setActive(true);
  world.setHero(0);

  // hero entrance
  gsap.to('.hero-title .ch', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out', stagger: 0.08, delay: 0.5 });
  gsap.to('.hero .reveal', { opacity: 1, y: 0, duration: 1.4, ease: 'expo.out', stagger: 0.15, delay: 1.1 });

  // nav
  ScrollTrigger.create({ start: 80, onUpdate: s => $('#nav').classList.toggle('scrolled', s.scroll() > 80) });
  $$('[data-link]').forEach(a => a.addEventListener('click', (e) => {
    e.preventDefault(); document.body.classList.remove('menu-open');
    const t = $(a.getAttribute('href'));
    lenis.scrollTo(t, { duration: 2.2, easing: x => 1 - Math.pow(1 - x, 4) });
  }));
  $('#burger').addEventListener('click', () => document.body.classList.toggle('menu-open'));

  /* scene routing: which 3D scene the fixed canvas should draw */
  const sceneSections = $$('[data-scene]');
  const route = () => {
    let best = null, area = 0;
    for (const s of sceneSections) {
      const r = s.getBoundingClientRect();
      const vis = Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top));
      if (vis > area) { area = vis; best = s; }
    }
    if (!best || area < 2) { world.setActive(false); return; }
    world.setActive(true);
    const sc = best.dataset.scene;
    if (sc === 'salon') { world.setMode('salon'); }
    else if (sc === 'hero') { world.setHero(heroP); }
    else { world.setLineage(linP); }
  };
  let heroP = 0, linP = 0;
  ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', onUpdate: s => { heroP = s.progress; } });
  ScrollTrigger.create({ trigger: '#lineage', start: 'top top', end: 'bottom bottom', onUpdate: s => { linP = s.progress; } });
  gsap.ticker.add(() => { route(); updateLineageUI(); });

  // hero fades as you leave
  gsap.to('.hero-inner', { opacity: 0, y: -60, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom 30%', scrub: true } });
  gsap.to('.hero-hint, .hero-frame', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: '30% top', scrub: true } });

  // manifesto words
  $$('#manifesto .lines').forEach((el) => {
    const words = splitWords(el);
    gsap.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.025, scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  $$('.section-head, .then-now, .sameer-text, .appt-inner > h2, .appt-firm, .manifesto-sign, .ornament-rule').forEach(el => {
    gsap.from(el, { opacity: 0, y: 40, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  $$('.sameer-text blockquote').forEach(el => { const w = splitWords(el); gsap.fromTo(w, { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.02, scrollTrigger: { trigger: el, start: 'top 85%' } }); });

  setupLineageDOM();
  if (matchMedia('(hover: none)').matches) $$('[data-touch]').forEach(el => (el.textContent = el.dataset.touch));
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  setTimeout(() => ScrollTrigger.refresh(), 1200);
  setupSchools();
  setupAtelier();
  setupCollection();
  setupForm();

  // hover tooltip from the 3D world
  const tip = $('#tooltip');
  addEventListener('world:hover', (e) => {
    const n = e.detail.name;
    const active = document.querySelector('#hero, #lineage') && (n !== null);
    tip.textContent = n || '';
    tip.classList.toggle('on', !!n && active);
    cursor.classList.toggle('hover', !!n);
  });
  gsap.ticker.add(() => { tip.style.left = cur.x + 'px'; tip.style.top = cur.y + 'px'; });
}

/* ---------------- lineage overlays ---------------- */
let eraShown = -1, focusShown = -2;
const eraEl = $('#era'), railEl = $('#rail');
function setupLineageDOM() {
  const marks = $('#rail-marks');
  ERAS.forEach((e, i) => {
    const s = document.createElement('span'); s.textContent = e.year;
    s.style.left = ((i + 0.0) / (ERAS.length - 1) * 100) + '%';
    marks.appendChild(s);
  });
  const now = document.createElement('span'); now.textContent = 'TODAY'; now.style.left = '100%'; now.style.display = 'none'; marks.appendChild(now);
}

function setEra(i) {
  const e = ERAS[i];
  const yEl = $('#era-year');
  const old = yEl.querySelector('span');
  const nu = document.createElement('span'); nu.textContent = e.year;
  yEl.appendChild(nu);
  const dir = i > eraShown ? 1 : -1;
  gsap.fromTo(nu, { yPercent: 100 * dir }, { yPercent: 0, duration: 0.9, ease: 'expo.out' });
  if (old) gsap.to(old, { yPercent: -100 * dir, duration: 0.9, ease: 'expo.out', onComplete: () => old.remove() });
  yEl.style.position = 'relative';
  [old, nu].forEach(s => s && Object.assign(s.style, { position: 'absolute', left: 0, top: 0 }));
  const body = eraEl.querySelector('.era-body');
  gsap.to(body, { opacity: 0, x: -10, duration: 0.25, onComplete: () => {
    $('#era-place').textContent = `${e.place} · ${e.year}`;
    $('#era-ruler').textContent = e.ruler;
    $('#era-title').textContent = e.title;
    $('#era-text').textContent = e.text;
    gsap.to(body, { opacity: 1, x: 0, duration: 0.7, ease: 'expo.out' });
  } });
  eraShown = i;
}

function setFocus(i) {
  const card = $('#bd-card');
  if (i < 0) { focusShown = i; return; }
  const c = CATEGORIES[i];
  gsap.to(card, { opacity: 0.0, duration: 0.2, onComplete: () => {
    $('#bd-index').textContent = `0${i + 1} / 0${CATEGORIES.length}`;
    $('#bd-title').textContent = c.title;
    $('#bd-sub').textContent = c.sub;
    $('#bd-body').textContent = c.body;
    gsap.to(card, { opacity: 1, duration: 0.6 });
  } });
  focusShown = i;
}

function updateLineageUI() {
  if (!world) return;
  const st = world.state.lin;
  const lin = $('#lineage').getBoundingClientRect();
  if (lin.bottom < 0 || lin.top > innerHeight || !st) return;
  const L = st;
  $('.lineage-head').style.opacity = L.intro;
  $('.lineage-head').style.transform = `translateY(${(1 - L.intro) * -40}px)`;
  const eraVis = L.inEras ? Math.min(1, (1 - L.intro) * 1.4) * (1 - L.lift * 3) : 0;
  eraEl.style.opacity = Math.max(0, eraVis);
  railEl.style.opacity = Math.max(0, eraVis);
  if (L.inEras && L.eraShow !== eraShown) setEra(L.eraShow);
  $('#rail-fill').style.width = (L.eraTotal * 100) + '%';
  $$('#rail-marks span').forEach((s, i) => s.classList.toggle('on', i <= L.eraShow));
  // breakdown
  $('#bd-intro').style.opacity = L.bdIntro;
  $('#bd-assemble').style.opacity = L.assemble;
  const cardOn = L.focusIdx >= 0 ? L.focusAmt : 0;
  if (L.focusIdx !== focusShown && L.focusIdx >= 0) setFocus(L.focusIdx);
  if (L.focusIdx < 0 && focusShown >= 0) focusShown = -1;
  $('#bd-card').style.visibility = cardOn > 0.02 ? 'visible' : 'hidden';
  $('#bd-card').style.opacity = cardOn > 0.02 ? Math.min(1, cardOn) : 0;
  $('#drag-hint').style.opacity = (L.explode > 0.6 && L.final < 0.2) ? 1 : 0;
  $('#bd-final').style.opacity = L.final;
}

/* ---------------- schools: tilt + draw-in ---------------- */
function setupSchools() {
  $$('.tilt').forEach(card => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.transform = `rotateY(${(x - 0.5) * 10}deg) rotateX(${(0.5 - y) * 8}deg)`;
      card.style.setProperty('--mx', `${x * 100}%`); card.style.setProperty('--my', `${y * 100}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
  const io = new IntersectionObserver((ents) => ents.forEach(en => en.isIntersecting && en.target.classList.add('in')), { threshold: 0.3 });
  $$('.school').forEach(s => io.observe(s));
  gsap.from('.school', { opacity: 0, y: 70, duration: 1.4, ease: 'expo.out', stagger: 0.15, scrollTrigger: { trigger: '.schools-grid', start: 'top 80%' } });
}

/* ---------------- atelier: draggable walk through the workshop ---------------- */
function setupAtelier() {
  const rail = $('#atelier-rail'), track = $('#atelier-track');
  rail.dataset.cursor = 'DRAG';
  let x = 0, dragOff = 0, scrollOff = 0, dragging = false, sx = 0, sDrag = 0, vel = 0, lastX = 0;
  const max = () => Math.max(0, track.scrollWidth - rail.clientWidth + innerWidth * 0.12);
  const clampT = () => Math.min(0, Math.max(-max(), scrollOff + dragOff));
  rail.addEventListener('pointerdown', e => { dragging = true; sx = e.clientX; sDrag = dragOff; lastX = e.clientX; rail.setPointerCapture(e.pointerId); cursor.classList.add('drag'); });
  rail.addEventListener('pointermove', e => { if (!dragging) return; dragOff = sDrag + (e.clientX - sx) * 1.3; vel = e.clientX - lastX; lastX = e.clientX; });
  const up = () => { if (!dragging) return; dragging = false; dragOff += vel * 12; dragOff = clampT() - scrollOff; cursor.classList.remove('drag'); };
  rail.addEventListener('pointerup', up); rail.addEventListener('pointercancel', up);
  // scrolling the page also walks the rail a little
  ScrollTrigger.create({ trigger: '#atelier', start: 'top bottom', end: 'bottom top', onUpdate: s => { scrollOff = -s.progress * max() * 0.55; } });
  gsap.ticker.add(() => { x += (clampT() - x) * 0.08; track.style.transform = `translate3d(${x}px,0,0)`; });
  // counters
  $$('.stat-n').forEach(el => {
    const end = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || '';
    const o = { v: 0 };
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => gsap.to(o, { v: end, duration: 2.4, ease: 'expo.out', onUpdate: () => { el.textContent = (dec ? o.v.toFixed(dec) : Math.round(o.v).toLocaleString('en-IN')) + suf; } }) });
  });
}

/* ---------------- collection ---------------- */
function setupCollection() {
  const list = $('#col-list');
  COLLECTION.forEach((c, i) => {
    const li = document.createElement('li'); li.textContent = c.name;
    li.addEventListener('pointerdown', e => e.stopPropagation());
    li.addEventListener('click', () => select(i));
    list.appendChild(li);
  });
  let sel = -1;
  function select(i) {
    if (i === sel) return; sel = i;
    $$('li', list).forEach((l, k) => l.classList.toggle('on', k === i));
    const c = COLLECTION[i];
    const d = $('#col-detail');
    d.classList.remove('swap'); void d.offsetWidth; d.classList.add('swap');
    setTimeout(() => {
      $('#col-period').textContent = c.period;
      $('#col-name').textContent = c.name;
      $('#col-desc').textContent = c.desc;
      $('#col-spec').innerHTML = c.spec.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    }, 300);
    salon.show(i);
  }
  ScrollTrigger.create({ trigger: '#collection', start: 'top 80%', once: true, onEnter: () => select(0) });
  $$('#collection button, #col-detail, .col-head').forEach(b => b.addEventListener('pointerdown', e => e.stopPropagation()));
  $$('#metal-seg button').forEach(b => b.addEventListener('click', () => { $$('#metal-seg button').forEach(x => x.classList.toggle('on', x === b)); salon.setMetal(b.dataset.metal); }));
  $$('#light-seg button').forEach(b => b.addEventListener('click', () => { $$('#light-seg button').forEach(x => x.classList.toggle('on', x === b)); salon.setLight(b.dataset.light); }));
  const lb = $('#loupe-btn');
  const setL = (v) => { salon.setLoupe(v); lb.classList.toggle('on', v); cursor.classList.toggle('loupe', v); };
  lb.addEventListener('click', () => setL(!salon.loupe));
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'l' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const r = $('#collection').getBoundingClientRect(); if (r.top < innerHeight / 2 && r.bottom > innerHeight / 2) setL(!salon.loupe); } });
  $('#collection').dataset.cursor = 'DRAG';
  $$('#collection .col-tools, #collection .col-list, #collection .col-detail').forEach(el => (el.dataset.cursor = ''));
}

/* ---------------- appointment form ---------------- */
function setupForm() {
  const form = $('#appt-form'), msg = $('#form-msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = true;
    $$('[required]', form).forEach(f => {
      const bad = f.type === 'checkbox' ? !f.checked : !f.value.trim() || (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.value));
      f.closest('label').classList.toggle('invalid', bad);
      if (bad) ok = false;
    });
    if (!ok) {
      msg.textContent = 'Please complete the marked fields.';
      const first = $('label.invalid', form);
      if (first) { lenis?.scrollTo(first, { offset: -140, duration: 1.2 }); setTimeout(() => first.querySelector('input,select,textarea')?.focus({ preventScroll: true }), 900); }
      return;
    }
    const data = Object.fromEntries(new FormData(form).entries());
    data.submittedAt = new Date().toISOString();
    if (FORM_ENDPOINT) {
      try {
        const res = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(res.status);
      } catch (err) {
        msg.textContent = 'Your letter could not be sent just now. Please try again in a moment.';
        return;
      }
    } else {
      const saved = JSON.parse(localStorage.getItem('virasat-requests') || '[]'); saved.push(data); localStorage.setItem('virasat-requests', JSON.stringify(saved));
    }
    form.classList.add('sealed');
    $$('input, select, textarea, button', form).forEach(f => (f.disabled = true));
    msg.innerHTML = 'Your letter is sealed.<br/>If the house can accept your commission, you will hear from us within seven days.';
  });
}
