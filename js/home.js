/* ==========================================================================
   CARTA DE TRAGOS — PUBLIC HOME INTERACTIONS & MOTION v15 ENGINE
   Powered by Motion (Framer Motion WAAPI/Spring) + Shared-Element FLIP Morph
   ========================================================================== */

(function () {
  const LOCAL_OVERRIDE_KEY = 'josuemenu_live_draft_v1';
  const M = window.MotionLib || null;
  const EASE_OUT = [0.23, 1, 0.32, 1];
  const EASE_DRAW = [0.645, 0.045, 0.355, 1];

  let menuData = null;
  let activeCategory = 'all';
  let searchQuery = '';

  const preloadedUrls = new Set();
  let revealCleanups = [];
  let gliderAnim = null;

  function prefersReduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function useMotion() {
    return Boolean(M) && !prefersReduced();
  }
  function isFinePointer() {
    return window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function stopAnim(anim) {
    if (!anim) return;
    try {
      if (typeof anim.stop === 'function') anim.stop();
      else if (typeof anim.cancel === 'function') anim.cancel();
    } catch {}
  }

  function preloadImage(url) {
    if (!url || preloadedUrls.has(url)) return;
    preloadedUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }

  async function loadMenuData() {
    let remote = null;
    try {
      const res = await fetch('./data/menu.json?t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) remote = await res.json();
    } catch {
      // Fallback when opened locally via file://
    }
    const base = remote || window.DEFAULT_MENU_DATA;
    try {
      const localRaw = localStorage.getItem(LOCAL_OVERRIDE_KEY);
      if (localRaw) {
        const localObj = JSON.parse(localRaw);
        if (localObj && Array.isArray(localObj.drinks) && localObj.drinks.length) {
          const baseById = Object.fromEntries((base.drinks || []).map((d) => [d.id, d]));
          localObj.drinks = localObj.drinks.map((d) => ({
            ...d,
            fullImage: d.fullImage || baseById[d.id]?.fullImage || (d.image ? `assets/img/full/${d.id}.jpg` : ''),
          }));
          return localObj;
        }
      }
    } catch {}
    return base;
  }

  function formatPrice(curr, val) {
    const c = curr ? `<span class="curr">${esc(curr)}</span>` : '';
    return `${c}${esc(val)}`;
  }

  /* ================= STICKY NAV & SCROLL EFFECTS ================= */
  const siteNav = document.getElementById('siteNav');
  window.addEventListener('scroll', () => {
    siteNav.classList.toggle('scrolled', window.scrollY > 24);
  }, { passive: true });

  function initScrollEffects() {
    if (!useMotion()) return;

    // 1. Hairline scroll progress bar (composite-only scaleX)
    const bar = document.getElementById('scrollProgressBar');
    if (bar) {
      M.scroll(M.animate(bar, { scaleX: [0, 1] }, { ease: 'linear' }));
    }

    // 2. Subtle atmospheric parallax on vector botanical leaves (preserving base flips/rotations)
    const parallaxSpecs = [
      { sel: '.deco-hero-tl', target: '.hero', from: 'translate3d(0, 0px, 0)', to: 'translate3d(0, 34px, 0)' },
      { sel: '.deco-hero-br', target: '.hero', from: 'translate3d(0, 0px, 0)', to: 'translate3d(0, -28px, 0)' },
      { sel: '.deco-menu-r1', target: '.menu-section', from: 'translate3d(0, -26px, 0)', to: 'translate3d(0, 36px, 0)' },
      { sel: '.deco-menu-l1', target: '.menu-section', from: 'translate3d(0, 32px, 0) scaleX(-1) rotate(-8deg)', to: 'translate3d(0, -32px, 0) scaleX(-1) rotate(-8deg)' },
      { sel: '.deco-menu-r2', target: '.menu-section', from: 'translate3d(0, -22px, 0) rotate(10deg)', to: 'translate3d(0, 30px, 0) rotate(10deg)' },
      { sel: '.deco-gallery-l', target: '.gallery-section', from: 'translate3d(0, 22px, 0) scaleX(-1)', to: 'translate3d(0, -24px, 0) scaleX(-1)' },
      { sel: '.deco-contact-bl', target: '.contact-section', from: 'translate3d(0, -18px, 0) scaleY(-1)', to: 'translate3d(0, 26px, 0) scaleY(-1)' },
      { sel: '.deco-contact-br', target: '.contact-section', from: 'translate3d(0, 20px, 0)', to: 'translate3d(0, -24px, 0)' },
    ];

    parallaxSpecs.forEach((spec) => {
      const el = document.querySelector(spec.sel);
      const target = document.querySelector(spec.target);
      if (!el || !target) return;
      M.scroll(
        M.animate(el, { transform: [spec.from, spec.to] }, { ease: 'linear' }),
        { target, offset: ['start end', 'end start'] }
      );
    });
  }

  /* ================= HERO CHOREOGRAPHY & POINTER TILT ================= */
  function playHeroEntrance() {
    const staggerEls = Array.from(document.querySelectorAll('.enter-stagger'));
    const tiles = Array.from(document.querySelectorAll('.stage-tile'));
    const neonPaths = Array.from(document.querySelectorAll('.neon-draw-path'));

    if (!useMotion()) {
      staggerEls.forEach((el) => el.removeAttribute('data-motion'));
      tiles.forEach((el) => el.removeAttribute('data-motion'));
      return;
    }

    // Lead neon frame draws smoothly while container rises
    if (neonPaths.length) {
      M.animate(
        neonPaths,
        { strokeDashoffset: [102, 0] },
        { duration: 0.78, ease: EASE_DRAW, delay: 0.04 }
      );
    }

    // Non-uniform hero copy choreography: Lead (0ms) -> Lead paragraph (90ms) -> CTAs (155ms)
    const copySpecs = [
      { el: document.querySelector('.hero-neon-badge'), y: 18, scale: 0.96, delay: 0, dur: 0.56 },
      { el: document.getElementById('heroLead'), y: 12, scale: 1, delay: 0.09, dur: 0.48 },
      { el: document.querySelector('.hero-actions'), y: 8, scale: 1, delay: 0.155, dur: 0.44 },
      { el: document.getElementById('heroStage'), y: 0, scale: 1, delay: 0, dur: 0.01 },
    ];
    copySpecs.forEach(({ el, y, scale, delay, dur }) => {
      if (!el) return;
      el.removeAttribute('data-motion');
      if (dur <= 0.02) {
        el.style.opacity = '1';
        return;
      }
      M.animate(
        el,
        { opacity: [0, 1], y: [y, 0], scale: [scale, 1] },
        { duration: dur, delay, ease: EASE_OUT }
      ).then(() => {
        el.style.transform = '';
        el.style.opacity = '';
      });
    });

    // 4 Hero tiles enter as an organic non-uniform spring wave (no metronome!)
    if (tiles.length) {
      tiles.forEach((t) => t.removeAttribute('data-motion'));
      M.animate(
        tiles,
        { opacity: [0, 1], y: [22, 0], scale: [0.95, 1] },
        {
          type: 'spring',
          duration: 0.62,
          bounce: 0.08,
          delay: M.stagger(0.065, { startDelay: 0.11, ease: 'easeOut' }),
        }
      ).then(() => {
        tiles.forEach((t) => {
          t.style.transform = '';
          t.style.opacity = '';
        });
      });
    }
  }

  function initHeroParallax() {
    if (prefersReduced() || !isFinePointer()) return;
    const stage = document.getElementById('heroStage');
    const grid = document.getElementById('heroStageGrid');
    if (!stage || !grid) return;

    let targetX = 0, targetY = 0, curX = 0, curY = 0, raf = null;
    function tick() {
      curX += (targetX - curX) * 0.055;
      curY += (targetY - curY) * 0.055;
      grid.style.transform = `rotateY(${curX.toFixed(2)}deg) rotateX(${(-curY).toFixed(2)}deg)`;
      if (Math.abs(targetX - curX) > 0.015 || Math.abs(targetY - curY) > 0.015) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = null;
      }
    }
    stage.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = nx * 2.8;
      targetY = ny * 2.2;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    stage.addEventListener('pointerleave', () => {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }

  /* ================= HERO SIGNATURE 4-TILE STAGE ================= */
  function renderHeroStage(data) {
    const grid = document.getElementById('heroStageGrid');
    const curr = data.brand?.currency ?? 'L.';
    const picks = ['mother-fucker', 'espresso-martini', 'pina-colada', 'hurricane']
      .map((id) => data.drinks.find((d) => d.id === id))
      .filter(Boolean);

    grid.innerHTML = picks.map((d) => `
      <button type="button" class="stage-tile" data-motion="pending" data-drink-id="${esc(d.id)}" aria-label="Ver foto completa de ${esc(d.name)}">
        <img src="${esc(d.image)}" alt="${esc(d.name)}" />
        <span class="stage-meta">
          <span class="stage-name">${esc(d.name)}</span>
          <span class="stage-price">${formatPrice(curr, d.price)}</span>
        </span>
      </button>
    `).join('');

    grid.querySelectorAll('.stage-tile').forEach((btn) => {
      const drink = data.drinks.find((x) => x.id === btn.dataset.drinkId);
      const fullSrc = drink?.fullImage || (drink?.image ? `assets/img/full/${drink.id}.jpg` : '');
      const warm = () => preloadImage(fullSrc);
      btn.addEventListener('pointerenter', warm, { passive: true });
      btn.addEventListener('focus', warm, { passive: true });
      btn.addEventListener('touchstart', warm, { passive: true });
      btn.addEventListener('click', () => openDrinkLightbox(btn.dataset.drinkId, btn));
    });
  }

  /* ================= CATEGORY FILTER TABS + SPRING GLIDER ================= */
  function renderFilterTabs(data) {
    const container = document.getElementById('filterTabs');
    const shortLabels = {
      especiales: 'Especiales',
      tropicales: 'Tropicales & Frozen',
      tequila: 'Tequila',
      ron: 'Ron',
      barra: 'Ginebra & Barra',
    };
    const tabs = [{ id: 'all', label: 'Todos', count: data.drinks.length }].concat(
      data.categories.map((c) => ({
        id: c.id,
        label: shortLabels[c.id] || c.label,
        count: data.drinks.filter((d) => d.category === c.id).length,
      }))
    );

    container.querySelectorAll('.filter-tab').forEach((el) => el.remove());
    tabs.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'filter-tab' + (t.id === activeCategory ? ' active' : '');
      btn.dataset.cat = t.id;
      btn.setAttribute('aria-selected', t.id === activeCategory ? 'true' : 'false');
      btn.innerHTML = `${esc(t.label)}<span class="tab-count">${t.count}</span>`;
      btn.addEventListener('click', () => {
        if (activeCategory === t.id) return;
        activeCategory = t.id;
        updateTabGlider(true);
        renderCatalog('tab');
      });
      container.appendChild(btn);
    });

    requestAnimationFrame(() => updateTabGlider(false));
    window.addEventListener('resize', () => updateTabGlider(false));
  }

  function updateTabGlider(animateSpring) {
    const container = document.getElementById('filterTabs');
    const glider = document.getElementById('tabGlider');
    const activeBtn = container.querySelector(`.filter-tab[data-cat="${activeCategory}"]`);
    container.querySelectorAll('.filter-tab').forEach((b) => {
      const on = b.dataset.cat === activeCategory;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (!activeBtn || !glider) return;

    const targetX = activeBtn.offsetLeft;
    const targetW = activeBtn.offsetWidth;

    if (animateSpring && useMotion()) {
      stopAnim(gliderAnim);
      gliderAnim = M.animate(
        glider,
        { x: targetX, width: targetW },
        { type: 'spring', duration: 0.38, bounce: 0.14 }
      );
    } else {
      stopAnim(gliderAnim);
      glider.style.width = `${targetW}px`;
      glider.style.transform = `translateX(${targetX}px)`;
    }
  }

  /* ================= SCROLL CHOREOGRAPHY ("QUE EL MENÚ VAYA APARECIENDO") ================= */
  // Non-uniform wave gaps (shrinking increments so groups read as a fluid wave, never a metronome)
  const WAVE_DELAYS = [0, 0.055, 0.098, 0.132, 0.16, 0.182];
  const TAB_DELAYS = [0, 0.028, 0.052, 0.072, 0.088];

  function waveDelay(index, palette = WAVE_DELAYS) {
    return palette[Math.min(index, palette.length - 1)];
  }

  function clearRevealObservers() {
    revealCleanups.forEach((fn) => {
      try { fn(); } catch {}
    });
    revealCleanups = [];
  }

  function revealCatHead(head, fast = false) {
    if (!head || head.dataset.motion !== 'pending') return;
    head.removeAttribute('data-motion');
    const dot = head.querySelector('.cat-dot');
    const title = head.querySelector('.cat-title');
    const rule = head.querySelector('.cat-rule');

    if (!useMotion()) return;
    const durScale = fast ? 0.65 : 1;

    if (dot) {
      M.animate(dot, { opacity: [0, 1], scale: [0.55, 1] }, { duration: 0.28 * durScale, ease: EASE_OUT })
        .then(() => { dot.style.transform = ''; dot.style.opacity = ''; });
    }
    if (title) {
      M.animate(title, { opacity: [0, 1], y: [14, 0] }, { duration: 0.44 * durScale, ease: EASE_OUT })
        .then(() => { title.style.transform = ''; title.style.opacity = ''; });
    }
    if (rule) {
      M.animate(rule, { opacity: [0, 1], scaleX: [0, 1] }, { duration: 0.54 * durScale, delay: 0.05 * durScale, ease: EASE_OUT })
        .then(() => { rule.style.transform = ''; rule.style.opacity = ''; });
    }
  }

  function revealCardElement(el, delaySec, fast = false) {
    if (!el || el.dataset.motion !== 'pending') return;
    el.removeAttribute('data-motion');
    if (!useMotion()) return;

    const anim = M.animate(
      el,
      { opacity: [0, 1], y: [fast ? 16 : 28, 0], scale: [fast ? 0.975 : 0.96, 1] },
      fast
        ? { duration: 0.30, delay: delaySec, ease: EASE_OUT }
        : { type: 'spring', duration: 0.58, bounce: 0.08, delay: delaySec }
    );
    anim.then(() => {
      // Clear inline transform so CSS :hover & :active micro-interactions stay 100% responsive
      el.style.transform = '';
      el.style.opacity = '';
    });
  }

  function observeMenuReveals(mode = 'scroll') {
    clearRevealObservers();
    const catalog = document.getElementById('menuCatalog');
    if (!catalog) return;

    const heads = Array.from(catalog.querySelectorAll('.cat-head'));
    const cards = Array.from(catalog.querySelectorAll('.drink-card'));
    const strips = Array.from(catalog.querySelectorAll('.text-strip'));

    // Live search typing or reduced motion: appear immediately with zero stagger delay
    if (mode === 'instant' || !useMotion()) {
      [...heads, ...cards, ...strips].forEach((el) => el.removeAttribute('data-motion'));
      return;
    }

    // Tab switch: snappy wave for on-screen items, scroll reveal for anything below the fold
    if (mode === 'tab') {
      heads.forEach((h) => revealCatHead(h, true));
      let visIdx = 0;
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        if (rect.top < window.innerHeight + 60) {
          revealCardElement(card, waveDelay(visIdx++, TAB_DELAYS), true);
        } else {
          const stop = M.inView(card, () => {
            revealCardElement(card, 0, false);
          }, { margin: '0px 0px -48px 0px' });
          revealCleanups.push(stop);
        }
      });
      strips.forEach((strip) => {
        const rect = strip.getBoundingClientRect();
        if (rect.top < window.innerHeight + 60) {
          revealCardElement(strip, waveDelay(Math.min(visIdx, 3), TAB_DELAYS), true);
        } else {
          const stop = M.inView(strip, () => {
            revealCardElement(strip, 0, false);
          }, { margin: '0px 0px -48px 0px' });
          revealCleanups.push(stop);
        }
      });
      return;
    }

    // Scroll choreography: viewport-row batcher creates organic left-to-right waves as you scroll
    heads.forEach((head) => {
      const stop = M.inView(head, () => {
        revealCatHead(head, false);
      }, { margin: '0px 0px -44px 0px' });
      revealCleanups.push(stop);
    });

    let batchQueue = [];
    let batchScheduled = false;

    function flushCardBatch() {
      batchScheduled = false;
      // Sort naturally top-to-bottom, then left-to-right so every row sweeps smoothly across
      batchQueue.sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (Math.abs(ra.top - rb.top) > 24) return ra.top - rb.top;
        return ra.left - rb.left;
      });
      batchQueue.forEach((card, idx) => {
        revealCardElement(card, waveDelay(idx, WAVE_DELAYS), false);
      });
      batchQueue = [];
    }

    cards.forEach((card) => {
      const stop = M.inView(card, () => {
        if (card.dataset.motion !== 'pending') return;
        batchQueue.push(card);
        if (!batchScheduled) {
          batchScheduled = true;
          requestAnimationFrame(flushCardBatch);
        }
      }, { margin: '0px 0px -52px 0px' });
      revealCleanups.push(stop);
    });

    strips.forEach((strip) => {
      const stop = M.inView(strip, () => {
        revealCardElement(strip, 0.04, false);
      }, { margin: '0px 0px -48px 0px' });
      revealCleanups.push(stop);
    });
  }

  function initStaticSectionReveals() {
    const mosaicItems = Array.from(document.querySelectorAll('.mosaic-item'));
    const socialCards = Array.from(document.querySelectorAll('.social-card'));
    const contactForm = document.querySelector('.contact-form');

    if (!useMotion()) {
      [...mosaicItems, ...socialCards, contactForm].forEach((el) => el && el.removeAttribute('data-motion'));
      return;
    }

    const mosaicWrap = document.getElementById('decoMosaic');
    if (mosaicWrap && mosaicItems.length) {
      M.inView(mosaicWrap, () => {
        mosaicItems.forEach((el, idx) => revealCardElement(el, waveDelay(idx, WAVE_DELAYS), false));
      }, { margin: '0px 0px -60px 0px' });
    }

    const socialStack = document.querySelector('.social-contact-stack');
    if (socialStack && socialCards.length) {
      M.inView(socialStack, () => {
        socialCards.forEach((el, idx) => revealCardElement(el, waveDelay(idx, WAVE_DELAYS), false));
      }, { margin: '0px 0px -50px 0px' });
    }

    if (contactForm) {
      M.inView(contactForm, () => {
        revealCardElement(contactForm, 0.08, false);
      }, { margin: '0px 0px -50px 0px' });
    }
  }

  /* ================= RENDER INTERLEAVED MENU CATALOG ================= */
  const EXPAND_ICON_SVG = `
    <span class="photo-expand-hint" aria-hidden="true">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="15 3 21 3 21 9"/>
        <polyline points="9 21 3 21 3 15"/>
        <line x1="21" y1="3" x2="14" y2="10"/>
        <line x1="3" y1="21" x2="10" y2="14"/>
      </svg>
    </span>`;

  function renderCatalog(revealMode = 'scroll') {
    const wrap = document.getElementById('menuCatalog');
    const empty = document.getElementById('emptyState');
    const curr = menuData.brand?.currency ?? 'L.';
    const q = searchQuery.trim().toLowerCase();

    const cats = menuData.categories.filter((c) => activeCategory === 'all' || c.id === activeCategory);
    let totalMatches = 0;
    const htmlParts = [];
    const pendingAttr = revealMode === 'instant' || !useMotion() ? '' : ' data-motion="pending"';

    cats.forEach((cat) => {
      const items = menuData.drinks.filter((d) => {
        if (d.category !== cat.id) return false;
        if (!q) return true;
        return d.name.toLowerCase().includes(q) || d.ingredients.toLowerCase().includes(q);
      });
      if (!items.length) return;
      totalMatches += items.length;

      const photoItems = items.filter((d) => d.image && d.display === 'photo');
      const textItems = items.filter((d) => !d.image || d.display !== 'photo');
      const isHero = cat.id === 'especiales';
      const isThreeCol = cat.id === 'tropicales';

      let photosHtml = '';
      if (photoItems.length) {
        const gridCls = isHero ? ' hero-2col' : isThreeCol ? ' cols-3' : '';
        photosHtml = `
          <div class="photo-grid${gridCls}">
            ${photoItems.map((d) => `
              <article class="drink-card${isHero ? ' is-hero' : ''}"${pendingAttr} tabindex="0" role="button" data-drink-id="${esc(d.id)}" aria-label="Ver foto completa de ${esc(d.name)}, ${esc(curr)} ${esc(d.price)}">
                <div class="drink-photo">
                  <img src="${esc(d.image)}" alt="${esc(d.name)}" loading="lazy" />
                  ${EXPAND_ICON_SVG}
                </div>
                <div class="drink-body">
                  <div class="drink-head">
                    <h3 class="drink-name">${esc(d.name)}</h3>
                    <span class="drink-price">${formatPrice(curr, d.price)}</span>
                  </div>
                  <p class="drink-ing">${esc(d.ingredients)}</p>
                </div>
              </article>
            `).join('')}
          </div>`;
      }

      let textHtml = '';
      if (textItems.length) {
        const cols3 = cat.id === 'barra' && textItems.length >= 3;
        textHtml = `
          <div class="text-strip${cols3 ? ' cols-3' : ''}"${pendingAttr}>
            ${textItems.map((d) => `
              <div class="classic-row">
                <div class="classic-row-top">
                  <span class="classic-row-name">${esc(d.name)}</span>
                  <span class="classic-row-dots" aria-hidden="true"></span>
                  <span class="drink-price">${formatPrice(curr, d.price)}</span>
                </div>
                <p class="classic-row-ing">${esc(d.ingredients)}</p>
              </div>
            `).join('')}
          </div>`;
      }

      htmlParts.push(`
        <div class="cat-group">
          <div class="cat-head"${pendingAttr}>
            <span class="cat-dot" aria-hidden="true"></span>
            <h3 class="cat-title">${esc(cat.label)}</h3>
            <span class="cat-rule" aria-hidden="true"></span>
          </div>
          ${photosHtml}
          ${textHtml}
        </div>
      `);
    });

    wrap.innerHTML = htmlParts.join('');
    empty.hidden = totalMatches > 0;

    wrap.querySelectorAll('.drink-card').forEach((card) => {
      const drink = menuData.drinks.find((x) => x.id === card.dataset.drinkId);
      const fullSrc = drink?.fullImage || (drink?.image ? `assets/img/full/${drink.id}.jpg` : '');
      const warm = () => preloadImage(fullSrc);
      card.addEventListener('pointerenter', warm, { passive: true });
      card.addEventListener('focus', warm, { passive: true });
      card.addEventListener('touchstart', warm, { passive: true });

      const open = () => openDrinkLightbox(card.dataset.drinkId, card);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    observeMenuReveals(revealMode);
  }

  /* ================= ATMOSPHERE GALLERY (CLICKABLE WITH FLIP MORPH) ================= */
  function renderDecoMosaic(data) {
    const mosaic = document.getElementById('decoMosaic');
    const decos = data.decorations || [];
    mosaic.innerHTML = decos.map((src, i) => `
      <button type="button" class="mosaic-item" data-motion="pending" data-deco-idx="${i}" aria-label="Ampliar foto de barra ${i + 1}">
        <img src="${esc(src)}" alt="Presentación de barra ${i + 1}" loading="lazy" />
      </button>
    `).join('');

    mosaic.querySelectorAll('.mosaic-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.decoIdx);
        openGalleryLightbox(idx, btn);
      });
    });
  }

  /* ================= CONTACT SECTION ================= */
  function renderContact(data) {
    const c = data.contact || {};
    const waClean = String(c.whatsapp || '50496109627').replace(/\D/g, '');
    const contactName = c.contactName || 'Josue Daniel Reyes Sarabia';
    const contactRole = c.contactRole || 'Bartender Profesional';
    const igHandle = c.instagram || '@jreyessa';
    const igUrl = c.instagramUrl || 'https://www.instagram.com/jreyessa?dmpr=NDU5cjBnbGVvcnpx';

    const waCard = document.getElementById('waContactCard');
    const waNameEl = document.getElementById('waContactName');
    const waRoleEl = document.getElementById('waContactRole');
    if (waCard) {
      waCard.href = `https://wa.me/${waClean}`;
      waCard.setAttribute('aria-label', `Escribir por WhatsApp a ${contactName}`);
    }
    if (waNameEl) waNameEl.textContent = contactName;
    if (waRoleEl) waRoleEl.textContent = contactRole;

    const igCard = document.getElementById('igContactCard');
    const igText = document.getElementById('igHandleText');
    if (igCard) {
      igCard.href = igUrl;
      igCard.setAttribute('aria-label', `Seguir en Instagram ${igHandle}`);
    }
    if (igText) igText.textContent = igHandle;

    document.getElementById('footerBrand').textContent = data.brand?.bartender || 'CARTA DE TRAGOS';
    document.getElementById('footerCurrency').textContent = data.brand?.currencyName || 'Lempiras (L.)';

    document.querySelectorAll('.social-card').forEach((el) => el.setAttribute('data-motion', 'pending'));
    const form = document.querySelector('.contact-form');
    if (form) form.setAttribute('data-motion', 'pending');
  }

  /* ==========================================================================
     SHARED-ELEMENT FLIP SPRING LIGHTBOX + APPLE SWIPE/DRAG-TO-DISMISS
     ========================================================================== */
  const lb = document.getElementById('drinkLightbox');
  const lbBackdrop = document.getElementById('lbBackdrop');
  const lbCard = document.getElementById('lbCard');
  const lbPhotoStage = document.getElementById('lbPhotoStage');
  const lbImg = document.getElementById('lbImg');
  const lbBody = document.getElementById('lbBody');
  const lbTitle = document.getElementById('lbTitle');
  const lbPrice = document.getElementById('lbPrice');
  const lbRule = document.getElementById('lbRule');
  const lbIng = document.getElementById('lbIng');
  const lbCounter = document.getElementById('lbCounter');
  const lbPrev = document.getElementById('lbPrev');
  const lbNext = document.getElementById('lbNext');
  const lbClose = document.getElementById('lbClose');
  const lbFlyer = document.getElementById('lbFlyer');
  const lbFlyerImg = document.getElementById('lbFlyerImg');

  let lbState = 'closed'; // 'closed' | 'opening' | 'open' | 'closing'
  let lbToken = 0;
  let lbAnims = [];
  let lbMode = 'drinks'; // 'drinks' | 'gallery'
  let lbItems = [];
  let lbIndex = 0;
  let activeSourceEl = null;
  let lastTriggerEl = null;
  let lastMorphStart = null;

  function stopLbAnims() {
    lbAnims.forEach(stopAnim);
    lbAnims = [];
  }

  function setMorphSource(el) {
    if (activeSourceEl && activeSourceEl !== el) {
      activeSourceEl.classList.remove('is-morph-source');
    }
    activeSourceEl = el || null;
    if (activeSourceEl) activeSourceEl.classList.add('is-morph-source');
  }

  function clearMorphSource() {
    if (activeSourceEl) {
      activeSourceEl.classList.remove('is-morph-source');
      activeSourceEl = null;
    }
  }

  function isRectVisible(rect) {
    return (
      rect &&
      rect.width > 12 &&
      rect.height > 12 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth
    );
  }

  // Zero-distortion FLIP geometry: uniform scale + exact un-cropping clip-path
  function computeFlipPose(srcRect, dstRect, srcRadius) {
    const scaleX = srcRect.width / dstRect.width;
    const scaleY = srcRect.height / dstRect.height;
    const s = Math.max(scaleX, scaleY);
    const srcCx = srcRect.left + srcRect.width / 2;
    const srcCy = srcRect.top + srcRect.height / 2;
    const dstCx = dstRect.left + dstRect.width / 2;
    const dstCy = dstRect.top + dstRect.height / 2;
    const dx = srcCx - dstCx;
    const dy = srcCy - dstCy;

    const clipX = Math.max(0, (dstRect.width - srcRect.width / s) / 2);
    const clipY = Math.max(0, (dstRect.height - srcRect.height / s) / 2);
    const localR = Math.min(srcRadius / s, Math.min(dstRect.width, dstRect.height) / 2);

    return {
      startTransform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px) scale(${s.toFixed(4)})`,
      endTransform: 'translate3d(0px, 0px, 0px) scale(1)',
      startClip: `inset(${clipY.toFixed(1)}px ${clipX.toFixed(1)}px ${clipY.toFixed(1)}px ${clipX.toFixed(1)}px round ${localR.toFixed(1)}px)`,
      endClip: 'inset(0px 0px 0px 0px round 12px)',
    };
  }

  function waitForImageReady(imgEl, timeoutMs = 110) {
    if (imgEl.complete && imgEl.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      const onDone = () => {
        clearTimeout(timer);
        finish();
      };
      if (typeof imgEl.decode === 'function') {
        imgEl.decode().then(onDone, onDone);
      } else {
        imgEl.addEventListener('load', onDone, { once: true });
        imgEl.addEventListener('error', onDone, { once: true });
      }
    });
  }

  function getPhotographedDrinks() {
    return (menuData?.drinks || []).filter((d) => d.image && (d.fullImage || d.image));
  }

  function findSourceElForCurrentItem() {
    const item = lbItems[lbIndex];
    if (!item) return null;
    if (lbMode === 'gallery') {
      return document.querySelector(`.mosaic-item[data-deco-idx="${item.decoIdx}"]`);
    }
    // Prefer the exact element that triggered if it still matches this drink and is visible
    if (lastTriggerEl && lastTriggerEl.dataset.drinkId === item.id) {
      const r = lastTriggerEl.getBoundingClientRect();
      if (isRectVisible(r)) return lastTriggerEl;
    }
    // Otherwise check menu card first, then hero tile
    const menuCard = document.querySelector(`.drink-card[data-drink-id="${CSS.escape(item.id)}"]`);
    if (menuCard && isRectVisible(menuCard.getBoundingClientRect())) return menuCard;
    const heroTile = document.querySelector(`.stage-tile[data-drink-id="${CSS.escape(item.id)}"]`);
    if (heroTile && isRectVisible(heroTile.getBoundingClientRect())) return heroTile;
    return null;
  }

  function populateLightboxContent(item) {
    const curr = menuData.brand?.currency ?? 'L.';
    const isGallery = lbMode === 'gallery';
    lbCard.classList.toggle('is-gallery-only', isGallery);

    lbImg.onerror = () => {
      lbImg.onerror = null;
      if (item.fallbackSrc) lbImg.src = item.fallbackSrc;
    };
    lbImg.src = item.fullSrc;
    lbImg.alt = item.title;

    lbTitle.textContent = item.title;
    lbPrice.innerHTML = isGallery ? '' : formatPrice(curr, item.price);
    lbPrice.hidden = isGallery;
    lbRule.hidden = isGallery;
    lbIng.textContent = item.subtitle;

    const multi = lbItems.length > 1;
    lbPrev.hidden = !multi;
    lbNext.hidden = !multi;
    lbCounter.textContent = multi
      ? `${String(lbIndex + 1).padStart(2, '0')} / ${String(lbItems.length).padStart(2, '0')}`
      : '';

    // Preload immediate neighbors for instant Prev/Next switching
    if (multi) {
      const nextItem = lbItems[(lbIndex + 1) % lbItems.length];
      const prevItem = lbItems[(lbIndex - 1 + lbItems.length) % lbItems.length];
      if (nextItem) preloadImage(nextItem.fullSrc);
      if (prevItem) preloadImage(prevItem.fullSrc);
    }
  }

  async function openLightboxWithItems(items, index, mode, sourceEl) {
    if (!items.length) return;
    const token = ++lbToken;
    stopLbAnims();
    clearMorphSource();

    lbMode = mode;
    lbItems = items;
    lbIndex = index;
    lastTriggerEl = sourceEl || null;
    lbState = 'opening';

    const item = lbItems[lbIndex];
    const srcImg = sourceEl?.querySelector('img') || null;
    const srcRect = srcImg ? srcImg.getBoundingClientRect() : null;
    const srcRadius = sourceEl ? (parseFloat(getComputedStyle(sourceEl).borderRadius) || 14) : 14;

    populateLightboxContent(item);

    // Wait briefly so full uncropped image dimensions are known for exact FLIP geometry
    await waitForImageReady(lbImg, 120);
    if (token !== lbToken) return;

    // Make container measurable before starting flight
    lb.classList.remove('is-closing');
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    lbCard.style.transform = '';
    lbCard.style.opacity = '0';
    lbBackdrop.style.opacity = '0';
    lbBody.style.transform = '';
    lbBody.style.opacity = '0';
    lbImg.style.opacity = '0';

    const dstRect = lbImg.getBoundingClientRect();
    const canMorph = useMotion() && isRectVisible(srcRect) && dstRect.width > 24 && dstRect.height > 24;

    if (canMorph) {
      const pose = computeFlipPose(srcRect, dstRect, srcRadius);
      lastMorphStart = { ...pose, srcRadius };

      setMorphSource(sourceEl);
      lbFlyer.style.left = `${dstRect.left}px`;
      lbFlyer.style.top = `${dstRect.top}px`;
      lbFlyer.style.width = `${dstRect.width}px`;
      lbFlyer.style.height = `${dstRect.height}px`;
      lbFlyer.style.transform = pose.startTransform;
      lbFlyer.style.clipPath = pose.startClip;
      lbFlyer.style.opacity = '1';
      lbFlyerImg.src = lbImg.currentSrc || item.fullSrc;
      lbFlyerImg.alt = item.title;
      lbFlyer.classList.add('active');

      // Synchronized choreography: Lead (flying photo) + Support (scrim, card shell, typography)
      const backdropAnim = M.animate(lbBackdrop, { opacity: [0, 1] }, { duration: 0.30, ease: EASE_OUT });
      const flyerAnim = M.animate(
        lbFlyer,
        {
          transform: [pose.startTransform, pose.endTransform],
          clipPath: [pose.startClip, pose.endClip],
        },
        { type: 'spring', duration: 0.46, bounce: 0.06 }
      );
      const cardAnim = M.animate(
        lbCard,
        { opacity: [0, 1], scale: [0.955, 1] },
        { duration: 0.34, delay: 0.05, ease: EASE_OUT }
      );
      const bodyAnim = M.animate(
        lbBody,
        { opacity: [0, 1], y: [12, 0] },
        { duration: 0.34, delay: 0.11, ease: EASE_OUT }
      );
      const ruleAnim = !lbRule.hidden
        ? M.animate(lbRule, { scaleX: [0, 1] }, { duration: 0.36, delay: 0.16, ease: EASE_OUT })
        : null;

      lbAnims = [backdropAnim, flyerAnim, cardAnim, bodyAnim, ruleAnim].filter(Boolean);

      flyerAnim.then(() => {
        if (token !== lbToken || lbState !== 'opening') return;
        lbImg.style.opacity = '1';
        lbFlyer.classList.remove('active');
        lbCard.style.transform = '';
        lbCard.style.opacity = '1';
        lbBody.style.transform = '';
        lbBody.style.opacity = '1';
        lbRule.style.transform = '';
        lbState = 'open';
        lbClose.focus({ preventScroll: true });
      });
    } else {
      // Reduced motion or off-screen trigger fallback: clean centered reveal
      lastMorphStart = null;
      lbImg.style.opacity = '1';
      lbBody.style.opacity = '1';
      if (useMotion()) {
        const a1 = M.animate(lbBackdrop, { opacity: [0, 1] }, { duration: 0.24, ease: EASE_OUT });
        const a2 = M.animate(lbCard, { opacity: [0, 1], scale: [0.95, 1], y: [10, 0] }, { type: 'spring', duration: 0.36, bounce: 0.04 });
        lbAnims = [a1, a2];
        a2.then(() => {
          if (token !== lbToken) return;
          lbCard.style.transform = '';
          lbState = 'open';
          lbClose.focus({ preventScroll: true });
        });
      } else {
        lbBackdrop.style.opacity = '1';
        lbCard.style.opacity = '1';
        lbState = 'open';
        lbClose.focus({ preventScroll: true });
      }
    }
  }

  function openDrinkLightbox(drinkId, sourceEl) {
    const drinks = getPhotographedDrinks();
    const idx = drinks.findIndex((d) => d.id === drinkId);
    if (idx < 0) return;
    const items = drinks.map((d) => ({
      id: d.id,
      title: d.name,
      price: d.price,
      subtitle: d.ingredients,
      fullSrc: d.fullImage || `assets/img/full/${d.id}.jpg`,
      fallbackSrc: d.image,
    }));
    openLightboxWithItems(items, idx, 'drinks', sourceEl);
  }

  function openGalleryLightbox(decoIdx, sourceEl) {
    const decos = menuData?.decorations || [];
    if (!decos[decoIdx]) return;
    const items = decos.map((src, i) => ({
      id: `deco-${i}`,
      decoIdx: i,
      title: `Coctelería al Momento`,
      price: '',
      subtitle: `Fotografía real de nuestra barra · ${i + 1} de ${decos.length}`,
      fullSrc: src,
      fallbackSrc: src,
    }));
    openLightboxWithItems(items, decoIdx, 'gallery', sourceEl);
  }

  function closeLightbox(restoreFocus = false) {
    if (lbState === 'closed' || lbState === 'closing') return;
    const wasOpening = lbState === 'opening';
    const token = ++lbToken;
    lbState = 'closing';

    // Immediately disable pointer interception so clicks behind the closing lightbox pass right through
    lb.classList.remove('is-open');
    lb.classList.add('is-closing');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';

    const targetCard = findSourceElForCurrentItem();
    const targetImg = targetCard?.querySelector('img') || null;
    const targetRect = targetImg ? targetImg.getBoundingClientRect() : null;
    const targetRadius = targetCard ? (parseFloat(getComputedStyle(targetCard).borderRadius) || 14) : 14;

    const finishClose = () => {
      if (token !== lbToken) return;
      lbFlyer.classList.remove('active');
      lbFlyer.style.transform = '';
      lbFlyer.style.clipPath = '';
      lbCard.style.transform = '';
      lbCard.style.opacity = '0';
      lbBackdrop.style.opacity = '0';
      lbImg.style.opacity = '1';
      lb.classList.remove('is-closing');
      clearMorphSource();
      lbState = 'closed';
      if (restoreFocus && lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus({ preventScroll: true });
      }
    };

    // Case 1: Interrupted mid-open while flyer is still flying -> smoothly reverse from live position!
    if (wasOpening && useMotion() && lbFlyer.classList.contains('active') && lastMorphStart) {
      const aFly = M.animate(
        lbFlyer,
        {
          transform: lastMorphStart.startTransform,
          clipPath: lastMorphStart.startClip,
        },
        { type: 'spring', duration: 0.34, bounce: 0 }
      );
      const aBg = M.animate(lbBackdrop, { opacity: 0 }, { duration: 0.22, ease: EASE_OUT });
      const aCard = M.animate(lbCard, { opacity: 0, scale: 0.96 }, { duration: 0.18, ease: EASE_OUT });
      lbAnims = [aFly, aBg, aCard];
      aFly.then(finishClose);
      return;
    }

    stopLbAnims();

    // Case 2: Standard close or Drag-to-Dismiss release with visible destination card -> fly home!
    const livePhotoRect = lbImg.getBoundingClientRect();
    if (useMotion() && isRectVisible(targetRect) && livePhotoRect.width > 24 && livePhotoRect.height > 24) {
      setMorphSource(targetCard);
      const pose = computeFlipPose(targetRect, livePhotoRect, targetRadius);

      lbFlyer.style.left = `${livePhotoRect.left}px`;
      lbFlyer.style.top = `${livePhotoRect.top}px`;
      lbFlyer.style.width = `${livePhotoRect.width}px`;
      lbFlyer.style.height = `${livePhotoRect.height}px`;
      lbFlyer.style.transform = pose.endTransform;
      lbFlyer.style.clipPath = pose.endClip;
      lbFlyer.style.opacity = '1';
      lbFlyerImg.src = lbImg.currentSrc || lbImg.src;
      lbFlyer.classList.add('active');
      lbImg.style.opacity = '0';

      const aFly = M.animate(
        lbFlyer,
        {
          transform: [pose.endTransform, pose.startTransform],
          clipPath: [pose.endClip, pose.startClip],
        },
        { type: 'spring', duration: 0.38, bounce: 0 }
      );
      const aBg = M.animate(lbBackdrop, { opacity: 0 }, { duration: 0.24, ease: EASE_OUT });
      const aCard = M.animate(lbCard, { opacity: 0, scale: 0.95 }, { duration: 0.18, ease: EASE_OUT });
      lbAnims = [aFly, aBg, aCard];
      aFly.then(finishClose);
      return;
    }

    // Case 3: Destination card off-screen or reduced motion -> clean simultaneous fade out
    if (useMotion()) {
      const aBg = M.animate(lbBackdrop, { opacity: 0 }, { duration: 0.22, ease: EASE_OUT });
      const aCard = M.animate(lbCard, { opacity: 0, scale: 0.94, y: 18 }, { duration: 0.22, ease: EASE_OUT });
      lbAnims = [aBg, aCard];
      aCard.then(finishClose);
    } else {
      lbBackdrop.style.opacity = '0';
      lbCard.style.opacity = '0';
      setTimeout(finishClose, 180);
    }
  }

  /* Direction-Aware Prev / Next Navigation Inside Lightbox */
  async function stepLightbox(dir) {
    if (lbState !== 'open' || lbItems.length < 2) return;
    lbIndex = (lbIndex + dir + lbItems.length) % lbItems.length;
    const item = lbItems[lbIndex];

    // Keep source highlight synced to the new drink card so closing morphs directly into it!
    const nextSource = findSourceElForCurrentItem();
    setMorphSource(nextSource);

    populateLightboxContent(item);

    if (!useMotion()) return;
    await waitForImageReady(lbImg, 80);

    const shift = dir * 34;
    const aImg = M.animate(
      lbImg,
      { x: [shift, 0], opacity: [0, 1], filter: ['blur(3px)', 'blur(0px)'] },
      { duration: 0.26, ease: EASE_OUT }
    );
    const aBody = M.animate(
      lbBody,
      { x: [shift * 0.45, 0], opacity: [0.3, 1] },
      { duration: 0.24, ease: EASE_OUT }
    );
    aImg.then(() => { lbImg.style.transform = ''; lbImg.style.filter = ''; });
    aBody.then(() => { lbBody.style.transform = ''; });
  }

  /* Apple-Style 1:1 Pointer Drag-to-Dismiss & Horizontal Swipe */
  function rubberband(overshoot, dimension = 220, constant = 0.36) {
    const sign = Math.sign(overshoot);
    const abs = Math.abs(overshoot);
    return sign * ((abs * dimension * constant) / (dimension + constant * abs));
  }

  function projectMomentum(velocityPxPerSec, decel = 0.992) {
    return (velocityPxPerSec / 1000) * decel / (1 - decel);
  }

  function initLightboxGestures() {
    let pointerId = null;
    let startX = 0, startY = 0;
    let curDx = 0, curDy = 0;
    let axis = null; // 'x' | 'y' | null
    let history = [];

    lbPhotoStage.addEventListener('pointerdown', (e) => {
      if (lbState !== 'open' || pointerId !== null) return;
      if (e.target.closest('.lb-nav-btn') || e.target.closest('.lightbox-close')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      curDx = 0;
      curDy = 0;
      axis = null;
      history = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
      try { lbPhotoStage.setPointerCapture(pointerId); } catch {}
    });

    lbPhotoStage.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointerId || lbState !== 'open') return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      // 10px hysteresis before locking gesture direction
      if (!axis) {
        if (Math.hypot(dx, dy) < 10) return;
        axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
      }

      const now = performance.now();
      history.push({ t: now, x: e.clientX, y: e.clientY });
      if (history.length > 6) history.shift();

      if (axis === 'y') {
        curDy = dy >= 0 ? dy : rubberband(dy, 220, 0.35);
        const progress = Math.min(Math.max(curDy / 380, 0), 1);
        const scale = 1 - progress * 0.12;
        lbCard.style.transform = `translate3d(0px, ${curDy.toFixed(1)}px, 0px) scale(${scale.toFixed(4)})`;
        lbBackdrop.style.opacity = String(Math.max(0.18, 1 - progress * 0.78).toFixed(3));
      } else if (axis === 'x' && lbItems.length > 1) {
        curDx = dx * 0.65;
        lbImg.style.transform = `translate3d(${curDx.toFixed(1)}px, 0px, 0px)`;
      }
    });

    function endDrag(e) {
      if (e.pointerId !== pointerId) return;
      try { lbPhotoStage.releasePointerCapture(pointerId); } catch {}
      pointerId = null;

      if (!axis) return;

      // Estimate release velocity (px/s) from recent pointer history
      let vx = 0, vy = 0;
      if (history.length >= 2) {
        const first = history[0];
        const last = history[history.length - 1];
        const dt = Math.max((last.t - first.t) / 1000, 0.008);
        vx = (last.x - first.x) / dt;
        vy = (last.y - first.y) / dt;
      }

      if (axis === 'y') {
        const projectedY = curDy + projectMomentum(vy, 0.991);
        if (curDy > 110 || (curDy > 28 && projectedY > 150)) {
          closeLightbox(false);
        } else if (useMotion()) {
          M.animate(
            lbCard,
            { transform: 'translate3d(0px, 0px, 0px) scale(1)' },
            { type: 'spring', duration: 0.42, bounce: 0.16 }
          ).then(() => { lbCard.style.transform = ''; });
          M.animate(lbBackdrop, { opacity: 1 }, { duration: 0.24, ease: EASE_OUT });
        } else {
          lbCard.style.transform = '';
          lbBackdrop.style.opacity = '1';
        }
      } else if (axis === 'x' && lbItems.length > 1) {
        if (curDx < -58 || vx < -420) {
          lbImg.style.transform = '';
          stepLightbox(1);
        } else if (curDx > 58 || vx > 420) {
          lbImg.style.transform = '';
          stepLightbox(-1);
        } else if (useMotion()) {
          M.animate(lbImg, { transform: 'translate3d(0px, 0px, 0px)' }, { type: 'spring', duration: 0.34, bounce: 0.14 })
            .then(() => { lbImg.style.transform = ''; });
        } else {
          lbImg.style.transform = '';
        }
      }

      axis = null;
      curDx = 0;
      curDy = 0;
    }

    lbPhotoStage.addEventListener('pointerup', endDrag);
    lbPhotoStage.addEventListener('pointercancel', endDrag);
  }

  lbClose.addEventListener('click', () => closeLightbox(true));
  lbBackdrop.addEventListener('click', () => closeLightbox(false));
  lbPrev.addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(-1); });
  lbNext.addEventListener('click', (e) => { e.stopPropagation(); stepLightbox(1); });

  document.addEventListener('keydown', (e) => {
    if (lbState === 'closed' || lbState === 'closing') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeLightbox(true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepLightbox(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepLightbox(-1);
    }
  });

  /* ================= SEARCH & FILTERS ================= */
  const searchInput = document.getElementById('menuSearch');
  const searchClear = document.getElementById('searchClear');
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    searchClear.hidden = !searchQuery;
    renderCatalog('instant');
  });
  searchClear.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    searchClear.hidden = true;
    searchInput.focus();
    renderCatalog('tab');
  });
  document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    activeCategory = 'all';
    searchQuery = '';
    searchInput.value = '';
    searchClear.hidden = true;
    updateTabGlider(true);
    renderCatalog('tab');
  });

  /* ================= CUSTOM STYLED SELECT LIST (MOTIVO) ================= */
  const topicSelect = document.getElementById('topicSelect');
  const topicTrigger = document.getElementById('topicTrigger');
  const topicMenu = document.getElementById('topicMenu');
  const topicValueEl = document.getElementById('topicValue');
  const topicOptions = topicMenu ? Array.from(topicMenu.querySelectorAll('.cs-option')) : [];

  function setSelectOpen(open) {
    if (!topicSelect || !topicMenu || !topicTrigger) return;
    topicSelect.classList.toggle('open', open);
    topicMenu.hidden = !open;
    topicTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function chooseOption(opt) {
    if (!opt) return;
    const val = opt.dataset.value;
    topicSelect.dataset.value = val;
    topicValueEl.textContent = val;
    topicOptions.forEach((o) => {
      const sel = o === opt;
      o.classList.toggle('selected', sel);
      o.setAttribute('aria-selected', sel ? 'true' : 'false');
    });
    setSelectOpen(false);
    topicTrigger.focus();
  }

  if (topicTrigger && topicMenu) {
    topicTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      setSelectOpen(topicMenu.hidden);
    });
    topicOptions.forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        chooseOption(opt);
      });
    });
    topicTrigger.addEventListener('keydown', (e) => {
      const curIdx = topicOptions.findIndex((o) => o.classList.contains('selected'));
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (topicMenu.hidden) setSelectOpen(true);
        else chooseOption(topicOptions[(curIdx + 1) % topicOptions.length]);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (topicMenu.hidden) setSelectOpen(true);
        else chooseOption(topicOptions[(curIdx - 1 + topicOptions.length) % topicOptions.length]);
      } else if (e.key === 'Escape') {
        setSelectOpen(false);
      }
    });
    document.addEventListener('click', (e) => {
      if (!topicSelect.contains(e.target)) setSelectOpen(false);
    });
  }

  /* ================= CONTACT FORM ACTIONS ================= */
  function composeContactMessage() {
    const name = document.getElementById('cName').value.trim() || 'Cliente';
    const topic = topicSelect?.dataset.value || 'Barra para evento';
    const drinks = document.getElementById('cDrinks').value.trim();
    const msg = document.getElementById('cMsg').value.trim();
    const lines = [
      `Hola, soy *${name}*.`,
      `Motivo: *${topic}*`,
    ];
    if (drinks) lines.push(`Tragos de interés: ${drinks}`);
    if (msg) lines.push(`Mensaje: ${msg}`);
    return lines.join('\n');
  }

  let toastTimer = null;
  function showToast(message) {
    const t = document.getElementById('toast');
    t.textContent = message;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  document.getElementById('contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const msgVal = document.getElementById('cMsg').value.trim();
    if (!msgVal) {
      showToast('Escribe tu mensaje antes de enviar.');
      document.getElementById('cMsg').focus();
      return;
    }
    const text = composeContactMessage();
    const waClean = String(menuData.contact?.whatsapp || '50496109627').replace(/\D/g, '');
    window.open(`https://wa.me/${waClean}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    showToast('Abriendo WhatsApp con tu mensaje...');
  });

  document.getElementById('copyMsgBtn').addEventListener('click', () => {
    const text = composeContactMessage();
    navigator.clipboard.writeText(text).then(
      () => showToast('Mensaje copiado al portapapeles.'),
      () => showToast('No se pudo copiar automáticamente.')
    );
  });

  /* ================= BOOT ================= */
  loadMenuData().then((data) => {
    menuData = data;
    renderHeroStage(menuData);
    renderFilterTabs(menuData);
    renderCatalog('scroll');
    renderDecoMosaic(menuData);
    renderContact(menuData);
    initLightboxGestures();
    initHeroParallax();
    initScrollEffects();
    initStaticSectionReveals();
    playHeroEntrance();
  });
})();
