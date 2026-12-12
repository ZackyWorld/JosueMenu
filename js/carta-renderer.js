/* ==========================================================================
   Shared Dynamic 2-Page "Carta de Tragos" Renderer
   Renders the exact 1200x1700 2-page PDF menu from live menu.json data
   ========================================================================== */

(function (global) {
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const NEON_BOX_SVG = `
    <svg viewBox="0 0 286 156" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="cartaNeonBloom" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="5" result="b1"/>
          <feGaussianBlur stdDeviation="11" result="b2"/>
          <feMerge><feMergeNode in="b2"/><feMergeNode in="b1"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <g filter="url(#cartaNeonBloom)">
        <path d="M14,66 L14,18 Q14,14 18,14 L268,14 Q272,14 272,18 L272,66" stroke="#FF1E3C" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M14,90 L14,138 Q14,142 18,142 L268,142 Q272,142 272,138 L272,90" stroke="#FF1E3C" stroke-width="6.5" stroke-linecap="round"/>
      </g>
      <path d="M14,66 L14,18 Q14,14 18,14 L268,14 Q272,14 272,18 L272,66" stroke="#FFF4F6" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M14,90 L14,138 Q14,142 18,142 L268,142 Q272,142 272,138 L272,90" stroke="#FFF4F6" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`;

  const CLINKING_ICON_SVG = `
    <svg width="42" height="40" viewBox="0 0 48 46" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g stroke="#F472B6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6,16 L21,16 L13.5,27.5 Z" fill="rgba(244,114,182,0.16)"/>
        <line x1="13.5" y1="27.5" x2="13.5" y2="39"/>
        <line x1="8.5" y1="39" x2="18.5" y2="39"/>
        <path d="M27,16 L42,16 L34.5,27.5 Z" fill="rgba(255,30,60,0.18)"/>
        <line x1="34.5" y1="27.5" x2="34.5" y2="39"/>
        <line x1="29.5" y1="39" x2="39.5" y2="39"/>
      </g>
      <g stroke="#FF1E3C" stroke-width="2.1" stroke-linecap="round">
        <line x1="24" y1="4" x2="24" y2="10"/>
        <line x1="17.5" y1="6.5" x2="20.5" y2="11"/>
        <line x1="30.5" y1="6.5" x2="27.5" y2="11"/>
      </g>
    </svg>`;

  const ROCKS_ICON_SVG = `
    <svg width="24" height="23" viewBox="0 0 180 172" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M56,42 L24,18 A38,38 0 0,1 82,12 Z" stroke="#FFFFFF" stroke-width="7" stroke-linejoin="round"/>
      <path d="M40,42 L152,42 L144,142 C143,154 118,160 96,160 C74,160 49,154 48,142 Z" stroke="#FFFFFF" stroke-width="7.5" stroke-linejoin="round"/>
      <path d="M44,68 C68,60 124,60 148,68" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>
      <rect x="64" y="96" width="32" height="32" rx="6" transform="rotate(-10 64 96)" stroke="#FFFFFF" stroke-width="6"/>
      <rect x="102" y="84" width="32" height="32" rx="6" transform="rotate(14 102 84)" stroke="#FFFFFF" stroke-width="6"/>
    </svg>`;

  const MARTINI_DUO_SVG = `
    <svg class="carta-martini-duo" width="104" height="82" viewBox="0 0 160 124" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g stroke="#E2E8F0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.58">
        <polygon points="18,34 84,34 51,74"/>
        <line x1="51" y1="74" x2="51" y2="114"/>
        <ellipse cx="51" cy="116" rx="20" ry="4.5"/>
        <circle cx="51" cy="27" r="7"/>
        <path d="M55,20 Q62,10 70,13"/>
        <polygon points="86,44 146,44 116,80"/>
        <line x1="116" y1="80" x2="116" y2="116"/>
        <ellipse cx="116" cy="118" rx="18" ry="4"/>
        <circle cx="142" cy="40" r="10"/>
      </g>
    </svg>`;

  function formatPrice(curr, price) {
    const c = curr ? `<span class="curr">${esc(curr)}</span>` : '';
    return `${c}<span>${esc(price)}</span>`;
  }

  function renderHeroCard(d, curr) {
    return `
      <article class="carta-hero-card">
        <div class="carta-hero-photo"><img src="${esc(d.image)}" alt="${esc(d.name)}" /></div>
        <div class="carta-hero-body">
          <div class="carta-card-top">
            <h3 class="carta-hero-title">${esc(d.name)}</h3>
            <span class="carta-price hero">${formatPrice(curr, d.price)}</span>
          </div>
          <div class="carta-hero-div"></div>
          <p class="carta-hero-ing">${esc(d.ingredients)}</p>
        </div>
      </article>`;
  }

  function renderGridCard(d, curr, compact) {
    return `
      <article class="carta-card${compact ? ' compact' : ''}">
        <div class="carta-card-photo"><img src="${esc(d.image)}" alt="${esc(d.name)}" /></div>
        <div class="carta-card-body">
          <div class="carta-card-top">
            <h3 class="carta-card-title">${esc(d.name)}</h3>
            <span class="carta-price">${formatPrice(curr, d.price)}</span>
          </div>
          <p class="carta-card-ing">${esc(d.ingredients)}</p>
        </div>
      </article>`;
  }

  function renderTextItem(d, curr) {
    return `
      <div class="carta-text-item">
        <div class="carta-text-top">
          <span class="carta-text-name"><span class="carta-diamond">&#9670;</span> ${esc(d.name)}</span>
          <span class="carta-dots"></span>
          <span class="carta-price text">${formatPrice(curr, d.price)}</span>
        </div>
        <p class="carta-text-ing">${esc(d.ingredients)}</p>
      </div>`;
  }

  function renderCartaHTML(data) {
    const brand = data.brand || {};
    const curr = brand.currency ?? 'L.';
    const currName = brand.currencyName || (curr === '$' ? 'DÓLARES ($)' : curr === 'Q.' ? 'QUETZALES (Q.)' : 'LEMPIRAS (L.)');
    const drinks = data.drinks || [];
    const decos = data.decorations || [];

    const byCat = (cat, display) =>
      drinks.filter((d) => d.category === cat && (!display || d.display === display));

    const p1Hero = byCat('especiales', 'photo');
    const p1Text = byCat('especiales', 'text');
    const p1Tropical = byCat('tropicales', 'photo');
    const p1TropicalExtra = byCat('tropicales', 'text');

    const p2TequilaPhoto = byCat('tequila', 'photo');
    const p2TequilaText = byCat('tequila', 'text');
    const p2RonPhoto = byCat('ron', 'photo');
    const p2RonText = byCat('ron', 'text');
    const p2Barra = byCat('barra');

    const page1 = `
      <section class="carta-page carta-page-1">
        <div class="carta-inner">
          <header class="carta-masthead-p1">
            <div class="carta-masthead-left">
              <div class="carta-tragos-row">
                <span class="carta-glitch-title">TRAGOS</span>
                ${CLINKING_ICON_SVG}
              </div>
              <div class="carta-masthead-sub">${esc(brand.subtitle || 'COCTELERÍA DE BARRA · TROPICALES · FROZEN')}</div>
              <div class="carta-masthead-rule"></div>
            </div>
            <div class="carta-neon-frame">
              ${NEON_BOX_SVG}
              <div class="carta-neon-text">
                <span>CARTA</span>
                <span>DE</span>
                <span>TRAGOS</span>
              </div>
            </div>
          </header>

          <section class="carta-section">
            <div class="carta-sec-head">
              <span class="carta-sec-bar"></span>
              <h2 class="carta-sec-title">ESPECIALES DE LA BARRA</h2>
              <div class="carta-sec-line"></div>
            </div>
            <div class="carta-hero-grid">
              ${p1Hero.map((d) => renderHeroCard(d, curr)).join('')}
            </div>
            ${p1Text.length ? `<div class="carta-strip cols-2">${p1Text.map((d) => renderTextItem(d, curr)).join('')}</div>` : ''}
          </section>

          <section class="carta-section">
            <div class="carta-sec-head">
              <span class="carta-sec-bar"></span>
              <h2 class="carta-sec-title">TROPICALES &amp; FROZEN</h2>
              <div class="carta-sec-line"></div>
            </div>
            <div class="carta-grid-3">
              ${p1Tropical.map((d) => renderGridCard(d, curr, false)).join('')}
            </div>
            ${p1TropicalExtra.length ? `<div class="carta-strip cols-2">${p1TropicalExtra.map((d) => renderTextItem(d, curr)).join('')}</div>` : ''}
          </section>

          <footer class="carta-footer">
            ${MARTINI_DUO_SVG}
            <span>PRECIOS EN <strong>${esc(currName)}</strong> · FOTOS REALES DE NUESTRA BARRA</span>
            <span>PÁGINA <strong>01 / 02</strong> — CONTINÚA &rarr;</span>
          </footer>
        </div>
      </section>`;

    const page2 = `
      <section class="carta-page carta-page-2">
        <div class="carta-inner">
          <header class="carta-masthead-p2">
            <div class="carta-p2-left">
              <span class="carta-glitch-title">TRAGOS</span>
              <span class="carta-p2-dot"></span>
              <span class="carta-p2-sub">TEQUILA · RON · GINEBRA &amp; CLÁSICOS</span>
            </div>
            <div class="carta-p2-pill">CARTA DE TRAGOS · 02</div>
          </header>

          <section class="carta-section">
            <div class="carta-sec-head">
              <span class="carta-sec-bar"></span>
              <h2 class="carta-sec-title">TEQUILA &amp; REFRESCANTES</h2>
              <div class="carta-sec-line"></div>
            </div>
            <div class="carta-grid-4">
              ${p2TequilaPhoto.map((d) => renderGridCard(d, curr, true)).join('')}
            </div>
            ${p2TequilaText.length ? `<div class="carta-strip cols-2">${p2TequilaText.map((d) => renderTextItem(d, curr)).join('')}</div>` : ''}
          </section>

          <section class="carta-section">
            <div class="carta-sec-head">
              <span class="carta-sec-bar"></span>
              <h2 class="carta-sec-title">CLÁSICOS DE RON</h2>
              <div class="carta-sec-line"></div>
            </div>
            <div class="carta-grid-4">
              ${p2RonPhoto.map((d) => renderGridCard(d, curr, true)).join('')}
            </div>
            ${p2RonText.length ? `<div class="carta-strip cols-2">${p2RonText.map((d) => renderTextItem(d, curr)).join('')}</div>` : ''}
          </section>

          <section class="carta-showcase-panel">
            <div class="carta-sec-head">
              <span class="carta-sec-bar"></span>
              <h2 class="carta-sec-title">GINEBRA &amp; CLÁSICOS DE BARRA</h2>
              <div class="carta-sec-line"></div>
            </div>
            <div class="carta-strip cols-3" style="background: rgba(255,255,255,0.025); border-color: rgba(255,255,255,0.08); box-shadow: none;">
              ${p2Barra.map((d) => renderTextItem(d, curr)).join('')}
            </div>
            <div class="carta-deco-wrap">
              <div class="carta-deco-strip">
                ${decos.map((src, i) => `<div class="carta-deco-thumb"><img src="${esc(src)}" alt="Barra ${i + 1}" /></div>`).join('')}
              </div>
              <div class="carta-deco-pill">
                ${ROCKS_ICON_SVG}
                <span>COCTELERÍA PREPARADA AL MOMENTO</span>
              </div>
            </div>
          </section>

          <a class="carta-qr-band" href="https://wa.me/${esc(String(data.contact?.whatsapp || '50496109627').replace(/\D/g, ''))}">
            <div class="carta-qr-left">
              <div class="carta-qr-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                </svg>
              </div>
              <div class="carta-qr-copy">
                <span class="carta-qr-title">CONTÁCTANOS</span>
                <span class="carta-qr-person">${esc(data.contact?.contactName || 'Josue Daniel Reyes Sarabia')} <span>${esc(data.contact?.contactRole || 'Bartender Profesional')}</span></span>
                <span class="carta-qr-hint">Escanea el código QR para escribirnos directamente por WhatsApp</span>
              </div>
            </div>
            <div class="carta-qr-box">
              <img src="assets/img/qr-whatsapp.png" alt="QR WhatsApp Contáctanos" />
            </div>
          </a>

          <footer class="carta-footer">
            <span>PRECIOS EN <strong>${esc(currName)}</strong> · DISFRUTA CON RESPONSABILIDAD</span>
            <span>PÁGINA <strong>02 / 02</strong></span>
          </footer>
        </div>
      </section>`;

    return page1 + page2;
  }

  global.CartaRenderer = { renderCartaHTML };
})(window);
