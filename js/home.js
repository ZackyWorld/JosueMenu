/* ==========================================================================
   CARTA DE TRAGOS — PUBLIC HOME INTERACTIONS & MOTION ENGINE
   ========================================================================== */

(function () {
  const LOCAL_OVERRIDE_KEY = 'josuemenu_live_draft_v1';
  let menuData = null;
  let activeCategory = 'all';
  let searchQuery = '';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
    // If the admin saved a local preview draft in this same browser, honor it seamlessly
    try {
      const localRaw = localStorage.getItem(LOCAL_OVERRIDE_KEY);
      if (localRaw) {
        const localObj = JSON.parse(localRaw);
        if (localObj && Array.isArray(localObj.drinks) && localObj.drinks.length) {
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

  /* Sticky Nav Glass State */
  const siteNav = document.getElementById('siteNav');
  window.addEventListener('scroll', () => {
    siteNav.classList.toggle('scrolled', window.scrollY > 24);
  }, { passive: true });

  /* Spring-like Subtle Pointer Parallax on Hero Stage (Desktop only) */
  function initHeroParallax() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    const stage = document.getElementById('heroStage');
    const grid = document.getElementById('heroStageGrid');
    if (!stage || !grid) return;

    let targetX = 0, targetY = 0, curX = 0, curY = 0, raf = null;
    function tick() {
      curX += (targetX - curX) * 0.1;
      curY += (targetY - curY) * 0.1;
      grid.style.transform = `rotateY(${curX.toFixed(2)}deg) rotateX(${(-curY).toFixed(2)}deg)`;
      if (Math.abs(targetX - curX) > 0.02 || Math.abs(targetY - curY) > 0.02) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = null;
      }
    }
    stage.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = nx * 6;
      targetY = ny * 5;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    stage.addEventListener('pointerleave', () => {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }

  /* Render Hero Signature 4-Tile Showcase */
  function renderHeroStage(data) {
    const grid = document.getElementById('heroStageGrid');
    const curr = data.brand?.currency ?? 'L.';
    const picks = ['mother-fucker', 'espresso-martini', 'pina-colada', 'hurricane']
      .map((id) => data.drinks.find((d) => d.id === id))
      .filter(Boolean);

    grid.innerHTML = picks.map((d) => `
      <button type="button" class="stage-tile" data-drink-id="${esc(d.id)}" aria-label="Ver detalles de ${esc(d.name)}">
        <img src="${esc(d.image)}" alt="${esc(d.name)}" />
        <span class="stage-meta">
          <span class="stage-name">${esc(d.name)}</span>
          <span class="stage-price">${formatPrice(curr, d.price)}</span>
        </span>
      </button>
    `).join('');

    grid.querySelectorAll('.stage-tile').forEach((btn) => {
      btn.addEventListener('click', () => openLightbox(btn.dataset.drinkId));
    });
  }

  /* Render Filter Tabs + Gliding Pill */
  function renderFilterTabs(data) {
    const container = document.getElementById('filterTabs');
    const glider = document.getElementById('tabGlider');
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
        activeCategory = t.id;
        updateTabGlider();
        renderCatalog();
      });
      container.appendChild(btn);
    });

    requestAnimationFrame(updateTabGlider);
    window.addEventListener('resize', updateTabGlider);
  }

  function updateTabGlider() {
    const container = document.getElementById('filterTabs');
    const glider = document.getElementById('tabGlider');
    const activeBtn = container.querySelector(`.filter-tab[data-cat="${activeCategory}"]`);
    container.querySelectorAll('.filter-tab').forEach((b) => {
      const on = b.dataset.cat === activeCategory;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (activeBtn && glider) {
      glider.style.width = `${activeBtn.offsetWidth}px`;
      glider.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    }
  }

  /* Scroll-triggered Stagger Reveal */
  let revealObserver = null;
  function observeReveals() {
    if (revealObserver) revealObserver.disconnect();
    const els = document.querySelectorAll('.drink-card, .classic-row');
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((el) => el.classList.add('revealed'));
      return;
    }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const idx = Number(entry.target.dataset.stagger || 0);
          entry.target.style.transitionDelay = `${Math.min(idx * 35, 220)}ms`;
          entry.target.classList.add('revealed');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

    els.forEach((el) => revealObserver.observe(el));
  }

  /* Render Interleaved Menu Catalog */
  function renderCatalog() {
    const wrap = document.getElementById('menuCatalog');
    const empty = document.getElementById('emptyState');
    const curr = menuData.brand?.currency ?? 'L.';
    const q = searchQuery.trim().toLowerCase();

    const cats = menuData.categories.filter((c) => activeCategory === 'all' || c.id === activeCategory);
    let totalMatches = 0;
    const htmlParts = [];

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
            ${photoItems.map((d, i) => `
              <article class="drink-card${isHero ? ' is-hero' : ''}" tabindex="0" role="button" data-drink-id="${esc(d.id)}" data-stagger="${i}" aria-label="Ver ${esc(d.name)}, ${esc(curr)} ${esc(d.price)}">
                <div class="drink-photo">
                  <img src="${esc(d.image)}" alt="${esc(d.name)}" loading="lazy" />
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
          <div class="text-strip${cols3 ? ' cols-3' : ''}">
            ${textItems.map((d, i) => `
              <div class="classic-row" data-stagger="${i}">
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
          <div class="cat-head">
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
      const open = () => openLightbox(card.dataset.drinkId);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    observeReveals();
  }

  /* Render Decorative Gallery */
  function renderDecoMosaic(data) {
    const mosaic = document.getElementById('decoMosaic');
    mosaic.innerHTML = (data.decorations || []).map((src, i) => `
      <div class="mosaic-item">
        <img src="${esc(src)}" alt="Presentación de barra ${i + 1}" loading="lazy" />
      </div>
    `).join('');
  }

  /* Render Contact Details */
  function renderContact(data) {
    const c = data.contact || {};
    const container = document.getElementById('contactCards');
    const waClean = String(c.whatsapp || '').replace(/\D/g, '');
    const waHref = waClean ? `https://wa.me/${waClean}` : '#contacto';
    const igHandle = (c.instagram || '@josuebar').replace(/^@/, '');

    container.innerHTML = `
      <a class="info-tile" href="${waHref}" target="_blank" rel="noopener">
        <span class="info-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          WhatsApp
        </span>
        <span class="info-value">${esc(c.phoneDisplay || '+504 0000-0000')}</span>
      </a>
      <a class="info-tile" href="https://instagram.com/${encodeURIComponent(igHandle)}" target="_blank" rel="noopener">
        <span class="info-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
          Instagram
        </span>
        <span class="info-value">${esc(c.instagram || '@josuebar')}</span>
      </a>
      <div class="info-tile">
        <span class="info-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          Horario
        </span>
        <span class="info-value">${esc(c.hours || 'Jueves a Domingo · 5:00 PM – 1:00 AM')}</span>
      </div>
      <div class="info-tile">
        <span class="info-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          Ubicación / Servicio
        </span>
        <span class="info-value">${esc(c.location || 'Servicio de barra para eventos')}</span>
      </div>
    `;

    document.getElementById('footerBrand').textContent = data.brand?.bartender || 'CARTA DE TRAGOS';
    document.getElementById('footerCurrency').textContent = data.brand?.currencyName || 'Lempiras (L.)';
  }

  /* Lightbox */
  const lb = document.getElementById('drinkLightbox');
  function openLightbox(drinkId) {
    const d = menuData.drinks.find((x) => x.id === drinkId);
    if (!d || !d.image) return;
    const curr = menuData.brand?.currency ?? 'L.';
    document.getElementById('lbImg').src = d.image;
    document.getElementById('lbImg').alt = d.name;
    document.getElementById('lbTitle').textContent = d.name;
    document.getElementById('lbPrice').innerHTML = formatPrice(curr, d.price);
    document.getElementById('lbIng').textContent = d.ingredients;
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('lbClose').focus();
  }
  function closeLightbox() {
    lb.hidden = true;
    document.body.style.overflow = '';
  }
  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbBackdrop').addEventListener('click', closeLightbox);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lb.hidden) closeLightbox();
  });

  /* Search & Contact Form */
  const searchInput = document.getElementById('menuSearch');
  const searchClear = document.getElementById('searchClear');
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    searchClear.hidden = !searchQuery;
    renderCatalog();
  });
  searchClear.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    searchClear.hidden = true;
    searchInput.focus();
    renderCatalog();
  });
  document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    activeCategory = 'all';
    searchQuery = '';
    searchInput.value = '';
    searchClear.hidden = true;
    updateTabGlider();
    renderCatalog();
  });

  function composeContactMessage() {
    const name = document.getElementById('cName').value.trim() || 'Cliente';
    const topic = document.getElementById('cTopic').value;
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
    const waClean = String(menuData.contact?.whatsapp || '').replace(/\D/g, '');
    const url = waClean
      ? `https://wa.me/${waClean}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener');
    showToast('Abriendo WhatsApp con tu mensaje...');
  });

  document.getElementById('copyMsgBtn').addEventListener('click', () => {
    const text = composeContactMessage();
    navigator.clipboard.writeText(text).then(
      () => showToast('Mensaje copiado al portapapeles.'),
      () => showToast('No se pudo copiar automáticamente.')
    );
  });

  /* Boot */
  loadMenuData().then((data) => {
    menuData = data;
    renderHeroStage(menuData);
    renderFilterTabs(menuData);
    renderCatalog();
    renderDecoMosaic(menuData);
    renderContact(menuData);
    initHeroParallax();
  });
})();
