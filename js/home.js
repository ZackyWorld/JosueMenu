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
    // If the admin saved a local preview draft in this same browser, merge it while preserving fullImage & latest contact defaults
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
      targetX = nx * 3.0;
      targetY = ny * 2.4;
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

    grid.innerHTML = picks.map((d, idx) => `
      <button type="button" class="stage-tile" style="--tile-delay: ${110 + idx * 75}ms" data-drink-id="${esc(d.id)}" aria-label="Ver foto completa de ${esc(d.name)}">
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

  /* Render WhatsApp & Instagram Contact Cards */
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
  }

  /* Lightbox */
  const lb = document.getElementById('drinkLightbox');
  function openLightbox(drinkId) {
    const d = menuData.drinks.find((x) => x.id === drinkId);
    if (!d || (!d.fullImage && !d.image)) return;
    const curr = menuData.brand?.currency ?? 'L.';
    const fullSrc = d.fullImage || (d.image ? `assets/img/full/${d.id}.jpg` : '');
    const imgEl = document.getElementById('lbImg');
    imgEl.onerror = () => { imgEl.onerror = null; imgEl.src = d.image; };
    imgEl.src = fullSrc || d.image;
    imgEl.alt = d.name;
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

  /* Custom Styled Select List (Motivo) */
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

  /* Contact Form Actions */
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
