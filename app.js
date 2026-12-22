/* =====================================================================
   MOTO. — Interactive PWA Application Logic (Vanilla JS, Offline-First)
   ===================================================================== */

(function () {
  'use strict';

  const DATA = window.MOTO_DATA;
  const STORAGE_KEY = 'moto_zw_state_v1';

  const BASE_ITEMS = structuredClone(DATA.items);

  const defaultState = {
    route: 'home',
    currency: 'USD',
    shopFilter: 'all',
    shopSort: 'featured',
    bag: [],
    tickets: DATA.seedTickets.map((t) => ({ ...t })),
    orders: DATA.seedOrders.map((o) => ({ ...o })),
    soldOutIds: [],
    customItems: [],
    itemOverrides: {},
    deletedIds: [],
    rateZiG: DATA.rateZiG,
    installDismissed: false,
    hasPlacedOrder: false
  };

  let state = loadState();
  let deferredInstallPrompt = null;
  let toastTimer = null;

  function applyCatalogState() {
    if (typeof state.rateZiG === 'number' && state.rateZiG > 0) {
      DATA.rateZiG = state.rateZiG;
    }
    const merged = [];
    const seen = new Set();
    BASE_ITEMS.forEach((base) => {
      if ((state.deletedIds || []).includes(base.id)) return;
      const ov = (state.itemOverrides || {})[base.id];
      merged.push(ov ? { ...base, ...ov } : { ...base });
      seen.add(base.id);
    });
    (state.customItems || []).forEach((ci) => {
      if (!ci || !ci.id || seen.has(ci.id) || (state.deletedIds || []).includes(ci.id)) return;
      merged.unshift({ ...ci });
      seen.add(ci.id);
    });
    DATA.items = merged;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return { ...structuredClone(defaultState), ...parsed };
    } catch {
      return structuredClone(defaultState);
    }
  }

  applyCatalogState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota edge cases
    }
  }

  /* ---------- Currency & Formatting ---------- */
  function fmtPrice(usd) {
    if (state.currency === 'ZiG') {
      const zig = Math.round(usd * DATA.rateZiG);
      return `ZiG ${zig.toLocaleString('en-US')}`;
    }
    return `$${Number(usd).toFixed(usd % 1 === 0 ? 0 : 2)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isSoldOut(itemId) {
    return state.soldOutIds.includes(itemId);
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* ---------- Real Scannable QR SVG Generator (+ Offline Fallback) ---------- */
  function waUrl(text) {
    const num = (DATA.whatsappNumber || '263717242424').replace(/\D/g, '');
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  }

  function generateQrSvg(code) {
    if (typeof window.qrcode === 'function') {
      try {
        const qr = window.qrcode(0, 'M');
        qr.addData(code);
        qr.make();
        const count = qr.getModuleCount();
        let rects = '';
        for (let r = 0; r < count; r++) {
          for (let c = 0; c < count; c++) {
            if (qr.isDark(r, c)) {
              rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#141210"/>`;
            }
          }
        }
        return `<svg viewBox="0 0 ${count} ${count}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR code ${escapeHtml(code)}"><rect width="${count}" height="${count}" fill="#FFFFFF"/>${rects}</svg>`;
      } catch {
        // Fall through to deterministic offline matrix
      }
    }

    const size = 21;
    let seed = 2166136261;
    for (let i = 0; i < code.length; i++) {
      seed ^= code.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const nextBit = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) % 2 === 1;
    };

    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    const drawFinder = (r0, c0) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = border || core;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= size - 8;
        const inBottomLeft = r >= size - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        if (r === 6 || c === 6) {
          grid[r][c] = (r + c) % 2 === 0;
        } else {
          grid[r][c] = nextBit();
        }
      }
    }

    let rects = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) {
          rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#141210"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="QR code ${escapeHtml(code)}"><rect width="${size}" height="${size}" fill="#FFFFFF"/>${rects}</svg>`;
  }

  /* ---------- Routing & Global Badges ---------- */
  function setRoute(route, options = {}) {
    state.route = route;
    if (options.shopFilter) state.shopFilter = options.shopFilter;
    saveState();

    document.querySelectorAll('.app-view').forEach((v) => {
      v.classList.toggle('is-active', v.id === `view-${route}`);
    });
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.route === route);
    });

    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (route === 'tickets' && !state.installDismissed && state.tickets.length > 0 && state.hasPlacedOrder) {
      document.getElementById('install-bar').hidden = false;
    }
  }

  function updateBadges() {
    const bagCount = state.bag.reduce((sum, line) => sum + line.qty, 0);
    const bagEl = document.getElementById('nav-bag-count');
    bagEl.textContent = String(bagCount);
    bagEl.hidden = bagCount === 0;

    const activeTickets = state.tickets.filter((t) => !t.used).length;
    document.getElementById('nav-ticket-badge').hidden = activeTickets === 0;

    document.querySelectorAll('.curr-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.currency === state.currency);
    });
    document.getElementById('rate-ticker').textContent =
      state.currency === 'USD'
        ? `1 USD ≈ ${DATA.rateZiG} ZiG`
        : `SHOWING ZiG (÷ ${DATA.rateZiG})`;
  }

  function renderCurrentView() {
    updateBadges();
    if (state.route === 'home') renderHome();
    if (state.route === 'shop') renderShop();
    if (state.route === 'dine') renderDine();
    if (state.route === 'tickets') renderTickets();
    if (state.route === 'bag') renderBag();
    if (state.route === 'orders') renderOrders();
  }

  /* ---------- Shared Product Card HTML ---------- */
  function productCardHtml(item) {
    const sold = isSoldOut(item.id);
    const tagText = sold ? 'SOLD OUT' : item.tag;
    const tagCls = sold
      ? 'is-dark'
      : item.tagTone === 'accent'
      ? 'is-accent'
      : item.tagTone === 'dark'
      ? 'is-dark'
      : '';
    const prefix = item.kind === 'perfume' || item.kind === 'ticket' ? 'FROM ' : '';
    return `
      <button class="product-cell" data-open-item="${item.id}" type="button">
        <div class="product-img">
          <img src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy" />
          ${tagText ? `<span class="img-tag ${tagCls}">${escapeHtml(tagText)}</span>` : ''}
        </div>
        <div class="product-info">
          <div class="product-cat-row">
            <span class="mono-label">${escapeHtml(item.category.toUpperCase())}</span>
            <span class="mono-label">${escapeHtml(item.sku)}</span>
          </div>
          <div class="product-title">${escapeHtml(item.title)}</div>
          <div class="product-sub">${escapeHtml(item.subtitle)}</div>
          <div class="product-bottom">
            <span class="product-price">${prefix}${fmtPrice(item.priceUsd)}</span>
            <span class="quick-add-mark">${sold ? 'OUT' : 'VIEW +'}</span>
          </div>
        </div>
      </button>
    `;
  }

  function eventStubHtml(evt) {
    const sold = isSoldOut(evt.id);
    return `
      <button class="event-stub" data-open-item="${evt.id}" type="button">
        <div class="event-stub-main">
          <div class="event-stub-img">
            <img src="${evt.image}" alt="${escapeHtml(evt.title)}" loading="lazy" />
          </div>
          <div class="event-stub-body">
            <span class="mono-label">${escapeHtml(evt.time)}</span>
            <div class="event-stub-title">${escapeHtml(evt.title)}</div>
            <div class="event-stub-venue">${escapeHtml(evt.venue)}</div>
          </div>
        </div>
        <div class="event-stub-tear">
          <div class="stub-date-block">
            <div class="stub-month">${escapeHtml(evt.month)}</div>
            <div class="stub-day">${escapeHtml(evt.day)}</div>
          </div>
          <div class="stub-price">${sold ? 'SOLD' : fmtPrice(evt.priceUsd)}</div>
          <div class="stub-cta">${sold ? 'WAITLIST' : 'GET PASS'}</div>
        </div>
      </button>
    `;
  }

  /* ---------- VIEW: HOME ---------- */
  function renderHome() {
    const heroEvent = DATA.items[0];
    const events = DATA.items.filter((i) => i.kind === 'ticket');
    const featuredIds = ['fash-jacket', 'perf-oud', 'fash-dress', 'perf-smoke'];
    const featuredGoods = featuredIds.map((id) => DATA.items.find((i) => i.id === id)).filter(Boolean);
    const fashionCount = DATA.items.filter((i) => i.category === 'fashion').length;
    const perfumeCount = DATA.items.filter((i) => i.category === 'perfumes').length;
    const ticketCount = events.length;

    const el = document.getElementById('view-home');
    el.innerHTML = `
      <article class="hero-lead">
        <div class="hero-media">
          <img src="${heroEvent.image}" alt="${escapeHtml(heroEvent.title)}" />
          <div class="hero-overlay">
            <div class="hero-kicker">
              <span class="hero-kicker-mark"></span>
              <span>NEXT LIVE EVENT · ${escapeHtml(heroEvent.dateLabel)}</span>
            </div>
            <h1 class="editorial-h1 hero-title">Dress.<br/>Scent.<br/>Show. Dine.</h1>
            <div class="hero-sub-row">
              <div class="hero-meta">
                ${escapeHtml(heroEvent.title)}<br/>
                Avondale West · QR Door Entry · From ${fmtPrice(heroEvent.priceUsd)}
              </div>
              <button class="btn-accent" data-open-item="${heroEvent.id}" id="btn-hero-cta">GRAB TICKETS →</button>
            </div>
          </div>
        </div>
      </article>

      <div class="dept-strip is-four" aria-label="Departments">
        <button class="dept-cell" data-goto-shop="fashion" id="dept-fashion">
          <span class="dept-index">01</span>
          <span class="dept-name">Fashion</span>
          <span class="dept-count">${fashionCount} PIECES</span>
        </button>
        <button class="dept-cell" data-goto-shop="perfumes" id="dept-perfumes">
          <span class="dept-index">02</span>
          <span class="dept-name">Perfumes</span>
          <span class="dept-count">${perfumeCount} SCENTS</span>
        </button>
        <button class="dept-cell" data-goto-shop="tickets" id="dept-tickets">
          <span class="dept-index">03</span>
          <span class="dept-name">Tickets</span>
          <span class="dept-count">${ticketCount} SHOWS</span>
        </button>
        <button class="dept-cell" data-goto-route="dine" id="dept-dine">
          <span class="dept-index">04</span>
          <span class="dept-name">Dine</span>
          <span class="dept-count">${(DATA.restaurants || []).length + (state.customRestaurants || []).length} SPOTS</span>
        </button>
      </div>

      <section class="bundle-block" aria-label="Complete the Night Bundle">
        <div class="bundle-head">
          <div>
            <span class="mono-label">CURATED FOR 28 DEC</span>
            <h2 class="editorial-h2 bundle-title">${escapeHtml(DATA.bundle.title)}</h2>
          </div>
          <span class="bundle-save">SAVE ${fmtPrice(DATA.bundle.wasUsd - DATA.bundle.priceUsd)}</span>
        </div>
        <div class="bundle-strip">
          ${DATA.bundle.pieces.map((p) => `
            <div class="bundle-piece">
              <div class="bundle-piece-img">
                <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy" />
              </div>
              <div class="bundle-piece-meta">
                <span class="bundle-piece-role">${escapeHtml(p.role)}</span>
                <span class="bundle-piece-name">${escapeHtml(p.name)}</span>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="bundle-foot">
          <div>
            <div class="mono-label">TICKET + JACKET + 10ML SCENT</div>
            <div class="bundle-prices">
              <span class="bundle-now">${fmtPrice(DATA.bundle.priceUsd)}</span>
              <span class="bundle-was">${fmtPrice(DATA.bundle.wasUsd)}</span>
            </div>
          </div>
          <button class="btn-solid-sm" id="btn-add-bundle">ADD KIT TO BAG</button>
        </div>
      </section>

      <div class="section-bar">
        <h2 class="section-bar-title">Fresh Stock</h2>
        <button class="section-link" data-goto-shop="all">VIEW ALL →</button>
      </div>
      <div class="catalog-grid">
        ${featuredGoods.map(productCardHtml).join('')}
      </div>

      <div class="section-bar">
        <h2 class="section-bar-title">Upcoming Shows</h2>
        <button class="section-link" data-goto-shop="tickets">ALL EVENTS →</button>
      </div>
      <div class="events-list">
        ${events.map(eventStubHtml).join('')}
      </div>
    `;

    bindCommonViewEvents(el);
    el.querySelector('#btn-add-bundle')?.addEventListener('click', addBundleToBag);
  }

  /* ---------- VIEW: SHOP ---------- */
  function renderShop() {
    const el = document.getElementById('view-shop');
    const filters = [
      { id: 'all', label: 'All' },
      { id: 'fashion', label: 'Fashion' },
      { id: 'perfumes', label: 'Perfumes' },
      { id: 'tickets', label: 'Tickets' }
    ];

    let list = DATA.items.filter((i) =>
      state.shopFilter === 'all' ? true : i.category === state.shopFilter
    );

    if (state.shopSort === 'price-asc') list = [...list].sort((a, b) => a.priceUsd - b.priceUsd);
    if (state.shopSort === 'price-desc') list = [...list].sort((a, b) => b.priceUsd - a.priceUsd);

    const isTicketOnly = state.shopFilter === 'tickets';

    el.innerHTML = `
      <div class="shop-header">
        <span class="mono-label">DIRECT OWN STOCK · HARARE</span>
        <h1 class="editorial-h1 shop-title">Catalog</h1>
        <div class="filter-tabs" role="tablist">
          ${filters.map((f) => `
            <button class="filter-tab ${state.shopFilter === f.id ? 'is-active' : ''}" data-filter="${f.id}" role="tab" aria-selected="${state.shopFilter === f.id}">${f.label}</button>
          `).join('')}
        </div>
      </div>
      <div class="shop-subbar">
        <span class="mono-label">${list.length} ITEMS</span>
        <select class="sort-select" id="shop-sort" aria-label="Sort items">
          <option value="featured" ${state.shopSort === 'featured' ? 'selected' : ''}>SORT: FEATURED</option>
          <option value="price-asc" ${state.shopSort === 'price-asc' ? 'selected' : ''}>PRICE: LOW → HIGH</option>
          <option value="price-desc" ${state.shopSort === 'price-desc' ? 'selected' : ''}>PRICE: HIGH → LOW</option>
        </select>
      </div>
      ${
        isTicketOnly
          ? `<div class="events-list">${list.map(eventStubHtml).join('')}</div>`
          : `<div class="catalog-grid">${list.map(productCardHtml).join('')}</div>`
      }
    `;

    el.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.shopFilter = btn.dataset.filter;
        saveState();
        renderShop();
      });
    });

    el.querySelector('#shop-sort').addEventListener('change', (e) => {
      state.shopSort = e.target.value;
      saveState();
      renderShop();
    });

    bindCommonViewEvents(el);
  }

  /* ---------- VIEW: OFFLINE TICKET WALLET ---------- */
  function renderTickets() {
    const el = document.getElementById('view-tickets');
    const activeCount = state.tickets.filter((t) => !t.used).length;

    el.innerHTML = `
      <div class="wallet-shell">
        <div class="wallet-head">
          <div>
            <span class="mono-label">${activeCount} ACTIVE · ${state.tickets.length} TOTAL</span>
            <h1 class="editorial-h1" style="font-size:2.1rem;color:#F4F0E8;margin-top:4px;">Ticket Wallet</h1>
          </div>
          <span class="offline-chip">OFFLINE READY</span>
        </div>

        ${
          state.tickets.length === 0
            ? `<div class="empty-state" style="border-color:rgba(244,240,232,0.25);">
                 <p style="margin:0;color:rgba(244,240,232,0.75);">No passes yet. Tickets appear here instantly after checkout.</p>
                 <button class="btn-accent" data-goto-shop="tickets">BROWSE SHOWS</button>
               </div>`
            : `<div class="pass-stack">
                 ${state.tickets.map((t) => `
                   <article class="qr-pass ${t.used ? 'is-used' : ''}">
                     <div class="qr-pass-top">
                       <div class="pass-status-row">
                         <span class="mono-label">${escapeHtml(t.purchasedAt)}</span>
                         <span class="pass-status ${t.used ? 'is-used' : 'is-valid'}">${t.used ? `SCANNED ${escapeHtml(t.usedAt || '')}` : 'VALID ENTRY'}</span>
                       </div>
                       <h2 class="pass-event-title">${escapeHtml(t.eventTitle)}</h2>
                       <div class="mono-label" style="color:var(--accent);">${escapeHtml(t.tier)}</div>
                       <div class="pass-grid">
                         <div>
                           <div class="pass-field-label">Holder</div>
                           <div class="pass-field-val">${escapeHtml(t.holder)}</div>
                         </div>
                         <div>
                           <div class="pass-field-label">Date / Time</div>
                           <div class="pass-field-val">${escapeHtml(t.dateLabel)}</div>
                         </div>
                         <div>
                           <div class="pass-field-label">Bound Phone</div>
                           <div class="pass-field-val mono-val" style="font-size:0.74rem;">${escapeHtml(t.phone)}</div>
                         </div>
                         <div>
                           <div class="pass-field-label">Venue</div>
                           <div class="pass-field-val" style="font-size:0.74rem;">${escapeHtml(t.venue)}</div>
                         </div>
                       </div>
                     </div>
                     <div class="qr-pass-bottom">
                       <div class="qr-box">${generateQrSvg(t.code)}</div>
                       <div class="qr-code-text">${escapeHtml(t.code)}</div>
                       <div class="pass-actions">
                         <button class="btn-outline" data-transfer="${escapeHtml(t.code)}" ${t.used ? 'disabled' : ''}>TRANSFER</button>
                         <button class="btn-solid-sm" data-sim-scan="${escapeHtml(t.code)}">GATE CHECK</button>
                       </div>
                       <a class="btn-whatsapp-sm" style="width:100%;" href="${waUrl(`MOTO. Pass Confirmation\nEvent: ${t.eventTitle}\nTier: ${t.tier}\nHolder: ${t.holder}\nCode: ${t.code}\nVenue: ${t.venue}`)}" target="_blank" rel="noopener">SEND PASS ON WHATSAPP →</a>
                     </div>
                   </article>
                 `).join('')}
               </div>`
        }
      </div>
    `;

    el.querySelectorAll('[data-transfer]').forEach((btn) => {
      btn.addEventListener('click', () => openTransferModal(btn.dataset.transfer));
    });
    el.querySelectorAll('[data-sim-scan]').forEach((btn) => {
      btn.addEventListener('click', () => openScannerModal(btn.dataset.simScan));
    });
    bindCommonViewEvents(el);
  }

  /* ---------- VIEW: BAG (Split Digital vs Physical) ---------- */
  function renderBag() {
    const el = document.getElementById('view-bag');
    const ticketLines = state.bag.filter((l) => l.kind === 'ticket');
    const physicalLines = state.bag.filter((l) => l.kind !== 'ticket');
    const subtotal = state.bag.reduce((sum, l) => sum + l.priceUsd * l.qty, 0);

    const hasDecant = state.bag.some((l) => l.itemId === 'perf-oud');

    const totalQty = state.bag.reduce((s, l) => s + l.qty, 0);
    el.innerHTML = `
      <div class="page-pad">
        <span class="mono-label">${totalQty} ${totalQty === 1 ? 'ITEM' : 'ITEMS'} SELECTED</span>
        <h1 class="editorial-h1" style="font-size:2rem;margin-top:4px;">Your Bag</h1>

        ${
          state.bag.length === 0
            ? `<div class="empty-state">
                 <p style="margin:0;color:var(--ink-muted);">Your bag is empty.</p>
                 <button class="btn-solid-sm" data-goto-shop="all">SHOP DROPS</button>
               </div>`
            : `
              ${
                ticketLines.length > 0
                  ? `<div class="bag-group">
                       <div class="bag-group-head is-ticket">
                         <span class="mono-label">INSTANT DIGITAL TICKETS</span>
                         <span class="mono-label">QR WALLET</span>
                       </div>
                       ${ticketLines.map(bagLineHtml).join('')}
                     </div>`
                  : ''
              }

              ${
                physicalLines.length > 0
                  ? `<div class="bag-group">
                       <div class="bag-group-head">
                         <span class="mono-label">FASHION &amp; PERFUMES</span>
                         <span class="mono-label">DELIVERY / CBD PICKUP</span>
                       </div>
                       ${physicalLines.map(bagLineHtml).join('')}
                     </div>`
                  : ''
              }

              ${
                !hasDecant
                  ? `<div class="upsell-strip">
                       <div>
                         <span class="mono-label">PAIR IT WITH</span>
                         <div style="font-weight:600;font-size:0.86rem;margin-top:2px;">10ml Sovereign Oud Decant</div>
                         <div class="mono-val" style="font-size:0.74rem;color:var(--ink-muted);">${fmtPrice(18)} · Pocket-size night scent</div>
                       </div>
                       <button class="btn-solid-sm" id="btn-upsell-oud">+ ADD</button>
                     </div>`
                  : ''
              }

              <div class="summary-box">
                <div class="summary-row">
                  <span>Subtotal</span>
                  <span class="mono-val">${fmtPrice(subtotal)}</span>
                </div>
                <div class="summary-row" style="color:var(--ink-muted);">
                  <span>Fulfillment</span>
                  <span class="mono-val">${physicalLines.length > 0 ? 'Calculated next step' : 'Free (QR Wallet)'}</span>
                </div>
                <div class="summary-row total">
                  <span>EST. TOTAL</span>
                  <span>${fmtPrice(subtotal)}</span>
                </div>
                <button class="btn-accent" id="btn-open-checkout" style="width:100%;margin-top:4px;">PROCEED TO CHECKOUT →</button>
              </div>
            `
        }
      </div>
    `;

    el.querySelectorAll('[data-qty-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        const delta = Number(btn.dataset.qtyDelta);
        const line = state.bag.find((l) => l.key === key);
        if (!line) return;
        line.qty += delta;
        if (line.qty <= 0) state.bag = state.bag.filter((l) => l.key !== key);
        saveState();
        updateBadges();
        renderBag();
      });
    });

    el.querySelectorAll('[data-remove-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bag = state.bag.filter((l) => l.key !== btn.dataset.removeKey);
        saveState();
        updateBadges();
        renderBag();
      });
    });

    el.querySelector('#btn-upsell-oud')?.addEventListener('click', () => {
      const oud = DATA.items.find((i) => i.id === 'perf-oud');
      addToBag({
        key: `${oud.id}::10ml Decant`,
        itemId: oud.id,
        kind: 'perfume',
        title: oud.title,
        variant: '10ml Decant',
        priceUsd: 18,
        image: oud.image,
        qty: 1
      });
      renderBag();
    });

    el.querySelector('#btn-open-checkout')?.addEventListener('click', openCheckoutSheet);
    bindCommonViewEvents(el);
  }

  function bagLineHtml(line) {
    return `
      <div class="bag-item">
        <div class="bag-item-img"><img src="${line.image}" alt="${escapeHtml(line.title)}" /></div>
        <div class="bag-item-info">
          <div>
            <div class="bag-item-title">${escapeHtml(line.title)}</div>
            <div class="bag-item-variant">${escapeHtml(line.variant)}</div>
          </div>
          <div class="bag-item-controls">
            <div class="qty-stepper">
              <button class="qty-btn" data-qty-delta="-1" data-key="${escapeHtml(line.key)}" aria-label="Decrease quantity">−</button>
              <span class="qty-num">${line.qty}</span>
              <button class="qty-btn" data-qty-delta="1" data-key="${escapeHtml(line.key)}" aria-label="Increase quantity">+</button>
            </div>
            <span class="mono-val" style="font-weight:600;font-size:0.84rem;">${fmtPrice(line.priceUsd * line.qty)}</span>
            <button class="bag-remove" data-remove-key="${escapeHtml(line.key)}">REMOVE</button>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- VIEW: ORDERS & OWNER TOOLS ---------- */
  function renderOrders() {
    const el = document.getElementById('view-orders');
    const fb = window.MOTO_FIREBASE;
    const user = fb?.auth?.currentUser || null;
    const isAdmin = fb?.isAdminUser ? fb.isAdminUser(user) : false;

    el.innerHTML = `
      <div class="page-pad">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <div>
            <span class="mono-label">HISTORY &amp; DISPATCH</span>
            <h1 class="editorial-h1" style="font-size:2rem;margin-top:4px;">Orders</h1>
          </div>
          ${user
            ? `<button class="btn-outline" id="btn-auth-signout" style="padding:7px 10px;font-size:0.6rem;">SIGN OUT</button>`
            : `<button class="btn-solid-sm" id="btn-auth-signin" style="padding:8px 12px;font-size:0.6rem;">GOOGLE SIGN-IN</button>`}
        </div>

        <div style="margin-top:12px;padding:10px 12px;border:1px solid var(--rule-soft);background:var(--bg-surface);display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span class="mono-label" style="color:var(--ink);">
            ${user ? `SYNCED · ${escapeHtml(user.email)}${isAdmin ? ' (ADMIN)' : ''}` : 'PREVIEW MODE · SIGN IN TO SYNC FIRESTORE'}
          </span>
          <span class="mono-label" style="color:${user ? 'var(--ok)' : 'var(--accent)'};">${user ? 'LIVE' : 'LOCAL'}</span>
        </div>

        ${
          state.orders.length === 0
            ? `<div class="empty-state"><p style="margin:0;color:var(--ink-muted);">No orders yet.</p></div>`
            : state.orders.map((o) => `
                <article class="order-card">
                  <div class="order-head">
                    <div>
                      <div class="mono-val" style="font-weight:600;font-size:0.82rem;">${escapeHtml(o.id)}</div>
                      <div class="mono-label">${escapeHtml(o.date || o.dateLabel || '')} · ${escapeHtml(o.payment)}</div>
                    </div>
                    <span class="order-status-pill ${o.status === 'Delivered' ? 'is-delivered' : ''}">${escapeHtml(o.status)}</span>
                  </div>
                  <div class="order-body">
                    <div style="font-size:0.84rem;">
                      ${o.items.map((it) => `<div><strong>${it.qty}×</strong> ${escapeHtml(it.title)}</div>`).join('')}
                    </div>
                    <div style="display:flex;justify-content:space-between;border-top:1px solid var(--rule-soft);padding-top:8px;font-size:0.78rem;color:var(--ink-muted);">
                      <span>${escapeHtml(o.fulfillment)}</span>
                      <span class="mono-val" style="color:var(--ink);font-weight:600;">${fmtPrice(o.totalUsd)}</span>
                    </div>
                    <a class="btn-whatsapp-sm" style="width:100%;margin-top:4px;" href="${waUrl(`Hi MOTO. Desk, confirming order ${o.id}:\n${o.items.map((it) => `• ${it.qty}x ${it.title}`).join('\n')}\nTotal: ${fmtPrice(o.totalUsd)}\nFulfillment: ${o.fulfillment}\nPayment: ${o.payment}\nName: ${o.customer} (${o.phone})`)}" target="_blank" rel="noopener">SEND RECEIPT ON WHATSAPP →</a>
                  </div>
                </article>
              `).join('')
        }

        <section class="owner-banner" aria-label="Owner Tools">
          <span class="mono-label">OWNER CONSOLE · FIRESTORE (moto-db)</span>
          <div style="font-family:var(--font-display);font-size:1.35rem;font-weight:600;line-height:1.1;">
            Manage drops &amp; scan tickets at the gate.
          </div>
          <div class="owner-btn-row">
            <button class="btn-inv-outline" id="btn-owner-scanner">GATE SCANNER</button>
            <button class="btn-inv-outline" id="btn-owner-inventory">STOCK &amp; ORDERS</button>
          </div>
          <button class="btn-accent" id="btn-owner-new-item" style="width:100%;">+ NEW DROP / EVENT</button>
          ${isAdmin ? `<button class="btn-inv-outline" id="btn-seed-catalog" style="width:100%;">SYNC CATALOG TO FIRESTORE</button>` : ''}
        </section>
      </div>
    `;

    el.querySelector('#btn-auth-signin')?.addEventListener('click', handleSignIn);
    el.querySelector('#btn-auth-signout')?.addEventListener('click', async () => {
      await fb.signOutUser();
      showToast('Signed out');
      renderCurrentView();
    });
    el.querySelector('#btn-seed-catalog')?.addEventListener('click', async () => {
      try {
        await fb.seedCatalog(DATA.items);
        showToast('Catalog synced to Firestore!');
      } catch (err) {
        console.error(err);
        showToast('Sync failed — check console');
      }
    });
    el.querySelector('#btn-owner-scanner').addEventListener('click', () => openScannerModal(''));
    el.querySelector('#btn-owner-inventory').addEventListener('click', openInventoryModal);
    el.querySelector('#btn-owner-new-item').addEventListener('click', () => openItemEditorModal(null));
  }

  async function handleSignIn() {
    const fb = window.MOTO_FIREBASE;
    if (!fb) {
      showToast('Firebase loading, try again');
      return null;
    }
    try {
      const user = await fb.signInGoogle();
      if (user) {
        showToast(`Signed in as ${user.displayName || user.email}`);
        renderCurrentView();
      }
      return user;
    } catch (err) {
      console.error('Sign-in error:', err);
      showToast('Sign-in cancelled or blocked');
      return null;
    }
  }

  /* ---------- Common View Bindings ---------- */
  function bindCommonViewEvents(root) {
    root.querySelectorAll('[data-open-item]').forEach((btn) => {
      btn.addEventListener('click', () => openDetailSheet(btn.dataset.openItem));
    });
    root.querySelectorAll('[data-goto-shop]').forEach((btn) => {
      btn.addEventListener('click', () => setRoute('shop', { shopFilter: btn.dataset.gotoShop }));
    });
    root.querySelectorAll('[data-goto-route]').forEach((btn) => {
      btn.addEventListener('click', () => setRoute(btn.dataset.gotoRoute));
    });
  }

  /* ---------- Add to Bag Helpers ---------- */
  function addToBag(entry) {
    const existing = state.bag.find((l) => l.key === entry.key);
    if (existing) {
      existing.qty += entry.qty;
    } else {
      state.bag.push(entry);
    }
    saveState();
    updateBadges();
    showToast(`Added: ${entry.title}`);
  }

  function addBundleToBag() {
    const evt = DATA.items.find((i) => i.id === 'evt-courtyard');
    const jacket = DATA.items.find((i) => i.id === 'fash-jacket');
    const oud = DATA.items.find((i) => i.id === 'perf-oud');
    addToBag({
      key: `${evt.id}::ga::bundle`,
      itemId: evt.id,
      kind: 'ticket',
      tierLabel: 'General Access',
      title: `${evt.title} (Bundle)`,
      variant: 'General Access · Courtyard Kit',
      priceUsd: 16,
      image: evt.image,
      qty: 1
    });
    addToBag({
      key: `${jacket.id}::L::Washed Charcoal::bundle`,
      itemId: jacket.id,
      kind: 'fashion',
      title: `${jacket.title} (Bundle)`,
      variant: 'Size L · Washed Charcoal',
      priceUsd: 52,
      image: jacket.image,
      qty: 1
    });
    addToBag({
      key: `${oud.id}::10ml Decant::bundle`,
      itemId: oud.id,
      kind: 'perfume',
      title: `${oud.title} (Bundle)`,
      variant: '10ml Decant',
      priceUsd: 14,
      image: oud.image,
      qty: 1
    });
    showToast('Courtyard Kit added (Save $14)');
  }

  /* ---------- PRODUCT / EVENT DETAIL SHEET ---------- */
  function openDetailSheet(itemId) {
    const item = DATA.items.find((i) => i.id === itemId);
    if (!item) return;
    const sheet = document.getElementById('detail-sheet');
    const backdrop = document.getElementById('detail-backdrop');
    const sold = isSoldOut(item.id);

    let selSize = item.sizes?.[0] || null;
    let selColor = item.colors?.[0] || null;
    let selVolume = item.volumes?.[0] || null;
    let selTier = item.tiers?.[1] || item.tiers?.[0] || null;

    const getActivePrice = () => {
      if (item.kind === 'perfume' && selVolume) return selVolume.priceUsd;
      if (item.kind === 'ticket' && selTier) return selTier.priceUsd;
      return item.priceUsd;
    };

    const render = () => {
      const price = getActivePrice();
      sheet.innerHTML = `
        <div class="sheet-top">
          <span class="mono-label">${escapeHtml(item.category.toUpperCase())} / ${escapeHtml(item.sku)}</span>
          <button class="text-close-btn" id="btn-close-detail">CLOSE ✕</button>
        </div>
        <div class="sheet-scroll">
          <div class="sheet-hero">
            <img src="${item.image}" alt="${escapeHtml(item.title)}" />
            ${sold ? `<span class="img-tag is-dark">SOLD OUT</span>` : item.tag ? `<span class="img-tag ${item.tagTone === 'accent' ? 'is-accent' : item.tagTone === 'dark' ? 'is-dark' : ''}">${escapeHtml(item.tag)}</span>` : ''}
          </div>
          <div class="sheet-body">
            <div>
              <h2 class="editorial-h2" style="font-size:1.55rem;">${escapeHtml(item.title)}</h2>
              <div class="mono-val" style="font-size:1.05rem;font-weight:600;margin-top:6px;">${fmtPrice(price)}</div>
            </div>
            <p style="margin:0;font-size:0.88rem;line-height:1.5;color:var(--ink-muted);">${escapeHtml(item.description)}</p>

            ${item.kind === 'fashion' ? `
              <div>
                <div class="option-group-label">Size</div>
                <div class="option-row">
                  ${item.sizes.map((s) => `<button class="opt-btn ${selSize === s ? 'is-active' : ''}" data-pick-size="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
                </div>
              </div>
              <div>
                <div class="option-group-label">Color</div>
                <div class="option-row">
                  ${item.colors.map((c) => `<button class="opt-btn ${selColor === c ? 'is-active' : ''}" data-pick-color="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
                </div>
              </div>
              <div class="mono-label" style="border-top:1px solid var(--rule-soft);padding-top:10px;line-height:1.5;">
                FIT NOTE: ${escapeHtml(item.fitNote)}
              </div>
            ` : ''}

            ${item.kind === 'perfume' ? `
              <div>
                <div class="option-group-label">Bottle / Decant Volume</div>
                <div class="option-row">
                  ${item.volumes.map((v) => `<button class="opt-btn ${selVolume.label === v.label ? 'is-active' : ''}" data-pick-vol="${escapeHtml(v.label)}">${escapeHtml(v.label)} · ${fmtPrice(v.priceUsd)}</button>`).join('')}
                </div>
              </div>
              <div class="scent-pyramid">
                <div class="scent-tier"><span class="mono-label">TOP</span><span>${escapeHtml(item.notes.top)}</span></div>
                <div class="scent-tier"><span class="mono-label">HEART</span><span>${escapeHtml(item.notes.heart)}</span></div>
                <div class="scent-tier"><span class="mono-label">BASE</span><span>${escapeHtml(item.notes.base)}</span></div>
                <div class="scent-tier">
                  <span class="mono-label">LASTS</span>
                  <div>
                    <span class="mono-label" style="color:var(--ink);">${item.longevity >= 90 ? '8–12 HRS' : '6–8 HRS'}</span>
                    <div class="longevity-bar"><div class="longevity-fill" style="width:${item.longevity}%;"></div></div>
                  </div>
                </div>
              </div>
              <div class="mono-label" style="color:var(--brass);">✓ ${escapeHtml(item.authenticity)}</div>
            ` : ''}

            ${item.kind === 'ticket' ? `
              <div style="border-top:1px solid var(--rule-soft);padding-top:10px;display:flex;flex-direction:column;gap:4px;">
                <span class="mono-label">WHEN: ${escapeHtml(item.dateLabel)} · ${escapeHtml(item.time)}</span>
                <span class="mono-label">VENUE: ${escapeHtml(item.venue)}</span>
              </div>
              <div>
                <div class="option-group-label">Select Pass Tier</div>
                ${item.tiers.map((t) => `
                  <button class="tier-card ${selTier.id === t.id ? 'is-active' : ''}" data-pick-tier="${escapeHtml(t.id)}">
                    <div class="tier-card-left">
                      <span class="tier-name">${escapeHtml(t.label)}</span>
                      <span class="tier-left">${t.remaining} LEFT</span>
                    </div>
                    <span class="mono-val" style="font-weight:600;">${fmtPrice(t.priceUsd)}</span>
                  </button>
                `).join('')}
              </div>
              <div class="mono-label" style="line-height:1.5;">
                Tickets deliver instantly to your offline QR Wallet and can be transferred by phone number inside the app.
              </div>
            ` : ''}
          </div>
        </div>
        <div class="sheet-footer">
          <div class="sheet-footer-stack">
            <button class="btn-solid" id="btn-sheet-add" ${sold ? 'disabled' : ''}>
              ${sold ? 'CURRENTLY SOLD OUT' : `${item.kind === 'ticket' ? 'ADD PASS TO BAG' : 'ADD TO BAG'} · ${fmtPrice(price)}`}
            </button>
            <a class="btn-whatsapp" href="${waUrl(`Hi MOTO., I have a question about:\n${item.title} (${item.sku})\nOption: ${item.kind === 'fashion' ? `Size ${selSize} · ${selColor}` : item.kind === 'perfume' ? selVolume.label : selTier.label}\nPrice: ${fmtPrice(price)}`)}" target="_blank" rel="noopener">
              ASK ON WHATSAPP →
            </a>
          </div>
        </div>
      `;

      sheet.querySelector('#btn-close-detail').addEventListener('click', closeDetailSheet);
      sheet.querySelectorAll('[data-pick-size]').forEach((b) => {
        b.addEventListener('click', () => { selSize = b.dataset.pickSize; render(); });
      });
      sheet.querySelectorAll('[data-pick-color]').forEach((b) => {
        b.addEventListener('click', () => { selColor = b.dataset.pickColor; render(); });
      });
      sheet.querySelectorAll('[data-pick-vol]').forEach((b) => {
        b.addEventListener('click', () => {
          selVolume = item.volumes.find((v) => v.label === b.dataset.pickVol);
          render();
        });
      });
      sheet.querySelectorAll('[data-pick-tier]').forEach((b) => {
        b.addEventListener('click', () => {
          selTier = item.tiers.find((t) => t.id === b.dataset.pickTier);
          render();
        });
      });
      sheet.querySelector('#btn-sheet-add').addEventListener('click', () => {
        if (sold) return;
        let variant = '';
        let key = item.id;
        let tierLabel = '';
        if (item.kind === 'fashion') {
          variant = `Size ${selSize} · ${selColor}`;
          key = `${item.id}::${selSize}::${selColor}`;
        } else if (item.kind === 'perfume') {
          variant = selVolume.label;
          key = `${item.id}::${selVolume.label}`;
        } else if (item.kind === 'ticket') {
          variant = `${selTier.label} · ${item.dateLabel}`;
          tierLabel = selTier.label;
          key = `${item.id}::${selTier.id}`;
        }
        addToBag({
          key,
          itemId: item.id,
          kind: item.kind,
          tierLabel,
          title: item.title,
          variant,
          priceUsd: price,
          image: item.image,
          qty: 1
        });
        closeDetailSheet();
      });
    };

    backdrop.hidden = false;
    sheet.hidden = false;
    syncBodyLock();
    render();
  }

  function closeDetailSheet() {
    document.getElementById('detail-backdrop').hidden = true;
    document.getElementById('detail-sheet').hidden = true;
    syncBodyLock();
  }

  function syncBodyLock() {
    const anyOpen = [
      'detail-sheet',
      'checkout-sheet',
      'search-drawer',
      'modal-panel'
    ].some((id) => {
      const node = document.getElementById(id);
      return node && !node.hidden;
    });
    document.body.classList.toggle('is-scroll-locked', anyOpen);
  }

  /* ---------- CHECKOUT SHEET (Split Rules) ---------- */
  function openCheckoutSheet() {
    const sheet = document.getElementById('checkout-sheet');
    const backdrop = document.getElementById('checkout-backdrop');
    const hasTickets = state.bag.some((l) => l.kind === 'ticket');
    const hasPhysical = state.bag.some((l) => l.kind !== 'ticket');

    let deliveryId = DATA.deliveryOptions[0].id;
    let paymentMethod = 'EcoCash USD';
    let fullName = '';
    let phone = '+263 ';

    const render = () => {
      const subtotal = state.bag.reduce((s, l) => s + l.priceUsd * l.qty, 0);
      const deliveryObj = DATA.deliveryOptions.find((d) => d.id === deliveryId);
      const deliveryFee = hasPhysical ? deliveryObj.fee : 0;
      const total = subtotal + deliveryFee;

      sheet.innerHTML = `
        <div class="sheet-top">
          <span class="mono-label">SINGLE CHECKOUT · ${state.currency}</span>
          <button class="text-close-btn" id="btn-close-checkout">CLOSE ✕</button>
        </div>
        <div class="sheet-scroll">
          <div class="sheet-body">
            <div class="field-stack">
              <label class="option-group-label" for="co-name">Full Name ${hasTickets ? '(Bound to QR Ticket)' : ''}</label>
              <input id="co-name" class="field-input" type="text" placeholder="e.g. Rudo Chidziva" value="${escapeHtml(fullName)}" />
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="co-phone">WhatsApp / Mobile Number</label>
              <input id="co-phone" class="field-input mono-val" type="tel" placeholder="+263 77 123 4567" value="${escapeHtml(phone)}" />
            </div>

            ${hasPhysical ? `
              <div class="field-stack">
                <label class="option-group-label" for="co-delivery">Fashion &amp; Perfume Fulfillment</label>
                <select id="co-delivery" class="field-select">
                  ${DATA.deliveryOptions.map((d) => `
                    <option value="${d.id}" ${d.id === deliveryId ? 'selected' : ''}>
                      ${escapeHtml(d.label)} — ${d.fee === 0 ? 'FREE' : fmtPrice(d.fee)} (${escapeHtml(d.eta)})
                    </option>
                  `).join('')}
                </select>
              </div>
            ` : `
              <div class="mono-label" style="border:1px solid var(--rule-soft);padding:10px;background:var(--bg-surface);">
                DIGITAL ONLY — QR tickets unlock straight inside your Ticket Wallet after payment.
              </div>
            `}

            <div>
              <div class="option-group-label">Payment Method</div>
              <div class="pay-grid">
                <button class="pay-btn ${paymentMethod === 'EcoCash USD' ? 'is-active' : ''}" data-pay="EcoCash USD" type="button">
                  <strong style="font-size:0.84rem;">EcoCash</strong>
                  <span class="pay-btn-sub">Instant prompt</span>
                </button>
                <button class="pay-btn ${paymentMethod === 'InnBucks' ? 'is-active' : ''}" data-pay="InnBucks" type="button">
                  <strong style="font-size:0.84rem;">InnBucks</strong>
                  <span class="pay-btn-sub">Mobile wallet</span>
                </button>
                <button class="pay-btn ${paymentMethod === 'Paynow Card' ? 'is-active' : ''}" data-pay="Paynow Card" type="button">
                  <strong style="font-size:0.84rem;">Visa / ZimSwitch</strong>
                  <span class="pay-btn-sub">Via Paynow</span>
                </button>
                <button class="pay-btn ${paymentMethod === 'Cash on Delivery' ? 'is-active' : ''}" data-pay="Cash on Delivery" type="button" ${hasTickets ? 'disabled' : ''}>
                  <strong style="font-size:0.84rem;">Cash on Delivery</strong>
                  <span class="pay-btn-sub">${hasTickets ? 'Disabled for tickets' : 'Physical orders'}</span>
                </button>
              </div>
            </div>

            <div class="summary-box" style="margin-top:4px;">
              <div class="summary-row"><span>Items</span><span class="mono-val">${fmtPrice(subtotal)}</span></div>
              <div class="summary-row"><span>Delivery</span><span class="mono-val">${deliveryFee === 0 ? 'FREE' : fmtPrice(deliveryFee)}</span></div>
              <div class="summary-row total"><span>TOTAL DUE</span><span>${fmtPrice(total)}</span></div>
            </div>
          </div>
        </div>
        <div class="sheet-footer">
          <button class="btn-accent" id="btn-place-order" style="width:100%;">CONFIRM &amp; PAY ${fmtPrice(total)}</button>
        </div>
      `;

      sheet.querySelector('#btn-close-checkout').addEventListener('click', closeCheckoutSheet);
      sheet.querySelector('#co-name').addEventListener('input', (e) => { fullName = e.target.value; });
      sheet.querySelector('#co-phone').addEventListener('input', (e) => { phone = e.target.value; });
      sheet.querySelector('#co-delivery')?.addEventListener('change', (e) => {
        deliveryId = e.target.value;
        render();
      });
      sheet.querySelectorAll('[data-pay]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.disabled) return;
          paymentMethod = b.dataset.pay;
          render();
        });
      });

      const finalizeOrder = (orderId, cleanName, cleanPhone, deliveryObj, payLabel) => {
        const nowLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const generatedTickets = [];

        state.bag.forEach((line) => {
          if (line.kind === 'ticket') {
            const evt = DATA.items.find((i) => i.id === line.itemId);
            for (let q = 0; q < line.qty; q++) {
              const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
              const tkt = {
                code: `MOTO-${evt.day}${evt.month.slice(0, 1)}-${rand}`,
                eventId: evt.id,
                eventTitle: evt.title,
                tier: line.tierLabel || 'General Access',
                holder: cleanName,
                phone: cleanPhone,
                dateLabel: `${evt.dateLabel} · ${evt.time.split(' ')[0]}`,
                venue: evt.venue,
                used: false,
                usedAt: null,
                purchasedAt: nowLabel
              };
              state.tickets.unshift(tkt);
              generatedTickets.push(tkt);
            }
          }
        });

        const newOrder = {
          id: orderId,
          date: nowLabel,
          status: 'Confirmed',
          fulfillment: hasPhysical ? deliveryObj.label : 'Instant QR Wallet Delivery',
          payment: payLabel,
          customer: cleanName,
          phone: cleanPhone,
          totalUsd: total,
          items: state.bag.map((l) => ({ title: `${l.title} (${l.variant})`, qty: l.qty, kind: l.kind }))
        };
        state.orders.unshift(newOrder);

        const fb = window.MOTO_FIREBASE;
        if (fb?.auth?.currentUser) {
          fb.createOrder(newOrder).catch((err) => console.error('Order sync failed:', err));
          generatedTickets.forEach((tkt) => {
            fb.createTicket(tkt).catch((err) => console.error('Ticket sync failed:', err));
          });
        }

        state.bag = [];
        state.hasPlacedOrder = true;
        saveState();
        closeCheckoutSheet();
        updateBadges();

        if (generatedTickets.length > 0) {
          showToast(`${generatedTickets.length} QR pass${generatedTickets.length > 1 ? 'es' : ''} saved offline!`);
          setRoute('tickets');
        } else {
          showToast(`Order ${orderId} confirmed!`);
          setRoute('orders');
        }
      };

      const renderPaynowPending = (orderId, cleanName, cleanPhone, deliveryObj, payResp) => {
        if (window._motoPaynowPoll) clearInterval(window._motoPaynowPoll);

        sheet.innerHTML = `
          <div class="sheet-top">
            <span class="mono-label">PAYNOW · ${escapeHtml(orderId)}</span>
            <button class="text-close-btn" id="btn-close-paynow">CLOSE ✕</button>
          </div>
          <div class="sheet-scroll">
            <div class="sheet-body">
              <div style="border:1px solid var(--rule);background:var(--bg-tint);padding:14px;">
                <span class="mono-label" style="color:var(--accent);">WAITING FOR PAYMENT</span>
                <h2 class="editorial-h2" style="font-size:1.45rem;margin-top:4px;">${fmtPrice(total)} via ${escapeHtml(paymentMethod)}</h2>
                <p style="margin:8px 0 0;font-size:0.84rem;line-height:1.5;color:var(--ink);">
                  ${payResp.instructions
                    ? escapeHtml(payResp.instructions)
                    : payResp.flow === 'web'
                    ? 'Tap below to complete payment securely on Paynow, then return here.'
                    : `Check your phone (${escapeHtml(cleanPhone)}) for the ${escapeHtml(paymentMethod)} PIN prompt.`}
                </p>
              </div>
              ${payResp.redirectUrl
                ? `<a class="btn-accent" href="${escapeHtml(payResp.redirectUrl)}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none;display:block;">OPEN PAYNOW CHECKOUT →</a>`
                : ''}
              <div id="paynow-status-box" class="mono-label" style="border:1px solid var(--rule-soft);padding:12px;background:var(--bg-surface);color:var(--ink);">
                STATUS: Checking Paynow every 3 seconds…
              </div>
              <button class="btn-solid" id="btn-check-paynow-now" type="button">CHECK PAYMENT STATUS NOW</button>
              <button class="btn-outline" id="btn-cancel-paynow" type="button">CANCEL &amp; GO BACK</button>
            </div>
          </div>
        `;

        const stopPoll = () => {
          if (window._motoPaynowPoll) {
            clearInterval(window._motoPaynowPoll);
            window._motoPaynowPoll = null;
          }
        };

        const checkStatus = async () => {
          const box = sheet.querySelector('#paynow-status-box');
          if (!box) return stopPoll();
          try {
            const url = `${DATA.paynowApiUrl}/api/paynow/status?orderId=${encodeURIComponent(orderId)}&pollUrl=${encodeURIComponent(payResp.pollUrl || '')}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.paid) {
              stopPoll();
              box.textContent = 'STATUS: PAID! Unlocking your order…';
              showToast('Payment confirmed via Paynow!');
              finalizeOrder(orderId, cleanName, cleanPhone, deliveryObj, `${paymentMethod} (Paid)`);
            } else {
              box.textContent = `STATUS: ${String(data.status || 'Awaiting confirmation').toUpperCase()}`;
            }
          } catch {
            box.textContent = 'STATUS: Checking connection to Paynow…';
          }
        };

        sheet.querySelector('#btn-close-paynow').addEventListener('click', () => { stopPoll(); closeCheckoutSheet(); });
        sheet.querySelector('#btn-cancel-paynow').addEventListener('click', () => { stopPoll(); render(); });
        sheet.querySelector('#btn-check-paynow-now').addEventListener('click', checkStatus);

        window._motoPaynowPoll = setInterval(checkStatus, 3000);
        checkStatus();
      };

      sheet.querySelector('#btn-place-order').addEventListener('click', async () => {
        const cleanName = fullName.trim();
        const cleanPhone = phone.trim();
        if (cleanName.length < 2) {
          showToast('Enter your full name');
          return;
        }
        if (cleanPhone.replace(/\D/g, '').length < 9) {
          showToast('Enter a valid Zimbabwe phone number');
          return;
        }

        const orderId = `ORD-${Math.floor(2700 + Math.random() * 7000)}`;

        // Physical-only Cash on Delivery skips Paynow
        if (paymentMethod === 'Cash on Delivery') {
          finalizeOrder(orderId, cleanName, cleanPhone, deliveryObj, paymentMethod);
          return;
        }

        const btn = sheet.querySelector('#btn-place-order');
        btn.disabled = true;
        btn.textContent = 'CONNECTING TO PAYNOW…';

        try {
          const fbUser = window.MOTO_FIREBASE?.auth?.currentUser;
          const res = await fetch(`${DATA.paynowApiUrl}/api/paynow/initiate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId,
              email: fbUser?.email || 'daeydaey37@gmail.com',
              phone: cleanPhone,
              method: paymentMethod,
              amountUsd: total,
              items: state.bag.map((l) => ({ title: `${l.title} (${l.variant})`, amountUsd: l.priceUsd * l.qty })),
              returnUrl: window.location.href
            })
          });
          const payResp = await res.json();
          if (!res.ok || !payResp.ok) {
            showToast(payResp.error || 'Paynow could not start payment');
            btn.disabled = false;
            btn.textContent = `CONFIRM & PAY ${fmtPrice(total)}`;
            return;
          }
          renderPaynowPending(orderId, cleanName, cleanPhone, deliveryObj, payResp);
        } catch (err) {
          console.error('Paynow initiate failed:', err);
          showToast('Could not reach Paynow server');
          btn.disabled = false;
          btn.textContent = `CONFIRM & PAY ${fmtPrice(total)}`;
        }
      });
    };

    backdrop.hidden = false;
    sheet.hidden = false;
    syncBodyLock();
    render();
  }

  function closeCheckoutSheet() {
    if (window._motoPaynowPoll) {
      clearInterval(window._motoPaynowPoll);
      window._motoPaynowPoll = null;
    }
    document.getElementById('checkout-backdrop').hidden = true;
    document.getElementById('checkout-sheet').hidden = true;
    syncBodyLock();
  }

  /* ---------- SEARCH DRAWER ---------- */
  function openSearch() {
    document.getElementById('search-backdrop').hidden = false;
    document.getElementById('search-drawer').hidden = false;
    syncBodyLock();
    const input = document.getElementById('search-input');
    input.value = '';
    renderSearchResults('');
    setTimeout(() => input.focus(), 40);
  }

  function closeSearch() {
    document.getElementById('search-backdrop').hidden = true;
    document.getElementById('search-drawer').hidden = true;
    syncBodyLock();
  }

  function renderSearchResults(q) {
    const query = q.trim().toLowerCase();
    const hits = DATA.items.filter((i) =>
      `${i.title} ${i.subtitle} ${i.category} ${i.sku}`.toLowerCase().includes(query)
    );
    const container = document.getElementById('search-results');
    if (hits.length === 0) {
      container.innerHTML = `<div style="padding:24px 16px;color:var(--ink-muted);font-size:0.86rem;">No matches for “${escapeHtml(q)}”.</div>`;
      return;
    }
    container.innerHTML = hits.map((h) => `
      <button class="search-hit" data-search-open="${h.id}">
        <div class="search-hit-img"><img src="${h.image}" alt="${escapeHtml(h.title)}" /></div>
        <div>
          <div style="font-weight:600;font-size:0.88rem;">${escapeHtml(h.title)}</div>
          <div class="mono-label">${escapeHtml(h.category.toUpperCase())} · ${escapeHtml(h.subtitle)}</div>
        </div>
        <span class="mono-val" style="font-weight:600;font-size:0.8rem;">${fmtPrice(h.priceUsd)}</span>
      </button>
    `).join('');
    container.querySelectorAll('[data-search-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeSearch();
        openDetailSheet(btn.dataset.searchOpen);
      });
    });
  }

  let activeScannerStream = null;
  let activeScannerRaf = null;

  function stopScannerCamera() {
    if (activeScannerRaf) {
      cancelAnimationFrame(activeScannerRaf);
      activeScannerRaf = null;
    }
    if (activeScannerStream) {
      activeScannerStream.getTracks().forEach((t) => t.stop());
      activeScannerStream = null;
    }
  }

  function playScanFeedback(ok) {
    try {
      if (navigator.vibrate) navigator.vibrate(ok ? [60] : [120, 60, 120]);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'square';
      osc.frequency.value = ok ? 880 : 220;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.stop();
        ctx.close().catch(() => {});
      }, ok ? 140 : 220);
    } catch {
      // Audio feedback is optional
    }
  }

  function openModal(html) {
    stopScannerCamera();
    const panel = document.getElementById('modal-panel');
    document.getElementById('modal-backdrop').hidden = false;
    panel.hidden = false;
    syncBodyLock();
    panel.innerHTML = html;
    panel.querySelector('[data-close-modal]')?.addEventListener('click', closeModal);
  }

  function closeModal() {
    stopScannerCamera();
    document.getElementById('modal-backdrop').hidden = true;
    document.getElementById('modal-panel').hidden = true;
    syncBodyLock();
  }

  function openTransferModal(code) {
    const tkt = state.tickets.find((t) => t.code === code);
    if (!tkt) return;
    openModal(`
      <div class="sheet-top">
        <span class="mono-label">TRANSFER PASS · ${escapeHtml(code)}</span>
        <button class="text-close-btn" data-close-modal>CLOSE ✕</button>
      </div>
      <div class="sheet-body">
        <p style="margin:0;font-size:0.84rem;color:var(--ink-muted);line-height:1.45;">
          Reassign this QR pass to a friend’s name and phone number. This prevents duplicate screenshot entry at the gate.
        </p>
        <div class="field-stack">
          <label class="option-group-label" for="tr-name">New Holder Name</label>
          <input id="tr-name" class="field-input" type="text" placeholder="e.g. Nyasha Gumbo" />
        </div>
        <div class="field-stack">
          <label class="option-group-label" for="tr-phone">New Phone Number</label>
          <input id="tr-phone" class="field-input mono-val" type="tel" value="+263 " />
        </div>
        <button class="btn-solid" id="btn-confirm-transfer">CONFIRM TRANSFER</button>
      </div>
    `);
    document.getElementById('btn-confirm-transfer').addEventListener('click', () => {
      const name = document.getElementById('tr-name').value.trim();
      const phone = document.getElementById('tr-phone').value.trim();
      if (!name || phone.replace(/\D/g, '').length < 9) {
        showToast('Provide recipient name & phone');
        return;
      }
      tkt.holder = name;
      tkt.phone = phone;
      const fb = window.MOTO_FIREBASE;
      if (fb?.auth?.currentUser) {
        fb.transferTicket(code, name, phone).catch((err) => console.error('Transfer sync failed:', err));
      }
      saveState();
      closeModal();
      renderTickets();
      showToast(`Transferred to ${name}`);
    });
  }

  function openScannerModal(prefillCode) {
    const getStatsText = () => {
      const used = state.tickets.filter((t) => t.used).length;
      return `${used} / ${state.tickets.length} CHECKED IN`;
    };

    openModal(`
      <div class="sheet-top">
        <span class="mono-label">OWNER GATE SCANNER</span>
        <button class="text-close-btn" data-close-modal>CLOSE ✕</button>
      </div>
      <div class="sheet-body">
        <div class="scanner-stats">
          <span>LIVE DOOR COUNT</span>
          <span id="scan-counter">${getStatsText()}</span>
        </div>

        <div class="scanner-viewport" id="scan-viewport">
          <video id="scan-video" class="scanner-video" playsinline muted hidden></video>
          <div id="scan-reticle" class="scanner-reticle" hidden></div>
          <div id="scan-placeholder" class="scanner-placeholder">
            Tap <strong>START CAMERA</strong> to scan a real QR ticket pass at the door, or type a code below.
          </div>
        </div>
        <canvas id="scan-canvas" hidden></canvas>

        <button class="btn-solid" id="btn-toggle-camera" type="button">START CAMERA SCAN</button>

        <div class="field-stack">
          <label class="option-group-label" for="scan-code-input">Or Enter Ticket Code Manually</label>
          <input id="scan-code-input" class="field-input mono-val" style="text-transform:uppercase;" placeholder="MOTO-CRT-8F42" value="${escapeHtml(prefillCode)}" />
        </div>
        <button class="btn-accent" id="btn-run-scan" style="width:100%;">CHECK IN CODE</button>
        <div id="scan-output"></div>
      </div>
    `);

    const updateCounter = () => {
      const c = document.getElementById('scan-counter');
      if (c) c.textContent = getStatsText();
    };

    let lastScannedCode = '';
    let lastScannedAt = 0;

    const runScan = (forcedCode) => {
      const inputEl = document.getElementById('scan-code-input');
      const code = (forcedCode || inputEl?.value || '').trim().toUpperCase();
      if (inputEl && forcedCode) inputEl.value = code;
      const out = document.getElementById('scan-output');
      if (!out) return;

      const tkt = state.tickets.find((t) => t.code.toUpperCase() === code);
      if (!tkt) {
        playScanFeedback(false);
        out.innerHTML = `<div class="scan-result is-fail">✕ INVALID CODE<br/>No ticket found for ${escapeHtml(code || 'EMPTY')}.</div>`;
        return;
      }
      if (tkt.used) {
        playScanFeedback(false);
        out.innerHTML = `<div class="scan-result is-fail">✕ ALREADY SCANNED at ${escapeHtml(tkt.usedAt)}<br/>DO NOT ADMIT — Duplicate pass for ${escapeHtml(tkt.holder)}.</div>`;
        return;
      }
      const timeNow = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      tkt.used = true;
      tkt.usedAt = timeNow;
      const fb = window.MOTO_FIREBASE;
      if (fb?.isAdminUser && fb.isAdminUser()) {
        fb.markTicketUsed(tkt.code, timeNow).catch((err) => console.error('Gate scan sync failed:', err));
      }
      saveState();
      updateCounter();
      if (state.route === 'tickets') renderTickets();
      updateBadges();
      playScanFeedback(true);
      out.innerHTML = `<div class="scan-result is-ok">✓ VALID — CHECKED IN (${escapeHtml(timeNow)})<br/>${escapeHtml(tkt.tier)} · ${escapeHtml(tkt.holder)}<br/>${escapeHtml(tkt.eventTitle)}</div>`;
    };

    const camBtn = document.getElementById('btn-toggle-camera');
    const video = document.getElementById('scan-video');
    const reticle = document.getElementById('scan-reticle');
    const placeholder = document.getElementById('scan-placeholder');
    const canvas = document.getElementById('scan-canvas');

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        placeholder.textContent = 'Camera API unavailable in this browser. Use manual code input below.';
        return;
      }
      try {
        activeScannerStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false
        });
        video.srcObject = activeScannerStream;
        await video.play();
        video.hidden = false;
        reticle.hidden = false;
        placeholder.hidden = true;
        camBtn.textContent = 'STOP CAMERA';

        const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const tick = async () => {
          if (!activeScannerStream) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            let detected = null;
            if (detector) {
              try {
                const hits = await detector.detect(video);
                if (hits && hits.length > 0) detected = hits[0].rawValue;
              } catch {
                // ignore frame error
              }
            } else if (typeof window.jsQR === 'function') {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const qrResult = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'dontInvert' });
              if (qrResult?.data) detected = qrResult.data;
            }

            if (detected) {
              const now = Date.now();
              if (detected !== lastScannedCode || now - lastScannedAt > 2500) {
                lastScannedCode = detected;
                lastScannedAt = now;
                runScan(detected);
              }
            }
          }
          activeScannerRaf = requestAnimationFrame(tick);
        };
        activeScannerRaf = requestAnimationFrame(tick);
      } catch (err) {
        console.error('Camera error:', err);
        placeholder.hidden = false;
        placeholder.textContent = 'Camera permission denied or unavailable. Use manual code input below.';
      }
    };

    camBtn.addEventListener('click', () => {
      if (activeScannerStream) {
        stopScannerCamera();
        video.hidden = true;
        reticle.hidden = true;
        placeholder.hidden = false;
        camBtn.textContent = 'START CAMERA SCAN';
      } else {
        startCamera();
      }
    });

    document.getElementById('btn-run-scan').addEventListener('click', () => runScan());
    if (prefillCode) runScan(prefillCode);
  }

  function openItemEditorModal(existingItemId) {
    const existing = existingItemId ? DATA.items.find((i) => i.id === existingItemId) : null;
    const isEdit = Boolean(existing);

    const presetImages = [
      { label: 'Jacket', src: './assets/fashion-jacket.jpg' },
      { label: 'Dress', src: './assets/fashion-dress.jpg' },
      { label: 'Sneakers', src: './assets/fashion-sneakers.jpg' },
      { label: 'Shirt', src: './assets/fashion-linen.jpg' },
      { label: 'Cap/Tote', src: './assets/fashion-cap.jpg' },
      { label: 'Oud', src: './assets/perfume-oud.jpg' },
      { label: 'Dark Scent', src: './assets/perfume-smoke.jpg' },
      { label: 'Decants', src: './assets/perfume-decant.jpg' },
      { label: 'Courtyard', src: './assets/hero-concert.jpg' },
      { label: 'Rooftop', src: './assets/event-rooftop.jpg' }
    ];

    let draft = existing
      ? structuredClone(existing)
      : {
          id: '',
          kind: 'fashion',
          category: 'fashion',
          sku: `FSH-${Math.floor(100 + Math.random() * 899)}`,
          title: '',
          subtitle: '',
          image: './assets/fashion-jacket.jpg',
          tag: 'NEW DROP',
          tagTone: 'accent',
          priceUsd: 40,
          stock: 10,
          description: '',
          sizes: ['S', 'M', 'L', 'XL'],
          colors: ['Charcoal'],
          fitNote: 'True to size.',
          volumes: [
            { label: '10ml Decant', priceUsd: 18 },
            { label: '50ml Bottle', priceUsd: 68 }
          ],
          notes: { top: 'Bergamot', heart: 'Cedar', base: 'Amber' },
          authenticity: 'Authentic Sealed / Verified Decant',
          longevity: 90,
          dateLabel: 'FRI 15 JAN',
          month: 'JAN',
          day: '15',
          time: '18:00 — LATE',
          venue: 'Harare, Zimbabwe',
          tiers: [
            { id: 'ga', label: 'General Access', priceUsd: 20, remaining: 50 },
            { id: 'vip', label: 'VIP Deck', priceUsd: 45, remaining: 15 }
          ]
        };

    const render = () => {
      const volText = (draft.volumes || []).map((v) => `${v.label}:${v.priceUsd}`).join(', ');
      const tierText = (draft.tiers || []).map((t) => `${t.label}:${t.priceUsd}:${t.remaining}`).join(', ');

      openModal(`
        <div class="sheet-top">
          <span class="mono-label">${isEdit ? 'EDIT ITEM / EVENT' : 'NEW DROP / EVENT'}</span>
          <button class="text-close-btn" data-close-modal>CLOSE ✕</button>
        </div>
        <div class="sheet-body" style="gap:10px;">
          <div class="field-stack">
            <label class="option-group-label" for="cms-kind">Category</label>
            <select id="cms-kind" class="field-select" ${isEdit ? 'disabled' : ''}>
              <option value="fashion" ${draft.kind === 'fashion' ? 'selected' : ''}>Fashion</option>
              <option value="perfume" ${draft.kind === 'perfume' ? 'selected' : ''}>Perfume / Decant</option>
              <option value="ticket" ${draft.kind === 'ticket' ? 'selected' : ''}>Concert Ticket</option>
            </select>
          </div>
          <div class="field-stack">
            <label class="option-group-label" for="cms-title">Title</label>
            <input id="cms-title" class="field-input" type="text" placeholder="e.g. Heavyweight Boxy Tee" value="${escapeHtml(draft.title)}" />
          </div>
          <div class="field-stack">
            <label class="option-group-label" for="cms-subtitle">Subtitle</label>
            <input id="cms-subtitle" class="field-input" type="text" placeholder="Short tagline" value="${escapeHtml(draft.subtitle || '')}" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field-stack">
              <label class="option-group-label" for="cms-price">Price (USD)</label>
              <input id="cms-price" class="field-input mono-val" type="number" step="0.5" min="1" value="${escapeHtml(draft.priceUsd)}" />
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="cms-stock">Stock Qty</label>
              <input id="cms-stock" class="field-input mono-val" type="number" min="0" value="${escapeHtml(draft.stock ?? 10)}" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="field-stack">
              <label class="option-group-label" for="cms-sku">SKU</label>
              <input id="cms-sku" class="field-input mono-val" type="text" value="${escapeHtml(draft.sku)}" />
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="cms-tag">Badge Tag</label>
              <input id="cms-tag" class="field-input mono-val" type="text" placeholder="NEW DROP" value="${escapeHtml(draft.tag || '')}" />
            </div>
          </div>
          <div class="field-stack">
            <label class="option-group-label" for="cms-image">Image URL (or pick preset below)</label>
            <input id="cms-image" class="field-input mono-val" style="font-size:0.74rem;" type="text" value="${escapeHtml(draft.image)}" />
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px;">
              ${presetImages.map((p) => `<button type="button" class="opt-btn ${draft.image === p.src ? 'is-active' : ''}" data-preset-img="${p.src}" style="padding:4px 7px;font-size:0.58rem;">${p.label}</button>`).join('')}
            </div>
          </div>

          ${draft.kind === 'fashion' ? `
            <div class="field-stack">
              <label class="option-group-label" for="cms-sizes">Sizes (comma separated)</label>
              <input id="cms-sizes" class="field-input mono-val" type="text" value="${escapeHtml((draft.sizes || []).join(', '))}" />
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="cms-colors">Colors (comma separated)</label>
              <input id="cms-colors" class="field-input" type="text" value="${escapeHtml((draft.colors || []).join(', '))}" />
            </div>
          ` : ''}

          ${draft.kind === 'perfume' ? `
            <div class="field-stack">
              <label class="option-group-label" for="cms-vols">Volumes (Label:USD, comma separated)</label>
              <input id="cms-vols" class="field-input mono-val" style="font-size:0.74rem;" type="text" value="${escapeHtml(volText)}" />
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="cms-notes">Notes (Top / Heart / Base)</label>
              <input id="cms-notes" class="field-input" type="text" value="${escapeHtml(`${draft.notes?.top || ''} / ${draft.notes?.heart || ''} / ${draft.notes?.base || ''}`)}" />
            </div>
          ` : ''}

          ${draft.kind === 'ticket' ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="field-stack">
                <label class="option-group-label" for="cms-date">Date (e.g. FRI 15 JAN)</label>
                <input id="cms-date" class="field-input mono-val" type="text" value="${escapeHtml(draft.dateLabel || '')}" />
              </div>
              <div class="field-stack">
                <label class="option-group-label" for="cms-time">Time</label>
                <input id="cms-time" class="field-input mono-val" type="text" value="${escapeHtml(draft.time || '')}" />
              </div>
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="cms-venue">Venue</label>
              <input id="cms-venue" class="field-input" type="text" value="${escapeHtml(draft.venue || '')}" />
            </div>
            <div class="field-stack">
              <label class="option-group-label" for="cms-tiers">Tiers (Name:USD:Qty, comma separated)</label>
              <input id="cms-tiers" class="field-input mono-val" style="font-size:0.74rem;" type="text" value="${escapeHtml(tierText)}" />
            </div>
          ` : ''}

          <div class="field-stack">
            <label class="option-group-label" for="cms-desc">Description</label>
            <textarea id="cms-desc" class="field-input" rows="2" placeholder="Describe the fit, scent, or lineup…">${escapeHtml(draft.description || '')}</textarea>
          </div>

          <button class="btn-accent" id="btn-cms-save" style="width:100%;">${isEdit ? 'SAVE CHANGES' : 'PUBLISH TO STORE'}</button>
          ${isEdit ? `<button class="btn-outline" id="btn-cms-delete" style="width:100%;color:var(--accent);border-color:var(--accent);">DELETE ITEM</button>` : ''}
        </div>
      `);

      const panel = document.getElementById('modal-panel');
      const syncCommon = () => {
        draft.title = panel.querySelector('#cms-title').value.trim();
        draft.subtitle = panel.querySelector('#cms-subtitle').value.trim();
        draft.priceUsd = Number(panel.querySelector('#cms-price').value) || 0;
        draft.stock = Number(panel.querySelector('#cms-stock').value) || 0;
        draft.sku = panel.querySelector('#cms-sku').value.trim().toUpperCase() || draft.sku;
        draft.tag = panel.querySelector('#cms-tag').value.trim().toUpperCase();
        draft.image = panel.querySelector('#cms-image').value.trim() || './assets/fashion-jacket.jpg';
        draft.description = panel.querySelector('#cms-desc').value.trim();
      };

      panel.querySelector('#cms-kind')?.addEventListener('change', (e) => {
        syncCommon();
        draft.kind = e.target.value;
        draft.category = draft.kind === 'fashion' ? 'fashion' : draft.kind === 'perfume' ? 'perfumes' : 'tickets';
        draft.sku = `${draft.kind === 'fashion' ? 'FSH' : draft.kind === 'perfume' ? 'PRF' : 'TKT'}-${Math.floor(100 + Math.random() * 899)}`;
        render();
      });

      panel.querySelectorAll('[data-preset-img]').forEach((b) => {
        b.addEventListener('click', () => {
          syncCommon();
          draft.image = b.dataset.presetImg;
          render();
        });
      });

      panel.querySelector('#btn-cms-save').addEventListener('click', () => {
        syncCommon();
        if (!draft.title || draft.priceUsd <= 0) {
          showToast('Enter a title and valid USD price');
          return;
        }
        draft.category = draft.kind === 'fashion' ? 'fashion' : draft.kind === 'perfume' ? 'perfumes' : 'tickets';
        if (draft.kind === 'fashion') {
          draft.sizes = (panel.querySelector('#cms-sizes').value || 'S, M, L').split(',').map((s) => s.trim()).filter(Boolean);
          draft.colors = (panel.querySelector('#cms-colors').value || 'Black').split(',').map((s) => s.trim()).filter(Boolean);
        } else if (draft.kind === 'perfume') {
          const parsedVols = panel.querySelector('#cms-vols').value.split(',').map((pair) => {
            const [lbl, p] = pair.split(':').map((x) => x.trim());
            return lbl && Number(p) > 0 ? { label: lbl, priceUsd: Number(p) } : null;
          }).filter(Boolean);
          if (parsedVols.length > 0) draft.volumes = parsedVols;
          const [top, heart, base] = (panel.querySelector('#cms-notes').value || '').split('/').map((s) => s.trim());
          draft.notes = { top: top || 'Fresh Citrus', heart: heart || 'Cedarwood', base: base || 'Amber Musk' };
        } else if (draft.kind === 'ticket') {
          draft.dateLabel = panel.querySelector('#cms-date').value.trim().toUpperCase() || 'TBA';
          const parts = draft.dateLabel.split(/\s+/);
          draft.day = parts.find((p) => /^\d{1,2}$/.test(p)) || '15';
          draft.month = parts.find((p) => /^[A-Z]{3}$/.test(p) && !['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].includes(p)) || 'JAN';
          draft.time = panel.querySelector('#cms-time').value.trim() || '18:00 — LATE';
          draft.venue = panel.querySelector('#cms-venue').value.trim() || 'Harare';
          const parsedTiers = panel.querySelector('#cms-tiers').value.split(',').map((chunk, i) => {
            const [lbl, p, rem] = chunk.split(':').map((x) => x.trim());
            return lbl && Number(p) > 0 ? { id: `tier-${i}`, label: lbl, priceUsd: Number(p), remaining: Number(rem) || 20 } : null;
          }).filter(Boolean);
          if (parsedTiers.length > 0) draft.tiers = parsedTiers;
        }

        if (!isEdit) {
          const slug = draft.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);
          draft.id = `${draft.kind.slice(0, 4)}-${slug}-${Math.floor(10 + Math.random() * 89)}`;
          state.customItems = [draft, ...(state.customItems || [])];
        } else {
          const customIdx = (state.customItems || []).findIndex((c) => c.id === draft.id);
          if (customIdx >= 0) {
            state.customItems[customIdx] = draft;
          } else {
            state.itemOverrides = state.itemOverrides || {};
            state.itemOverrides[draft.id] = draft;
          }
        }

        applyCatalogState();
        saveState();

        const fb = window.MOTO_FIREBASE;
        if (fb?.isAdminUser && fb.isAdminUser()) {
          fb.saveCatalogItem({ ...draft, soldOut: isSoldOut(draft.id) }).catch((err) => console.error('CMS Firestore save failed:', err));
        }

        closeModal();
        renderCurrentView();
        showToast(isEdit ? `Updated: ${draft.title}` : `Published: ${draft.title}`);
      });

      panel.querySelector('#btn-cms-delete')?.addEventListener('click', () => {
        state.customItems = (state.customItems || []).filter((c) => c.id !== draft.id);
        state.deletedIds = [...new Set([...(state.deletedIds || []), draft.id])];
        const fb = window.MOTO_FIREBASE;
        if (fb?.isAdminUser && fb.isAdminUser()) {
          fb.deleteCatalogItem(draft.id).catch((err) => console.error('Delete failed:', err));
        }
        applyCatalogState();
        saveState();
        closeModal();
        renderCurrentView();
        showToast(`Deleted: ${draft.title}`);
      });
    };

    render();
  }

  function openInventoryModal() {
    const render = () => {
      openModal(`
        <div class="sheet-top">
          <span class="mono-label">STOCK, RATE &amp; DISPATCH</span>
          <button class="text-close-btn" data-close-modal>CLOSE ✕</button>
        </div>
        <div class="sheet-body" style="gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--rule);background:var(--bg-tint);">
            <span class="mono-label" style="color:var(--ink);">1 USD → ZiG</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <input id="zig-rate-input" class="field-input mono-val" type="number" step="0.1" min="1" style="width:76px;padding:5px 7px;font-size:0.78rem;" value="${escapeHtml(DATA.rateZiG)}" />
              <button class="btn-solid-sm" id="btn-save-rate" style="padding:6px 10px;font-size:0.58rem;">SET</button>
            </div>
          </div>

          <button class="btn-accent" id="btn-inv-new-item" style="width:100%;">+ NEW DROP / EVENT</button>

          <div class="option-group-label" style="margin:6px 0 0;">Catalog (${DATA.items.length})</div>
          ${DATA.items.map((item) => {
            const sold = isSoldOut(item.id);
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--rule-soft);">
                <div style="min-width:0;">
                  <div style="font-size:0.82rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(item.title)}</div>
                  <div class="mono-label">${escapeHtml(item.sku)} · ${fmtPrice(item.priceUsd)}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button class="btn-outline" data-edit-item="${item.id}" style="padding:6px 8px;font-size:0.58rem;">EDIT</button>
                  <button class="${sold ? 'btn-solid-sm' : 'btn-outline'}" data-toggle-sold="${item.id}" style="padding:6px 8px;font-size:0.58rem;">
                    ${sold ? 'OUT' : 'LIVE'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}

          <div class="option-group-label" style="margin:12px 0 0;">Advance Order Status</div>
          ${state.orders.slice(0, 4).map((o) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--rule-soft);">
              <span class="mono-val" style="font-size:0.74rem;">${escapeHtml(o.id)} — ${escapeHtml(o.status)}</span>
              <button class="btn-outline" data-advance-order="${escapeHtml(o.id)}" style="padding:5px 8px;font-size:0.58rem;">NEXT →</button>
            </div>
          `).join('')}
        </div>
      `);

      const panel = document.getElementById('modal-panel');
      panel.querySelector('#btn-save-rate').addEventListener('click', () => {
        const val = Number(panel.querySelector('#zig-rate-input').value);
        if (val > 0) {
          state.rateZiG = val;
          DATA.rateZiG = val;
          saveState();
          renderCurrentView();
          showToast(`Rate updated: 1 USD = ${val} ZiG`);
        }
      });

      panel.querySelector('#btn-inv-new-item').addEventListener('click', () => openItemEditorModal(null));
      panel.querySelectorAll('[data-edit-item]').forEach((btn) => {
        btn.addEventListener('click', () => openItemEditorModal(btn.dataset.editItem));
      });

      panel.querySelectorAll('[data-toggle-sold]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.toggleSold;
          let nowSoldOut = false;
          if (isSoldOut(id)) {
            state.soldOutIds = state.soldOutIds.filter((x) => x !== id);
            nowSoldOut = false;
          } else {
            state.soldOutIds.push(id);
            nowSoldOut = true;
          }
          const fb = window.MOTO_FIREBASE;
          if (fb?.isAdminUser && fb.isAdminUser()) {
            fb.setCatalogSoldOut(id, nowSoldOut).catch((err) => console.error('Stock sync failed:', err));
          }
          saveState();
          renderCurrentView();
          render();
        });
      });

      const flow = ['Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];
      panel.querySelectorAll('[data-advance-order]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const o = state.orders.find((x) => x.id === btn.dataset.advanceOrder);
          if (!o) return;
          const idx = flow.indexOf(o.status);
          o.status = flow[Math.min(idx + 1, flow.length - 1)];
          const fb = window.MOTO_FIREBASE;
          if (fb?.isAdminUser && fb.isAdminUser()) {
            fb.updateOrderStatus(o.id, o.status).catch((err) => console.error('Status sync failed:', err));
          }
          saveState();
          renderCurrentView();
          render();
        });
      });
    };
    render();
  }

  /* =====================================================================
     MOTO. DINE — Editorial Harare & Bulawayo Guide + Styled Google Map
     ===================================================================== */
  let dineMapInstance = null;
  let mapsScriptPromise = null;
  let mapsApiErrorMsg = '';

  const MOTO_MAP_STYLE = [
    { elementType: 'geometry', stylers: [{ color: '#f0ebe1' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#5d574f' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#faf8f4' }] },
    { featureType: 'poi.park', elementType: 'geometry.fill', stylers: [{ color: '#dfe3d5' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#faf8f4' }] },
    { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#e6dfd0' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#d8c9b0' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#d5dce0' }] },
    { featureType: 'poi.business', stylers: [{ visibility: 'off' }] }
  ];

  function getAllRestaurants() {
    const base = DATA.restaurants || [];
    const custom = state.customRestaurants || [];
    const seen = new Set();
    const out = [];
    [...custom, ...base].forEach((r) => {
      if (r && r.id && !seen.has(r.id)) {
        seen.add(r.id);
        out.push(r);
      }
    });
    return out;
  }

  function getRestaurantReviews(spot) {
    const seed = Array.isArray(spot.reviews) ? spot.reviews : [];
    const localMap = (state.restaurantReviews || {})[spot.id] || [];
    const byUid = new Map();
    seed.forEach((r) => byUid.set(r.uid || r.author, r));
    localMap.forEach((r) => byUid.set(r.uid || r.author, r));
    return Array.from(byUid.values());
  }

  function getLocalRatingInfo(spot) {
    const list = getRestaurantReviews(spot);
    if (list.length === 0) return { avg: Number(spot.googleRating || 4.5).toFixed(1), count: 0 };
    const sum = list.reduce((acc, r) => acc + Number(r.rating || 5), 0);
    return { avg: (sum / list.length).toFixed(1), count: list.length };
  }

  function loadGoogleMapsScript() {
    if (window.google && window.google.maps) return Promise.resolve();
    if (mapsScriptPromise) return mapsScriptPromise;
    if (!DATA.mapsClientKey) {
      return Promise.reject(new Error('Maps API key is not configured.'));
    }
    mapsScriptPromise = new Promise((resolve, reject) => {
      window.gm_authFailure = () => {
        mapsApiErrorMsg = 'Google Maps authentication or referrer limit blocked this map load.';
        reject(new Error(mapsApiErrorMsg));
      };
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(DATA.mapsClientKey)}`;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        mapsApiErrorMsg = 'Could not load Google Maps (offline or blocked). Showing list directions instead.';
        reject(new Error(mapsApiErrorMsg));
      };
      document.head.appendChild(s);
    });
    return mapsScriptPromise;
  }

  function renderDine() {
    const el = document.getElementById('view-dine');
    if (!state.dineCity) state.dineCity = 'Harare';
    if (!state.dineMode) state.dineMode = 'list';
    if (!state.dineVibe) state.dineVibe = 'ALL';

    const vibes = ['ALL', 'DATE NIGHT', 'BRAAI & GRILL', 'CAFES & WIFI', 'PRE-SHOW', 'LATE NIGHT', 'SOLAR'];
    const citySpots = getAllRestaurants().filter((r) => r.city === state.dineCity);
    const filtered = citySpots.filter((r) => {
      if (state.dineVibe === 'ALL') return true;
      return (r.vibes || []).includes(state.dineVibe);
    });

    const lead = state.dineMode === 'list' ? (filtered.find((r) => r.featured) || filtered[0]) : null;
    const rest = lead ? filtered.filter((r) => r.id !== lead.id) : filtered;

    el.innerHTML = `
      <header class="dine-header">
        <span class="mono-label">LOCAL TRUST GUIDE · ${escapeHtml(state.dineCity.toUpperCase())}</span>
        <div class="dine-title-row">
          <h1 class="editorial-h1 dine-headline">Eat Well.<br/>Rated Local.</h1>
          <span class="mono-label" style="color:var(--accent);">${filtered.length} ${filtered.length === 1 ? 'SPOT' : 'SPOTS'}</span>
        </div>
      </header>

      <div class="dine-controls">
        <div class="seg-switch" role="group" aria-label="City selector">
          <button class="seg-btn ${state.dineCity === 'Harare' ? 'is-active' : ''}" data-dine-city="Harare">HARARE</button>
          <button class="seg-btn ${state.dineCity === 'Bulawayo' ? 'is-active' : ''}" data-dine-city="Bulawayo">BULAWAYO</button>
        </div>
        <div class="seg-switch" role="group" aria-label="View mode">
          <button class="seg-btn ${state.dineMode === 'list' ? 'is-active' : ''}" data-dine-mode="list">LIST</button>
          <button class="seg-btn ${state.dineMode === 'map' ? 'is-active' : ''}" data-dine-mode="map">MAP</button>
        </div>
      </div>

      <div class="vibe-strip" role="tablist">
        ${vibes.map((v) => `
          <button class="vibe-tab ${state.dineVibe === v ? 'is-active' : ''}" data-dine-vibe="${v}" role="tab" aria-selected="${state.dineVibe === v}">${v}</button>
        `).join('')}
      </div>

      ${state.dineMode === 'map' ? `
        <div id="map-alert" class="map-error-banner" role="alert" ${mapsApiErrorMsg ? '' : 'hidden'}>${escapeHtml(mapsApiErrorMsg)}</div>
        <div class="dine-map-wrap">
          <div id="dine-map-canvas" class="dine-map-canvas"></div>
          <div id="map-pin-preview" hidden></div>
        </div>
      ` : `
        ${filtered.length === 0 ? `
          <div class="page-pad">
            <div class="empty-state">
              <p style="margin:0;color:var(--ink-muted);">No spots match this vibe yet in ${escapeHtml(state.dineCity)}.</p>
              <button class="btn-solid-sm" id="btn-reset-dine">SHOW ALL SPOTS</button>
            </div>
          </div>
        ` : `
          ${lead ? (() => {
            const info = getLocalRatingInfo(lead);
            return `
              <button class="dine-lead" data-open-place="${lead.id}" type="button">
                <div class="dine-lead-media">
                  <img src="${escapeHtml(lead.image)}" alt="${escapeHtml(lead.name)}" />
                  <span class="img-tag is-accent">MOTO. PICK · ${escapeHtml(lead.suburb.toUpperCase())}</span>
                </div>
                <div class="dine-lead-body">
                  <div class="dine-lead-top">
                    <span class="mono-label">${escapeHtml(lead.cuisine.toUpperCase())}</span>
                    <div class="rating-ledger">
                      <span class="rating-local">★ ${info.avg} LOCAL (${info.count})</span>
                      <span class="rating-google">G ${Number(lead.googleRating || 4.5).toFixed(1)}</span>
                    </div>
                  </div>
                  <h2 class="dine-lead-name">${escapeHtml(lead.name)}</h2>
                  <p class="dine-lead-summary">${escapeHtml(lead.summary)}</p>
                  <div class="dine-tags-row" style="margin-top:4px;">
                    <span class="dine-chip is-power">⚡ ${escapeHtml(lead.power)}</span>
                    <span class="dine-chip">AVG ${fmtPrice(lead.avgHeadUsd)} / HEAD</span>
                    ${(lead.payments || []).slice(0, 2).map((p) => `<span class="dine-chip">${escapeHtml(p)}</span>`).join('')}
                  </div>
                </div>
              </button>
            `;
          })() : ''}

          <div class="dine-grid">
            ${rest.map((spot) => {
              const info = getLocalRatingInfo(spot);
              return `
                <button class="dine-card" data-open-place="${spot.id}" type="button">
                  <div class="dine-card-media">
                    <img src="${escapeHtml(spot.image)}" alt="${escapeHtml(spot.name)}" loading="lazy" />
                  </div>
                  <div class="dine-card-body">
                    <span class="mono-label">${escapeHtml(spot.suburb.toUpperCase())}</span>
                    <div class="dine-card-name">${escapeHtml(spot.name)}</div>
                    <div class="dine-card-cuisine">${escapeHtml(spot.cuisine)}</div>
                    <div class="dine-tags-row">
                      <span class="dine-chip is-power">⚡ ${escapeHtml((spot.power || '').replace(' Backup', ''))}</span>
                      ${spot.wifi ? '<span class="dine-chip">WI-FI</span>' : ''}
                    </div>
                    <div class="dine-card-foot">
                      <span class="mono-val" style="font-size:0.74rem;font-weight:600;">${fmtPrice(spot.avgHeadUsd)} / head</span>
                      <span class="mono-val" style="font-size:0.68rem;color:var(--accent);font-weight:600;">★ ${info.avg}</span>
                    </div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        `}
      `}

      <section class="dine-suggest-bar" aria-label="Suggest a restaurant">
        <div>
          <span class="mono-label" style="color:var(--accent);">COMMUNITY POWERED</span>
          <div style="font-family:var(--font-display);font-size:1.15rem;font-weight:600;margin-top:2px;">Know a spot we missed?</div>
        </div>
        <button class="btn-inv-outline" id="btn-suggest-spot" style="white-space:nowrap;">+ SUGGEST</button>
      </section>
    `;

    el.querySelectorAll('[data-dine-city]').forEach((b) => {
      b.addEventListener('click', () => {
        state.dineCity = b.dataset.dineCity;
        saveState();
        renderDine();
      });
    });

    el.querySelectorAll('[data-dine-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        state.dineMode = b.dataset.dineMode;
        saveState();
        renderDine();
      });
    });

    el.querySelectorAll('[data-dine-vibe]').forEach((b) => {
      b.addEventListener('click', () => {
        state.dineVibe = b.dataset.dineVibe;
        saveState();
        renderDine();
      });
    });

    el.querySelectorAll('[data-open-place]').forEach((b) => {
      b.addEventListener('click', () => openRestaurantSheet(b.dataset.openPlace));
    });

    el.querySelector('#btn-reset-dine')?.addEventListener('click', () => {
      state.dineVibe = 'ALL';
      saveState();
      renderDine();
    });

    el.querySelector('#btn-suggest-spot')?.addEventListener('click', openSuggestSpotModal);

    if (state.dineMode === 'map') {
      initDineMap(filtered);
    }
  }

  function initDineMap(spots) {
    const canvas = document.getElementById('dine-map-canvas');
    const alertEl = document.getElementById('map-alert');
    const preview = document.getElementById('map-pin-preview');
    if (!canvas) return;

    const cityCenter = state.dineCity === 'Bulawayo'
      ? { lat: -20.185, lng: 28.602 }
      : { lat: -17.795, lng: 31.055 };

    loadGoogleMapsScript()
      .then(() => {
        if (!document.getElementById('dine-map-canvas')) return;
        if (alertEl) alertEl.hidden = true;
        dineMapInstance = new window.google.maps.Map(canvas, {
          center: cityCenter,
          zoom: 12,
          styles: MOTO_MAP_STYLE,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy'
        });

        spots.forEach((spot) => {
          const marker = new window.google.maps.Marker({
            position: { lat: Number(spot.lat), lng: Number(spot.lng) },
            map: dineMapInstance,
            title: spot.name,
            icon: {
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 9,
              fillColor: '#C83E2B',
              fillOpacity: 1,
              strokeColor: '#FAF8F4',
              strokeWeight: 2.5
            }
          });
          marker.addListener('click', () => {
            if (!preview) return;
            const info = getLocalRatingInfo(spot);
            preview.hidden = false;
            preview.innerHTML = `
              <button class="map-pin-card" data-map-open="${spot.id}" type="button" style="text-align:left;width:100%;">
                <div class="map-pin-card-img"><img src="${escapeHtml(spot.image)}" alt="${escapeHtml(spot.name)}" /></div>
                <div class="map-pin-card-body">
                  <span class="mono-label">${escapeHtml(spot.suburb.toUpperCase())} · ★ ${info.avg}</span>
                  <div style="font-family:var(--font-display);font-weight:700;font-size:1.05rem;line-height:1.1;">${escapeHtml(spot.name)}</div>
                  <div class="mono-label" style="color:var(--accent);">${fmtPrice(spot.avgHeadUsd)} / head · VIEW &amp; REVIEWS →</div>
                </div>
              </button>
            `;
            preview.querySelector('[data-map-open]').addEventListener('click', () => openRestaurantSheet(spot.id));
          });
        });
      })
      .catch((err) => {
        if (alertEl) {
          alertEl.hidden = false;
          alertEl.textContent = err.message || 'Map unavailable right now — switch to LIST view for all spots and Google Maps direction links.';
        }
      });
  }

  function openRestaurantSheet(placeId) {
    const spot = getAllRestaurants().find((r) => r.id === placeId);
    if (!spot) return;

    const sheet = document.getElementById('detail-sheet');
    const backdrop = document.getElementById('detail-backdrop');

    const renderSheet = () => {
      const reviews = getRestaurantReviews(spot);
      const info = getLocalRatingInfo(spot);
      const gMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name}, ${spot.address}`)}`;

      sheet.innerHTML = `
        <div class="sheet-top">
          <span class="mono-label">${escapeHtml(spot.city.toUpperCase())} / ${escapeHtml(spot.suburb.toUpperCase())}</span>
          <button class="text-close-btn" id="btn-close-dine-sheet">CLOSE ✕</button>
        </div>
        <div class="sheet-scroll">
          <div class="sheet-hero">
            <img src="${escapeHtml(spot.image)}" alt="${escapeHtml(spot.name)}" />
            <span class="img-tag ${spot.featured ? 'is-accent' : 'is-dark'}">${spot.featured ? 'MOTO. PICK' : escapeHtml(spot.suburb.toUpperCase())}</span>
          </div>
          <div class="sheet-body">
            <div>
              <div class="rating-ledger" style="margin-bottom:8px;">
                <span class="rating-local">★ ${info.avg} LOCAL (${info.count})</span>
                <span class="rating-google">GOOGLE ${Number(spot.googleRating || 4.5).toFixed(1)}</span>
              </div>
              <h2 class="editorial-h2" style="font-size:1.6rem;">${escapeHtml(spot.name)}</h2>
              <div class="mono-label" style="margin-top:4px;">${escapeHtml(spot.cuisine)} · ${escapeHtml(spot.hours || '')}</div>
            </div>

            <p style="margin:0;font-size:0.86rem;line-height:1.5;color:var(--ink-muted);">${escapeHtml(spot.summary)}</p>

            <div class="reality-grid">
              <div class="reality-cell">
                <span class="mono-label">POWER</span>
                <span class="reality-val" style="color:var(--ok);">⚡ ${escapeHtml(spot.power)}</span>
              </div>
              <div class="reality-cell">
                <span class="mono-label">AVG / HEAD</span>
                <span class="reality-val mono-val">${fmtPrice(spot.avgHeadUsd)}</span>
              </div>
              <div class="reality-cell">
                <span class="mono-label">PAYMENTS</span>
                <span class="reality-val">${escapeHtml((spot.payments || []).join(' · '))}</span>
              </div>
              <div class="reality-cell">
                <span class="mono-label">PARKING / WI-FI</span>
                <span class="reality-val">${escapeHtml(spot.parking)}${spot.wifi ? ' · Wi-Fi' : ''}</span>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <a class="btn-outline" href="${gMapsUrl}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none;font-size:0.62rem;">OPEN IN MAPS →</a>
              <a class="btn-whatsapp-sm" href="${waUrl(`Hi ${spot.name}, found you on MOTO. Dine — I’d like to check availability / book a table.`)}" target="_blank" rel="noopener" style="font-size:0.62rem;">WHATSAPP →</a>
            </div>

            <div style="border-top:1px solid var(--rule);padding-top:14px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="mono-label" style="color:var(--ink);">COMMUNITY REVIEWS (${reviews.length})</span>
                <button class="btn-solid-sm" id="btn-write-review" style="padding:6px 10px;font-size:0.58rem;">+ DROP REVIEW</button>
              </div>
              ${reviews.length === 0
                ? `<div class="mono-label">No community reviews yet — be the first.</div>`
                : reviews.map((rv) => `
                    <article class="review-item">
                      <div class="review-head">
                        <strong style="font-size:0.84rem;">${escapeHtml(rv.author)}</strong>
                        <span class="review-stars">${'★'.repeat(Math.round(rv.rating || 5))}${'☆'.repeat(5 - Math.round(rv.rating || 5))}</span>
                      </div>
                      <div class="mono-label">${escapeHtml(rv.dateLabel || rv.date || '')}${rv.pricePaidUsd ? ` · PAID ${fmtPrice(rv.pricePaidUsd)}` : ''}</div>
                      <p style="margin:2px 0 0;font-size:0.82rem;line-height:1.45;color:var(--ink);">${escapeHtml(rv.comment)}</p>
                      ${(rv.tags || []).length > 0 ? `<div class="dine-tags-row">${rv.tags.map((t) => `<span class="dine-chip">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
                    </article>
                  `).join('')}
            </div>
          </div>
        </div>
      `;

      sheet.querySelector('#btn-close-dine-sheet').addEventListener('click', closeDetailSheet);
      sheet.querySelector('#btn-write-review').addEventListener('click', () => openReviewModal(spot, renderSheet));
    };

    backdrop.hidden = false;
    sheet.hidden = false;
    syncBodyLock();
    renderSheet();

    // Hydrate live reviews from Firestore in the background
    const fb = window.MOTO_FIREBASE;
    if (fb?.fetchRestaurantReviews) {
      fb.fetchRestaurantReviews(spot.id)
        .then((cloudReviews) => {
          if (cloudReviews && cloudReviews.length > 0) {
            state.restaurantReviews = state.restaurantReviews || {};
            state.restaurantReviews[spot.id] = cloudReviews;
            saveState();
            if (!sheet.hidden) renderSheet();
          }
        })
        .catch(() => {});
    }
  }

  function openReviewModal(spot, onSaved) {
    const tagOptions = ['Backup Power', 'Fast Wi-Fi', 'Good Portions', 'Takes EcoCash', 'Takes InnBucks', 'Safe Parking', 'Great Vibe', 'Slow Service'];
    let rating = 5;
    let selectedTags = new Set();

    openModal(`
      <div class="sheet-top">
        <span class="mono-label">REVIEW · ${escapeHtml(spot.name)}</span>
        <button class="text-close-btn" data-close-modal>CLOSE ✕</button>
      </div>
      <div class="sheet-body" style="gap:12px;">
        <div>
          <div class="option-group-label">Your Rating</div>
          <div class="star-picker">
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-pick-btn ${n === rating ? 'is-active' : ''}" data-pick-star="${n}">${n} ★</button>`).join('')}
          </div>
        </div>
        <div class="field-stack">
          <label class="option-group-label" for="rev-price">Approx. Spend Per Head (USD, optional)</label>
          <input id="rev-price" class="field-input mono-val" type="number" min="1" placeholder="e.g. 15" />
        </div>
        <div>
          <div class="option-group-label">Trust Tags</div>
          <div class="option-row">
            ${tagOptions.map((t) => `<button type="button" class="opt-btn" data-rev-tag="${escapeHtml(t)}" style="padding:6px 9px;font-size:0.62rem;">${escapeHtml(t)}</button>`).join('')}
          </div>
        </div>
        <div class="field-stack">
          <label class="option-group-label" for="rev-comment">Honest Note</label>
          <textarea id="rev-comment" class="field-input" rows="3" placeholder="How was the food, service, power, and vibe?"></textarea>
        </div>
        <button class="btn-accent" id="btn-submit-review" style="width:100%;">POST COMMUNITY REVIEW</button>
      </div>
    `);

    const panel = document.getElementById('modal-panel');
    panel.querySelectorAll('[data-pick-star]').forEach((b) => {
      b.addEventListener('click', () => {
        rating = Number(b.dataset.pickStar);
        panel.querySelectorAll('[data-pick-star]').forEach((x) => x.classList.toggle('is-active', Number(x.dataset.pickStar) === rating));
      });
    });
    panel.querySelectorAll('[data-rev-tag]').forEach((b) => {
      b.addEventListener('click', () => {
        const tag = b.dataset.revTag;
        if (selectedTags.has(tag)) selectedTags.delete(tag);
        else selectedTags.add(tag);
        b.classList.toggle('is-active', selectedTags.has(tag));
      });
    });

    panel.querySelector('#btn-submit-review').addEventListener('click', async () => {
      const comment = panel.querySelector('#rev-comment').value.trim();
      const priceVal = Number(panel.querySelector('#rev-price').value) || null;
      if (comment.length < 4) {
        showToast('Write a quick honest note first');
        return;
      }

      const fb = window.MOTO_FIREBASE;
      let user = fb?.auth?.currentUser || null;
      if (!user && fb?.signInGoogle) {
        user = await handleSignIn();
      }

      const nowLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const reviewObj = {
        uid: user?.uid || 'local-guest',
        author: user?.displayName || 'Local Diner',
        rating,
        pricePaidUsd: priceVal,
        tags: Array.from(selectedTags),
        comment,
        dateLabel: nowLabel
      };

      state.restaurantReviews = state.restaurantReviews || {};
      const list = (state.restaurantReviews[spot.id] || []).filter((r) => r.uid !== reviewObj.uid);
      list.unshift(reviewObj);
      state.restaurantReviews[spot.id] = list;
      saveState();

      if (user && fb?.submitRestaurantReview) {
        fb.submitRestaurantReview(spot.id, reviewObj).catch((err) => console.error('Review sync failed:', err));
      }

      closeModal();
      showToast('Review posted! Thanks for helping the community.');
      onSaved?.();
      if (state.route === 'dine') renderDine();
    });
  }

  function openSuggestSpotModal() {
    openModal(`
      <div class="sheet-top">
        <span class="mono-label">SUGGEST A SPOT</span>
        <button class="text-close-btn" data-close-modal>CLOSE ✕</button>
      </div>
      <div class="sheet-body" style="gap:10px;">
        <div class="field-stack">
          <label class="option-group-label" for="sug-city">City</label>
          <select id="sug-city" class="field-select">
            <option value="Harare" ${state.dineCity === 'Harare' ? 'selected' : ''}>Harare</option>
            <option value="Bulawayo" ${state.dineCity === 'Bulawayo' ? 'selected' : ''}>Bulawayo</option>
          </select>
        </div>
        <div class="field-stack">
          <label class="option-group-label" for="sug-name">Restaurant / Cafe Name</label>
          <input id="sug-name" class="field-input" type="text" placeholder="e.g. Amanzi Restaurant" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="field-stack">
            <label class="option-group-label" for="sug-suburb">Suburb</label>
            <input id="sug-suburb" class="field-input" type="text" placeholder="e.g. Chisipite" />
          </div>
          <div class="field-stack">
            <label class="option-group-label" for="sug-avg">Avg $/Head</label>
            <input id="sug-avg" class="field-input mono-val" type="number" min="2" value="15" />
          </div>
        </div>
        <div class="field-stack">
          <label class="option-group-label" for="sug-cuisine">Cuisine / Style</label>
          <input id="sug-cuisine" class="field-input" type="text" placeholder="e.g. Braai & Cocktail Garden" />
        </div>
        <div class="field-stack">
          <label class="option-group-label" for="sug-power">Power Backup</label>
          <select id="sug-power" class="field-select">
            <option value="Full Solar + Gen">Full Solar + Generator</option>
            <option value="Full Solar">Full Solar</option>
            <option value="Generator Backup">Generator Backup</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>
        <button class="btn-accent" id="btn-submit-spot" style="width:100%;">ADD TO ${escapeHtml(state.dineCity.toUpperCase())} GUIDE</button>
      </div>
    `);

    const panel = document.getElementById('modal-panel');
    panel.querySelector('#btn-submit-spot').addEventListener('click', async () => {
      const city = panel.querySelector('#sug-city').value;
      const name = panel.querySelector('#sug-name').value.trim();
      const suburb = panel.querySelector('#sug-suburb').value.trim();
      const avgHeadUsd = Number(panel.querySelector('#sug-avg').value) || 12;
      const cuisine = panel.querySelector('#sug-cuisine').value.trim() || 'Local Dining';
      const power = panel.querySelector('#sug-power').value;
      if (!name || !suburb) {
        showToast('Enter restaurant name and suburb');
        return;
      }

      const fb = window.MOTO_FIREBASE;
      let user = fb?.auth?.currentUser || null;
      if (!user && fb?.signInGoogle) {
        user = await handleSignIn();
      }

      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);
      const baseCoords = city === 'Bulawayo'
        ? { lat: -20.18 + (Math.random() - 0.5) * 0.04, lng: 28.60 + (Math.random() - 0.5) * 0.04 }
        : { lat: -17.80 + (Math.random() - 0.5) * 0.05, lng: 31.05 + (Math.random() - 0.5) * 0.05 };

      const spot = {
        id: `place-${city === 'Bulawayo' ? 'byo' : 'hre'}-${slug}-${Math.floor(10 + Math.random() * 89)}`,
        city,
        suburb,
        name,
        cuisine,
        image: city === 'Bulawayo' ? './assets/dine-veranda.jpg' : './assets/dine-courtyard.jpg',
        featured: false,
        avgHeadUsd,
        googleRating: 4.5,
        lat: Number(baseCoords.lat.toFixed(5)),
        lng: Number(baseCoords.lng.toFixed(5)),
        hours: 'Daily · 10:00–22:00',
        power,
        payments: ['USD Cash', 'EcoCash'],
        parking: 'On-Site',
        wifi: true,
        whatsapp: '263717242424',
        vibes: ['DATE NIGHT', 'SOLAR'],
        address: `${suburb}, ${city}`,
        summary: `Community-submitted spot in ${suburb}, ${city}. Leave a review to help locals know what’s good.`,
        reviews: []
      };

      state.customRestaurants = [spot, ...(state.customRestaurants || [])];
      state.dineCity = city;
      state.dineVibe = 'ALL';
      saveState();

      if (user && fb?.addRestaurant) {
        fb.addRestaurant(spot).catch((err) => console.error('Spot sync failed:', err));
      }

      closeModal();
      setRoute('dine');
      showToast(`Added ${name} to ${city}!`);
    });
  }

  /* ---------- Global Wire-Up & PWA Service Worker ---------- */
  document.getElementById('btn-brand-home').addEventListener('click', () => setRoute('home'));
  document.getElementById('btn-open-orders')?.addEventListener('click', () => setRoute('orders'));
  document.getElementById('btn-footer-orders')?.addEventListener('click', () => setRoute('orders'));
  document.getElementById('btn-open-search').addEventListener('click', openSearch);
  document.getElementById('btn-close-search').addEventListener('click', closeSearch);
  document.getElementById('search-backdrop').addEventListener('click', closeSearch);
  document.getElementById('detail-backdrop').addEventListener('click', closeDetailSheet);
  document.getElementById('checkout-backdrop').addEventListener('click', closeCheckoutSheet);
  document.getElementById('modal-backdrop').addEventListener('click', closeModal);

  document.getElementById('search-input').addEventListener('input', (e) => {
    renderSearchResults(e.target.value);
  });

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => setRoute(btn.dataset.route));
  });

  document.querySelectorAll('.curr-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
      saveState();
      renderCurrentView();
      showToast(`Prices switched to ${state.currency}`);
    });
  });

  /* PWA install prompt */
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  document.getElementById('btn-install-pwa').addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    } else {
      showToast('Use browser menu → Add to Home Screen');
    }
    document.getElementById('install-bar').hidden = true;
    state.installDismissed = true;
    saveState();
  });

  document.getElementById('btn-dismiss-install').addEventListener('click', () => {
    document.getElementById('install-bar').hidden = true;
    state.installDismissed = true;
    saveState();
  });

  /* Register service worker for offline-first Ticket Wallet */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  /* ---------- Firebase Auth & Firestore (moto-db) Live Sync ---------- */
  let unsubUserData = null;

  function initFirebaseBridge() {
    const fb = window.MOTO_FIREBASE;
    if (!fb || fb._initialized) return;
    fb._initialized = true;

    // Pull public catalog soldOut flags and owner-added items without requiring sign-in
    fb.fetchCatalogSnapshot()
      .then((docs) => {
        if (Array.isArray(docs) && docs.length > 0) {
          state.soldOutIds = docs.filter((d) => d.soldOut === true).map((d) => d.id);
          docs.forEach((docItem) => {
            const existsLocal = BASE_ITEMS.some((b) => b.id === docItem.id);
            if (existsLocal) {
              state.itemOverrides = state.itemOverrides || {};
              state.itemOverrides[docItem.id] = {
                ...(state.itemOverrides[docItem.id] || {}),
                title: docItem.title,
                subtitle: docItem.subtitle,
                priceUsd: docItem.priceUsd,
                stock: docItem.stock,
                image: docItem.image
              };
            } else if (!(state.customItems || []).some((c) => c.id === docItem.id)) {
              state.customItems = [
                {
                  ...docItem,
                  tag: 'LIVE DROP',
                  tagTone: 'accent',
                  description: docItem.subtitle || '',
                  sizes: docItem.kind === 'fashion' ? ['S', 'M', 'L', 'XL'] : undefined,
                  colors: docItem.kind === 'fashion' ? ['Standard'] : undefined,
                  fitNote: docItem.kind === 'fashion' ? 'True to size.' : undefined,
                  volumes: docItem.kind === 'perfume' ? [{ label: 'Standard', priceUsd: docItem.priceUsd }] : undefined,
                  notes: docItem.kind === 'perfume' ? { top: 'Signature', heart: 'Blend', base: 'Warm' } : undefined,
                  authenticity: docItem.kind === 'perfume' ? 'Authentic Stock' : undefined,
                  longevity: docItem.kind === 'perfume' ? 90 : undefined,
                  dateLabel: docItem.kind === 'ticket' ? 'UPCOMING' : undefined,
                  month: docItem.kind === 'ticket' ? 'NEW' : undefined,
                  day: docItem.kind === 'ticket' ? '★' : undefined,
                  time: docItem.kind === 'ticket' ? '18:00 — LATE' : undefined,
                  venue: docItem.kind === 'ticket' ? 'Harare, Zimbabwe' : undefined,
                  tiers: docItem.kind === 'ticket' ? [{ id: 'ga', label: 'General Access', priceUsd: docItem.priceUsd, remaining: docItem.stock ?? 20 }] : undefined
                },
                ...(state.customItems || [])
              ];
            }
          });
          applyCatalogState();
          saveState();
          renderCurrentView();
        }
      })
      .catch(() => {
        // Keep local catalog snapshot gracefully if offline or empty
      });

    fb.onAuthStateChanged((user) => {
      if (unsubUserData) {
        unsubUserData();
        unsubUserData = null;
      }
      if (!user) {
        renderCurrentView();
        return;
      }
      unsubUserData = fb.subscribeUserData(user, {
        onOrders: (cloudOrders) => {
          if (cloudOrders.length > 0) {
            state.orders = cloudOrders;
            saveState();
            if (state.route === 'orders') renderOrders();
          }
        },
        onTickets: (cloudTickets) => {
          if (cloudTickets.length > 0) {
            state.tickets = cloudTickets;
            saveState();
            updateBadges();
            if (state.route === 'tickets') renderTickets();
          }
        }
      });
      renderCurrentView();
    });
  }

  window.addEventListener('moto-firebase-ready', initFirebaseBridge);
  initFirebaseBridge();

  /* Initial render */
  setRoute(state.route || 'home');
})();
