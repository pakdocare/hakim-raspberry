/* Hakim Raspberry Tech Solution: page interactions (plain JavaScript, no dependencies).
   The business facts (WhatsApp number, opening hours) come from the JSON block #biz-data,
   which tools/build.mjs writes from config/business.json. */
(() => {
  'use strict';

  const root = document.documentElement;
  const script = document.currentScript;
  const params = new URLSearchParams(location.search);
  const STATIC = params.has('static'); // ?static: no motion at all (screenshots, print)
  const FORCE_MOTION = root.classList.contains('force-motion'); // ?motion=full: motion even when the OS asks for less
  const FORCE_3D = params.get('3d') === 'force'; // ?3d=force: run the 3D scene even on a software renderer (checks)
  const NO_3D = params.get('3d') === 'off';
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reduceMotion = STATIC || (!FORCE_MOTION && motionQuery.matches);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  if (reduceMotion) root.classList.add('reduce-motion');

  if (STATIC) {
    const s = document.createElement('style');
    s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
    document.head.appendChild(s);
  }

  /* ---------- Sections below the hero ----------
     CSS lets the sections marked .cv skip rendering until they come near the screen, so the first paint
     stays fast. Once the page is idle they are rendered one per idle period; an in-page link (or an
     address ending in #section) renders them all first, so the jump lands exactly on its section. */
  const deferred = $$('.cv');
  const renderAll = () => deferred.forEach((s) => s.classList.add('cv-done'));
  if (STATIC || location.hash.length > 1) renderAll();
  else {
    const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 120));
    const renderNext = () => {
      const next = deferred.find((s) => !s.classList.contains('cv-done'));
      if (next) { next.classList.add('cv-done'); idle(renderNext); }
    };
    const begin = () => idle(renderNext);
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
  }
  document.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) renderAll(); }, true);

  /* ---------- Business data ---------- */
  let BIZ = { whatsapp: '', hours: [] };
  try { BIZ = JSON.parse($('#biz-data').textContent); } catch { /* the page still works with its static links */ }

  /* ---------- WhatsApp links: the build writes them; campaign tags are added here ---------- */
  const utm = ['utm_source', 'utm_medium', 'utm_campaign'].map((k) => params.get(k)).filter(Boolean);
  const refSuffix = utm.length ? `\n\n(Ref: ${utm.join(' / ')})` : '';
  const waUrl = (text) => `https://wa.me/${BIZ.whatsapp}?text=${encodeURIComponent(text + refSuffix)}`;
  const hydrateWa = (scope = document) => {
    if (!BIZ.whatsapp) return;
    $$('[data-wa]', scope).forEach((a) => { a.href = waUrl(a.dataset.wa); });
  };
  if (refSuffix) hydrateWa();

  /* ---------- Analytics hook (only calls a tag that the owner adds later) ---------- */
  function track(name, data = {}) {
    try {
      (window.dataLayer = window.dataLayer || []).push({ event: name, ...data });
      if (/^(wa_|call_|map_)/.test(name)) {
        if (typeof window.fbq === 'function') window.fbq('track', 'Contact', { content_name: name });
        if (window.ttq && typeof window.ttq.track === 'function') window.ttq.track('Contact', { content_name: name });
      }
    } catch { /* never block the click */ }
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-track]');
    if (t) track(t.dataset.track);
  });

  /* ---------- Opening hours: live status in Malaysia time (UTC+8) ---------- */
  const DAYS = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  const fmt = (hm) => {
    const [h, m] = hm.split(':').map(Number);
    const part = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${part}`;
  };
  (function openStatus() {
    const hours = BIZ.hours; // index 0 = Sunday ... 6 = Saturday; null = closed
    if (!Array.isArray(hours) || hours.length !== 7) return;
    const now = new Date();
    const myt = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
    const day = myt.getDay();
    const mins = myt.getHours() * 60 + myt.getMinutes();
    const today = hours[day];
    let text;
    let open = false;
    if (today && mins >= toMin(today[0]) && mins < toMin(today[1])) {
      open = true;
      text = `Buka sekarang · sehingga ${fmt(today[1])}`;
    } else if (today && mins < toMin(today[0])) {
      text = `Tutup sekarang · dibuka hari ini ${fmt(today[0])}`;
    } else {
      for (let i = 1; i <= 7; i++) {
        const d = (day + i) % 7;
        if (hours[d]) { text = `Tutup sekarang · dibuka ${i === 1 ? 'esok' : DAYS[d]} ${fmt(hours[d][0])}`; break; }
      }
    }
    if (text) $$('[data-open-status]').forEach((el) => { el.textContent = text; });
    $$('.status-dot').forEach((d) => d.classList.toggle('is-closed', !open));
    $$('[data-hours-day]').forEach((row) => row.classList.toggle('is-today', Number(row.dataset.hoursDay) === day));
  })();

  /* ---------- Terminal line: types the tagline ---------- */
  $$('[data-type]').forEach((el) => {
    if (reduceMotion) return;
    const text = el.textContent;
    const caret = el.parentElement.querySelector('.t-caret');
    el.textContent = '';
    if (caret) el.appendChild(caret);
    let i = 0;
    const step = () => {
      i++;
      el.textContent = text.slice(0, i);
      if (caret) el.appendChild(caret);
      if (i < text.length) setTimeout(step, 38 + Math.random() * 45);
    };
    setTimeout(step, 900);
  });

  /* ---------- Scroll-driven UI ---------- */
  const header = $('.site-header');
  const progressBar = $('.scroll-progress span');
  const fab = $('.fab-wa');
  const toTop = $('.to-top');
  const mobileBar = $('.mobile-bar');
  const hero = $('.hero');
  const process = $('[data-process]');
  const steps = process ? $$('.step', process) : [];
  let lastY = scrollY;
  let ticking = false;
  let heroProgress = 0;

  function onScroll() {
    const y = scrollY;
    const vh = innerHeight;
    const max = root.scrollHeight - vh;
    const p = max > 0 ? clamp(y / max, 0, 1) : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${p})`;
    header.classList.toggle('is-scrolled', y > 24);
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-hidden', y > lastY && y > 700 && !root.classList.contains('menu-open'));
      lastY = y;
    }
    const heroH = hero ? hero.offsetHeight : 700;
    heroProgress = clamp(y / heroH, 0, 1);
    const pastHero = y > heroH * 0.55;
    fab?.classList.toggle('is-visible', pastHero);
    mobileBar?.classList.toggle('is-visible', pastHero);
    toTop?.classList.toggle('is-visible', y > 900);
    toTop?.style.setProperty('--ring', (138.2 * (1 - p)).toFixed(1));
    if (process) {
      const r = process.getBoundingClientRect();
      const sp = reduceMotion ? 1 : clamp((vh * 0.85 - r.top) / (vh * 0.45), 0, 1);
      process.style.setProperty('--progress', sp.toFixed(3));
      steps.forEach((s, i) => s.classList.toggle('is-active', sp >= i / Math.max(1, steps.length - 1) - 0.02 && sp > 0.01));
    }
  }
  addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(() => { onScroll(); ticking = false; }); ticking = true; }
  }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();
  toTop?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));

  /* ---------- Reveal on scroll, counters and eyebrow "decode" ---------- */
  const revealEls = $$('.reveal, .reveal-scale, .reveal-wipe');
  const counters = $$('[data-count]');
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>';

  function runCounter(el) {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || '0', 10);
    if (reduceMotion) { el.textContent = target.toFixed(dec); return; }
    const dur = 1700;
    const t0 = performance.now();
    const tick = (t) => {
      const k = clamp((t - t0) / dur, 0, 1);
      const eased = 1 - Math.pow(2, -10 * k);
      el.textContent = (target * (k === 1 ? 1 : eased)).toFixed(dec);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function scramble(el) {
    const final = el.dataset.text;
    if (!final || reduceMotion) return;
    const t0 = performance.now();
    const dur = 750;
    const tick = (t) => {
      const k = clamp((t - t0) / dur, 0, 1);
      const fixed = Math.floor(final.length * k);
      let out = final.slice(0, fixed);
      for (let i = fixed; i < final.length; i++) out += final[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (k < 1) requestAnimationFrame(tick); else el.textContent = final;
    };
    requestAnimationFrame(tick);
  }
  $$('[data-scramble]').forEach((el) => {
    el.dataset.text = el.textContent;
    const label = document.createElement('span');
    label.className = 'sr-only';
    label.textContent = el.textContent;
    el.before(label);
    el.setAttribute('aria-hidden', 'true');
  });

  if (STATIC || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
    counters.forEach((c) => { c.textContent = parseFloat(c.dataset.count).toFixed(parseInt(c.dataset.decimals || '0', 10)); });
  } else {
    counters.forEach((c) => { c.textContent = (0).toFixed(parseInt(c.dataset.decimals || '0', 10)); });
    // A wipe starts fully clipped, so it never intersects itself: watch its parent instead.
    const watched = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        (watched.get(en.target) || []).forEach((el) => {
          el.classList.add('is-in');
          $$('[data-count]', el).forEach(runCounter);
          $$('[data-scramble]', el).forEach(scramble);
          if (el.matches('[data-scramble]')) scramble(el);
        });
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach((el) => {
      const target = el.classList.contains('reveal-wipe') ? el.parentElement : el;
      if (!watched.has(target)) { watched.set(target, []); io.observe(target); }
      watched.get(target).push(el);
    });
    // Pause looping decoration while it is off-screen.
    const loopIo = new IntersectionObserver((entries) => {
      entries.forEach((en) => en.target.classList.toggle('is-paused', !en.isIntersecting));
    });
    $$('[data-loop]').forEach((el) => loopIo.observe(el));
  }

  /* ---------- Scrollspy and menu links ---------- */
  const navLinks = $$('.main-nav a');
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${en.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean).forEach((s) => spy.observe(s));
  }
  // A short scan line passes over the section that a menu link jumps to.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || reduceMotion) return;
    const target = a.getAttribute('href').length > 1 ? $(a.getAttribute('href')) : null;
    if (!target || !target.matches('section')) return;
    setTimeout(() => {
      const flash = document.createElement('span');
      flash.className = 'flash-scan';
      flash.setAttribute('aria-hidden', 'true');
      target.appendChild(flash);
      setTimeout(() => flash.remove(), 1200);
    }, 450);
  });

  /* ---------- Phone menu ---------- */
  const menuToggle = $('.menu-toggle');
  const mobileNav = $('#mobile-nav');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    mobileNav.setAttribute('aria-hidden', String(!open));
    mobileNav.inert = !open;
    if (open) header.classList.remove('is-hidden');
  }
  if (menuToggle && mobileNav) {
    mobileNav.inert = true;
    menuToggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
    mobileNav.addEventListener('click', (e) => { if (e.target.closest('[data-close-menu]') || e.target === mobileNav) setMenu(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuToggle.focus(); } });
    matchMedia('(min-width: 1121px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  /* ---------- 3D tilt cards with a pointer-following glow ---------- */
  if (!reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.tilt').forEach((card) => {
      let frame = 0;
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          card.classList.add('is-tilting');
          card.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`);
          card.style.setProperty('--ry', `${((x - 0.5) * 11).toFixed(2)}deg`);
          card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        });
      });
      card.addEventListener('pointerleave', () => {
        cancelAnimationFrame(frame);
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- Popup (native <dialog>, animated open and close) ---------- */
  const modal = $('#modal');
  const modalPanel = modal ? $('.modal-panel', modal) : null;
  const modalContent = modal ? $('[data-modal-content]', modal) : null;
  const CLOSE_MS = STATIC ? 0 : 380;
  let lastFocus = null;
  let closingTimer = null;

  function openModal(fragment, variant = '') {
    if (closingTimer) { clearTimeout(closingTimer); closingTimer = null; modal.classList.remove('is-closing'); }
    if (!modal.open) lastFocus = document.activeElement;
    $$('video', modalContent).forEach((v) => v.pause());
    modal.dataset.variant = variant;
    modalContent.replaceChildren(fragment);
    hydrateWa(modalContent);
    modalPanel.scrollTop = 0;
    if (!modal.open) {
      modal.classList.remove('is-open');
      modal.showModal();
      root.classList.add('modal-open');
      modalPanel.focus({ preventScroll: true });
      requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('is-open')));
    }
  }
  function closeModal() {
    if (!modal.open || closingTimer) return;
    $$('video', modalContent).forEach((v) => v.pause());
    modal.classList.remove('is-open');
    modal.classList.add('is-closing');
    closingTimer = setTimeout(() => {
      closingTimer = null;
      modal.close();
      modal.classList.remove('is-closing');
      root.classList.remove('modal-open');
      modalContent.replaceChildren();
      modal.dataset.variant = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }, CLOSE_MS);
  }
  if (modal) {
    modalPanel.tabIndex = -1;
    modal.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });
    modal.addEventListener('cancel', (e) => { e.preventDefault(); closeModal(); });
    modal.addEventListener('close', () => {
      if (closingTimer) return;
      $$('video', modalContent).forEach((v) => v.pause());
      modal.classList.remove('is-open', 'is-closing');
      root.classList.remove('modal-open');
    });
    modal.addEventListener('click', (e) => { if (e.target.closest('[data-close-modal]')) closeModal(); });
  }
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-modal]');
    if (!trigger || !modal) return;
    const tpl = document.getElementById(`tpl-${trigger.dataset.modal}`);
    if (!tpl) return;
    e.preventDefault();
    track('modal_open', { modal: trigger.dataset.modal });
    openModal(tpl.content.cloneNode(true), trigger.dataset.modalVariant || '');
    const video = $('video', modalContent);
    if (video) {
      video.muted = false;
      const p = video.play();
      if (p && p.catch) p.catch(() => { video.muted = true; video.play().catch(() => {}); });
    }
  });

  /* ---------- Lightbox (customer gallery and the price list image) ---------- */
  const lightbox = $('#lightbox');
  if (lightbox) {
    const lbImg = $('[data-lightbox-img]', lightbox);
    const lbCap = $('[data-lightbox-cap]', lightbox);
    const lbCount = $('[data-lightbox-count]', lightbox);
    let set = [];
    let index = 0;
    let lbClosing = null;
    let lbReturn = null;
    const show = (i, animate) => {
      index = (i + set.length) % set.length;
      const item = set[index];
      const apply = () => {
        lbImg.src = item.src;
        lbImg.alt = item.alt;
        if (item.w) { lbImg.width = item.w; lbImg.height = item.h; }
        lbCap.textContent = item.cap;
        lbCount.textContent = set.length > 1 ? `${index + 1} / ${set.length}` : '';
        lbImg.classList.remove('is-switching');
      };
      if (animate && !reduceMotion) { lbImg.classList.add('is-switching'); setTimeout(apply, 200); } else apply();
    };
    const open = (items, i, trigger) => {
      if (lbClosing) { clearTimeout(lbClosing); lbClosing = null; lightbox.classList.remove('is-closing'); }
      set = items;
      lbReturn = trigger;
      lightbox.classList.toggle('is-single', items.length < 2);
      show(i, false);
      if (!lightbox.open) { lightbox.showModal(); root.classList.add('modal-open'); }
      requestAnimationFrame(() => requestAnimationFrame(() => lightbox.classList.add('is-open')));
    };
    const close = () => {
      if (!lightbox.open || lbClosing) return;
      lightbox.classList.remove('is-open');
      lightbox.classList.add('is-closing');
      lbClosing = setTimeout(() => {
        lbClosing = null;
        lightbox.close();
        lightbox.classList.remove('is-closing');
        root.classList.remove('modal-open');
        if (lbReturn && lbReturn.focus) lbReturn.focus({ preventScroll: true });
      }, CLOSE_MS);
    };
    const itemFrom = (b) => {
      const img = $('img', b);
      return { src: b.dataset.full, alt: img ? img.alt : '', cap: b.dataset.cap || '', w: Number(b.dataset.w) || 0, h: Number(b.dataset.h) || 0 };
    };
    const galleryItems = $$('[data-gallery] .gallery-item');
    const photos = galleryItems.map(itemFrom);
    galleryItems.forEach((b, i) => b.addEventListener('click', () => { track('gallery_open'); open(photos, i, b); }));
    $$('[data-lightbox-single]').forEach((b) => b.addEventListener('click', () => { track('pricelist_open'); open([itemFrom(b)], 0, b); }));
    lightbox.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    lightbox.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-lightbox]')) close();
      else if (e.target.closest('[data-lb-prev]')) show(index - 1, true);
      else if (e.target.closest('[data-lb-next]')) show(index + 1, true);
    });
    lightbox.addEventListener('close', () => {
      if (lbClosing) return;
      lightbox.classList.remove('is-open', 'is-closing');
      root.classList.remove('modal-open');
    });
    lightbox.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (set.length > 1 && e.key === 'ArrowLeft') show(index - 1, true);
      if (set.length > 1 && e.key === 'ArrowRight') show(index + 1, true);
    });
    let touchX = null;
    lightbox.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    lightbox.addEventListener('touchend', (e) => {
      if (touchX === null || set.length < 2) return;
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1), true);
      touchX = null;
    });
  }

  /* ---------- Reviews carousel ---------- */
  $$('[data-carousel]').forEach((car) => {
    const track = $('.carousel-track', car);
    const prev = $('[data-prev]', car);
    const next = $('[data-next]', car);
    const stepW = () => { const c = $('.review-card', track); return c ? c.getBoundingClientRect().width + 18 : 300; };
    const update = () => {
      prev.disabled = track.scrollLeft < 8;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -stepW(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: stepW(), behavior: reduceMotion ? 'auto' : 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update, { passive: true });
    update();
    let down = false;
    let sx = 0;
    let sl = 0;
    let moved = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
      if (moved) track.scrollLeft = sl - dx;
    });
    addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (moved) {
        track.classList.remove('is-dragging');
        const w = stepW();
        track.scrollTo({ left: Math.round(track.scrollLeft / w) * w, behavior: 'smooth' });
      }
    });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
    });
  });

  /* ---------- FAQ accordion (one answer open at a time) ---------- */
  const faqItems = $$('.faq-item');
  function faqSet(d, open) {
    const body = $('.faq-a', d);
    d.classList.toggle('is-open', open);
    if (reduceMotion || !body.animate) { d.open = open; return; }
    if (open) {
      d.open = true;
      body.animate([{ height: '0px', opacity: 0 }, { height: `${body.scrollHeight}px`, opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
    } else {
      const anim = body.animate([{ height: `${body.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' });
      anim.onfinish = () => { if (!d.classList.contains('is-open')) d.open = false; };
    }
  }
  faqItems.forEach((d) => {
    if (d.open) d.classList.add('is-open');
    $('summary', d).addEventListener('click', (e) => {
      e.preventDefault();
      const willOpen = !d.classList.contains('is-open');
      if (willOpen) faqItems.forEach((o) => { if (o !== d && o.classList.contains('is-open')) faqSet(o, false); });
      faqSet(d, willOpen);
      if (willOpen) track('faq_open', { q: $('summary', d).textContent.trim() });
    });
  });

  /* ---------- Map: Google Maps loads only when the visitor asks for it ---------- */
  $$('[data-map]').forEach((box) => {
    const btn = $('[data-map-load]', box);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = box.dataset.src;
      frame.title = box.dataset.title || 'Peta';
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.allowFullscreen = true;
      box.appendChild(frame);
      $('.map-facade', box)?.remove();
      track('map_load');
    });
  });

  /* ---------- Footer year ---------- */
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Hero 3D scene (loaded after the page has painted) ---------- */
  const stage = $('[data-hero-stage]');
  if (stage) {
    const setStatic = (reason) => { stage.dataset.state = 'static'; stage.dataset.reason = reason; };
    const lowPower = () => {
      const c = navigator.connection;
      if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return true;
      if (navigator.deviceMemory && navigator.deviceMemory < 4) return true;
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) return true;
      return false;
    };
    // 'ok', 'none' (no WebGL 2) or 'software' (drawn by the CPU, e.g. SwiftShader: too slow for the scene).
    const webgl2 = () => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: !FORCE_3D });
        if (!gl) return 'none';
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        return !FORCE_3D && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) ? 'software' : 'ok';
      } catch { return 'none'; }
    };
    let controller = null;
    let gl = '';
    const start3d = () => {
      if (!stage.isConnected) return;
      stage.dataset.state = 'loading';
      const threeUrl = new URL(script.dataset.three, location.href).href;
      const sceneUrl = new URL(script.dataset.hero3d, location.href).href;
      Promise.all([import(threeUrl), import(sceneUrl)])
        .then(([, mod]) => {
          controller = mod.start(stage, {
            force: FORCE_3D,
            logoUrl: stage.dataset.logo,
            scrollProgress: () => heroProgress,
            onFallback: (reason) => setStatic(reason),
          });
          if (!controller.ok) setStatic(controller.reason);
        })
        .catch(() => setStatic('load-failed'));
    };
    if (STATIC || NO_3D) setStatic('off');
    else if (reduceMotion && !FORCE_3D) setStatic('reduced-motion');
    else if (!FORCE_3D && lowPower()) setStatic('low-power');
    else if ((gl = webgl2()) !== 'ok') setStatic(gl === 'software' ? 'software-webgl' : 'no-webgl');
    else {
      const whenIdle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 300));
      const whenNear = (fn) => {
        if (!('IntersectionObserver' in window)) { fn(); return; }
        const io = new IntersectionObserver((entries) => {
          if (entries.some((en) => en.isIntersecting)) { io.disconnect(); fn(); }
        }, { rootMargin: '200px 0px' });
        io.observe(stage);
      };
      const go = () => whenNear(() => whenIdle(start3d));
      if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
      if (!FORCE_3D) {
        motionQuery.addEventListener('change', (e) => {
          if (e.matches && !FORCE_MOTION && controller) { controller.stop('reduced-motion'); setStatic('reduced-motion'); }
        });
      }
    }
  }
})();
