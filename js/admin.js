/* ==========================================================================
   CARTA DE TRAGOS — PRIVATE ADMIN LOGIC
   SHA-256 Auth Gate + Live Price Editor + GitHub Pages API Sync + PDF Export
   ========================================================================== */

(function () {
  const AUTH_SALT = 'josue-menu-v1::';
  const EXPECTED_USER_HASH = '00fd58675a050e996936f38e7055fd1c040f381e25fe0bf10cba287812e44eea';
  const EXPECTED_PASS_HASH = '125fbc16e8d5f05c2e2c2f5951f4b999958f6ebd7e88f392c8a5e98f44dcee45';
  const SESSION_KEY = 'josuemenu_admin_auth_v1';
  const DRAFT_KEY = 'josuemenu_live_draft_v1';
  const GH_CFG_KEY = 'josuemenu_gh_cfg_v1';

  let menuData = null;
  let originalData = null;
  let isDirty = false;

  /* Pure-JS SHA-256 fallback (works identically over file:// and https://) */
  function sha256Fallback(ascii) {
    const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32);
    const words = [];
    const asciiBitLength = ascii.length * 8;
    let hash = sha256Fallback.h || [];
    const k = sha256Fallback.k || [];
    let primeCounter = k.length;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    sha256Fallback.h = hash;
    sha256Fallback.k = k;
    hash = hash.slice(0, 8);
    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    let result = '';
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function sha256Hex(text) {
    const utf8 = unescape(encodeURIComponent(text));
    if (window.crypto && window.crypto.subtle) {
      try {
        const buf = new TextEncoder().encode(text);
        const digest = await window.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch {}
    }
    return sha256Fallback(utf8);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  function setStatus(state, text) {
    const el = document.getElementById('saveStatus');
    el.className = 'status-pill' + (state ? ' ' + state : '');
    el.textContent = text;
  }

  function markDirty() {
    isDirty = true;
    setStatus('dirty', 'Cambios sin guardar');
  }

  /* ================= AUTH FLOW ================= */
  async function handleLogin(e) {
    e.preventDefault();
    const user = document.getElementById('loginUser').value.trim().toLowerCase();
    const pass = document.getElementById('loginPass').value;
    const errEl = document.getElementById('authError');
    errEl.hidden = true;

    const [uHash, pHash] = await Promise.all([
      sha256Hex(AUTH_SALT + user),
      sha256Hex(AUTH_SALT + pass),
    ]);

    if (uHash === EXPECTED_USER_HASH && pHash === EXPECTED_PASS_HASH) {
      sessionStorage.setItem(SESSION_KEY, '1');
      unlockApp();
    } else {
      errEl.textContent = 'Usuario o contraseña incorrectos. Verifica e intenta de nuevo.';
      errEl.hidden = false;
      document.getElementById('loginPass').focus();
    }
  }

  function unlockApp() {
    document.getElementById('authGate').hidden = true;
    document.getElementById('adminApp').hidden = false;
    initAdminWorkspace();
  }

  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('btnLogout').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  });

  if (sessionStorage.getItem(SESSION_KEY) === '1') {
    unlockApp();
  }

  /* ================= LOAD DATA ================= */
  async function loadInitialMenu() {
    let remote = null;
    try {
      const res = await fetch('./data/menu.json?t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) remote = await res.json();
    } catch {}
    originalData = JSON.parse(JSON.stringify(remote || window.DEFAULT_MENU_DATA));
    let active = JSON.parse(JSON.stringify(originalData));
    try {
      const draft = localStorage.getItem(DRAFT_KEY);
      if (draft) {
        const parsed = JSON.parse(draft);
        if (parsed && Array.isArray(parsed.drinks)) {
          active = parsed;
          setStatus('dirty', 'Borrador local activo');
        }
      }
    } catch {}
    return active;
  }

  /* ================= RENDER DRINKS EDITOR ================= */
  function renderDrinksEditor() {
    const list = document.getElementById('drinksEditorList');
    const q = document.getElementById('adminSearch').value.trim().toLowerCase();
    const catFilter = document.getElementById('adminCatFilter').value;
    const curr = menuData.brand?.currency ?? 'L.';

    const cats = menuData.categories.filter((c) => catFilter === 'all' || c.id === catFilter);
    list.innerHTML = '';

    cats.forEach((cat) => {
      const items = menuData.drinks.filter((d) => {
        if (d.category !== cat.id) return false;
        if (!q) return true;
        return d.name.toLowerCase().includes(q) || d.ingredients.toLowerCase().includes(q);
      });
      if (!items.length) return;

      const block = document.createElement('div');
      block.className = 'cat-block';
      block.innerHTML = `
        <div class="cat-block-head">
          <span class="cat-block-title">${esc(cat.label)}</span>
          <span class="cat-block-count">${items.length} bebidas · Página ${cat.page}</span>
        </div>
      `;

      items.forEach((d) => {
        const row = document.createElement('div');
        row.className = 'drink-edit-row';
        row.innerHTML = `
          <div class="row-thumb">
            ${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.name)}" loading="lazy" />` : '<span>Texto</span>'}
          </div>
          <input class="row-name-input" type="text" value="${esc(d.name)}" aria-label="Nombre de ${esc(d.name)}" />
          <input class="row-ing-input" type="text" value="${esc(d.ingredients)}" aria-label="Ingredientes de ${esc(d.name)}" />
          <div class="price-input-wrap">
            <span class="price-prefix">${esc(curr)}</span>
            <input class="row-price-input" type="number" min="0" step="1" value="${esc(d.price)}" aria-label="Precio de ${esc(d.name)}" />
          </div>
        `;

        const nameIn = row.querySelector('.row-name-input');
        const ingIn = row.querySelector('.row-ing-input');
        const priceIn = row.querySelector('.row-price-input');

        nameIn.addEventListener('input', () => {
          d.name = nameIn.value.toUpperCase();
          markDirty();
        });
        ingIn.addEventListener('input', () => {
          d.ingredients = ingIn.value;
          markDirty();
        });
        priceIn.addEventListener('input', () => {
          const num = Number(priceIn.value);
          d.price = Number.isFinite(num) ? num : priceIn.value;
          markDirty();
        });

        block.appendChild(row);
      });

      list.appendChild(block);
    });
  }

  /* ================= SETTINGS & GITHUB CONFIG ================= */
  function bindSettings() {
    const b = menuData.brand || (menuData.brand = {});
    const c = menuData.contact || (menuData.contact = {});
    document.getElementById('currencySelect').value = b.currency ?? 'L.';
    document.getElementById('setBrand').value = b.bartender || '';
    document.getElementById('setWhatsapp').value = c.whatsapp || '';
    document.getElementById('setPhone').value = c.phoneDisplay || '';
    document.getElementById('setIg').value = c.instagram || '';
    document.getElementById('setHours').value = c.hours || '';
    document.getElementById('setLocation').value = c.location || '';

    try {
      const gh = JSON.parse(localStorage.getItem(GH_CFG_KEY) || '{}');
      if (gh.owner) document.getElementById('ghOwner').value = gh.owner;
      if (gh.repo) document.getElementById('ghRepo').value = gh.repo;
      if (gh.branch) document.getElementById('ghBranch').value = gh.branch;
      if (gh.token) document.getElementById('ghToken').value = gh.token;
    } catch {}
  }

  function syncSettingsToData() {
    const curr = document.getElementById('currencySelect').value;
    const nameMap = { 'L.': 'LEMPIRAS (L.)', '$': 'DÓLARES ($)', 'Q.': 'QUETZALES (Q.)', '': 'MONEDA LOCAL' };
    menuData.brand.currency = curr;
    menuData.brand.currencyName = nameMap[curr] || 'MONEDA LOCAL';
    menuData.brand.bartender = document.getElementById('setBrand').value.trim();
    menuData.contact.whatsapp = document.getElementById('setWhatsapp').value.trim();
    menuData.contact.phoneDisplay = document.getElementById('setPhone').value.trim();
    menuData.contact.instagram = document.getElementById('setIg').value.trim();
    menuData.contact.hours = document.getElementById('setHours').value.trim();
    menuData.contact.location = document.getElementById('setLocation').value.trim();
  }

  /* ================= PDF PREVIEW & 1-CLICK EXACT PDF EXPORT ================= */
  function renderPdfContainers() {
    syncSettingsToData();
    const html = window.CartaRenderer.renderCartaHTML(menuData);
    document.getElementById('pdfPrintRoot').innerHTML = html;
    const previewMount = document.getElementById('pdfPreviewMount');
    previewMount.innerHTML = html;
    scalePdfPreview();
  }

  function scalePdfPreview() {
    const vp = document.querySelector('.pdf-preview-viewport');
    const mount = document.getElementById('pdfPreviewMount');
    if (!vp || !mount) return;
    const avail = Math.max(320, vp.clientWidth - 24);
    const scale = Math.min(0.76, avail / 1200);
    mount.style.transform = `scale(${scale.toFixed(3)})`;
    mount.style.height = `${Math.ceil((1700 * 2 + 28) * scale)}px`;
  }

  async function exportMenuPdf() {
    renderPdfContainers();
    const imgs = Array.from(document.querySelectorAll('#pdfPrintRoot img'));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => {
              img.onload = res;
              img.onerror = res;
            })
      )
    );
    showToast('Abriendo exportación PDF (2 páginas exactas)...');
    setTimeout(() => window.print(), 180);
  }

  /* ================= SAVE LOCAL & GITHUB PUBLISH ================= */
  function saveLocalDraft() {
    syncSettingsToData();
    localStorage.setItem(DRAFT_KEY, JSON.stringify(menuData));
    isDirty = false;
    setStatus('saved', 'Guardado en navegador');
    showToast('Cambios guardados localmente. Listos para PDF o publicar.');
  }

  function getGhConfig() {
    return {
      owner: document.getElementById('ghOwner').value.trim() || 'ZackyWorld',
      repo: document.getElementById('ghRepo').value.trim() || 'JosueMenu',
      branch: document.getElementById('ghBranch').value.trim() || 'main',
      token: document.getElementById('ghToken').value.trim(),
    };
  }

  function saveGhConfig() {
    const cfg = getGhConfig();
    localStorage.setItem(GH_CFG_KEY, JSON.stringify(cfg));
    showToast('Configuración de GitHub guardada en este navegador.');
  }

  async function publishToGitHub() {
    saveLocalDraft();
    const cfg = getGhConfig();
    if (!cfg.token) {
      switchTab('settings');
      document.getElementById('ghToken').focus();
      showToast('Ingresa tu GitHub Token en "Contacto y Publicación GitHub" para publicar en vivo.');
      return;
    }
    localStorage.setItem(GH_CFG_KEY, JSON.stringify(cfg));

    const btn1 = document.getElementById('btnPublishGithub');
    const btn2 = document.getElementById('btnPublishGithub2');
    btn1.disabled = true;
    btn2.disabled = true;
    setStatus('dirty', 'Publicando en GitHub...');

    const apiBase = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/data/menu.json`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    };

    try {
      let sha = undefined;
      const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(cfg.branch)}`, { headers });
      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha;
      }

      const jsonStr = JSON.stringify(menuData, null, 2) + '\n';
      const bytes = new TextEncoder().encode(jsonStr);
      let bin = '';
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      const contentB64 = btoa(bin);

      const putRes = await fetch(apiBase, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          message: `Actualizar precios y menú (${new Date().toLocaleDateString('es-HN')})`,
          content: contentB64,
          branch: cfg.branch,
          ...(sha ? { sha } : {}),
        }),
      });

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(errData.message || `HTTP ${putRes.status}`);
      }

      // Clear local draft once synced upstream so live JSON takes over cleanly
      localStorage.removeItem(DRAFT_KEY);
      isDirty = false;
      setStatus('saved', 'Publicado en GitHub');
      showToast('Publicado en GitHub. El sitio en vivo se actualizará en ~30 segundos.');
    } catch (err) {
      setStatus('dirty', 'Error al publicar');
      showToast(`Error GitHub: ${err.message}`);
    } finally {
      btn1.disabled = false;
      btn2.disabled = false;
    }
  }

  function downloadMenuJson() {
    syncSettingsToData();
    const blob = new Blob([JSON.stringify(menuData, null, 2) + '\n'], { type: 'application/json;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'menu.json';
    a.click();
    showToast('Archivo menu.json descargado.');
  }

  function switchTab(tabId) {
    document.querySelectorAll('.atab').forEach((t) => {
      const on = t.dataset.tab === tabId;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `panel-${tabId}`);
    });
    if (tabId === 'pdf') {
      renderPdfContainers();
    }
  }

  async function initAdminWorkspace() {
    menuData = await loadInitialMenu();
    bindSettings();
    renderDrinksEditor();

    document.querySelectorAll('.atab').forEach((t) => {
      t.addEventListener('click', () => switchTab(t.dataset.tab));
    });
    document.getElementById('adminSearch').addEventListener('input', renderDrinksEditor);
    document.getElementById('adminCatFilter').addEventListener('change', renderDrinksEditor);
    document.getElementById('currencySelect').addEventListener('change', () => {
      syncSettingsToData();
      renderDrinksEditor();
      markDirty();
    });
    ['setBrand', 'setWhatsapp', 'setPhone', 'setIg', 'setHours', 'setLocation'].forEach((id) => {
      document.getElementById(id).addEventListener('input', markDirty);
    });

    document.getElementById('btnSaveLocal').addEventListener('click', saveLocalDraft);
    document.getElementById('btnPublishGithub').addEventListener('click', publishToGitHub);
    document.getElementById('btnPublishGithub2').addEventListener('click', publishToGitHub);
    document.getElementById('btnSaveGhCfg').addEventListener('click', saveGhConfig);
    document.getElementById('btnDownloadJson').addEventListener('click', downloadMenuJson);
    document.getElementById('btnPreviewPdf').addEventListener('click', () => switchTab('pdf'));
    document.getElementById('btnExportPdf').addEventListener('click', exportMenuPdf);
    document.getElementById('btnExportPdf2').addEventListener('click', exportMenuPdf);

    document.getElementById('btnResetDefaults').addEventListener('click', () => {
      if (!confirm('¿Restaurar todos los precios e ingredientes a los valores originales?')) return;
      localStorage.removeItem(DRAFT_KEY);
      menuData = JSON.parse(JSON.stringify(originalData));
      bindSettings();
      renderDrinksEditor();
      isDirty = false;
      setStatus('', 'Valores restaurados');
      showToast('Menú restaurado a los valores originales.');
    });

    window.addEventListener('resize', scalePdfPreview);
  }
})();
