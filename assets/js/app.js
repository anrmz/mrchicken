/* ==========================================================================
   Mister Chicken — application logic
   Frontend-only prototype. Requests are stored in localStorage.
   ========================================================================== */
(function () {
  'use strict';

  const DATA = window.MC_DATA;
  const I18N = window.MC_I18N;
  if (!DATA || !I18N) return;

  const { STORAGE, categories, products, statusGroups } = DATA;
  const productById = new Map(products.map(function (p) { return [p.id, p]; }));
  const categoryById = new Map(categories.map(function (c) { return [c.id, c]; }));

  const MIN_QTY = 0.5;
  const MAX_QTY = 999;
  const STEP = 0.5;
  const DEFAULT_QTY = 5;

  const state = {
    lang: 'fr',
    view: 'catalogue',
    search: '',
    category: 'all',
    basket: {},
    note: '',
    customer: {},
    orders: [],
    dashFilter: 'all',
    orderSearch: '',
    lastOrderId: null,
    currentOrderId: null,
    currentOrderSource: 'customer',
    currentProductId: null,
    detailQty: DEFAULT_QTY,
    proposalOrderId: null
  };

  let pendingConfirm = null;
  let toastTimer = null;

  /* ------------------------------ persistence ----------------------------- */
  function readJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* Storage can be unavailable (private mode); the demo still works in memory. */
    }
  }

  function saveOrders() { writeJSON(STORAGE.orders, state.orders); }
  function saveBasket() { writeJSON(STORAGE.basket, state.basket); }
  function saveNote() { writeJSON(STORAGE.note, state.note); }
  function saveCustomer() { writeJSON(STORAGE.customer, state.customer); }
  function saveLang() { writeJSON(STORAGE.lang, state.lang); }

  /* ------------------------------- language ------------------------------- */
  function t(key, params) {
    const dict = I18N[state.lang] || I18N.fr;
    let text = dict[key];
    if (text == null) text = I18N.fr[key];
    if (text == null) text = key;
    if (params) {
      Object.keys(params).forEach(function (name) {
        text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), params[name]);
      });
    }
    return text;
  }

  function locale() {
    if (state.lang === 'en') return 'en-GB';
    if (state.lang === 'ar') return 'ar-MA-u-nu-latn';
    return 'fr-FR';
  }

  function numberFormat(options) {
    try {
      return new Intl.NumberFormat(locale(), options);
    } catch (err) {
      return new Intl.NumberFormat('fr-FR', options);
    }
  }

  function formatQty(value) {
    return numberFormat({ maximumFractionDigits: 1 }).format(value);
  }

  function formatWeight(value) {
    return formatQty(value) + ' ' + t('kg');
  }

  function toDate(value) {
    if (value instanceof Date) return value;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const parts = value.split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date(value);
  }

  function formatDate(value, withTime) {
    const date = toDate(value);
    if (isNaN(date.getTime())) return '';
    const options = { day: '2-digit', month: 'short', year: 'numeric' };
    if (withTime) {
      options.hour = '2-digit';
      options.minute = '2-digit';
    }
    try {
      return new Intl.DateTimeFormat(locale(), options).format(date);
    } catch (err) {
      return date.toLocaleDateString();
    }
  }

  function todayISO() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function nowISO() {
    return new Date().toISOString();
  }

  /* -------------------------------- helpers ------------------------------- */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function norm(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function clampQty(value) {
    const n = Math.round(Number(value) * 2) / 2;
    if (!isFinite(n) || n < MIN_QTY) return MIN_QTY;
    if (n > MAX_QTY) return MAX_QTY;
    return n;
  }

  function icon(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function localized(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[state.lang] || obj.fr || obj.en || obj.ar || '';
  }

  function triple(value) {
    return { fr: value, en: value, ar: value };
  }

  function statusBadge(status) {
    return '<span class="status-badge status-' + esc(status) + '">' + esc(t('status_' + status)) + '</span>';
  }

  function statusTone(status) {
    if (status === 'new' || status === 'review') return 'is-gold';
    if (status === 'proposal' || status === 'proposal_rejected') return 'is-amber';
    if (status === 'delivered' || status === 'confirmed') return 'is-green';
    if (status === 'cancelled') return 'is-red';
    return '';
  }

  function byLabel(by) {
    if (by === 'supplier') return t('bySupplier');
    if (by === 'customer') return t('byCustomer');
    return t('bySystem');
  }

  function applyTranslations() {
    const html = document.documentElement;
    html.lang = state.lang;
    html.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('metaTitle');

    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', t('metaDesc'));

    $$('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    $$('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    $$('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
    $$('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });

    const langSelect = $('#langSelect');
    if (langSelect) langSelect.value = state.lang;

    const dateInput = $('#preferredDate');
    if (dateInput) dateInput.min = todayISO();

    updateConfirmText();
  }

  /* ------------------------------- catalogue ------------------------------ */
  function filteredProducts() {
    const query = norm(state.search.trim());
    return products.filter(function (product) {
      if (state.category !== 'all' && product.category !== state.category) return false;
      if (!query) return true;
      const haystack = [
        product.name.fr, product.name.en, product.name.ar,
        product.desc.fr, product.desc.en, product.desc.ar
      ].join(' ');
      return norm(haystack).indexOf(query) !== -1;
    });
  }

  function chipMarkup(id, label, count, active) {
    return '<button class="chip' + (active === id ? ' is-active' : '') + '" type="button" data-category="' +
      esc(id) + '" aria-pressed="' + (active === id) + '">' + esc(label) +
      ' <span class="chip-count">' + count + '</span></button>';
  }

  function renderChips() {
    const wrap = $('#categoryChips');
    if (!wrap) return;
    const html = [chipMarkup('all', t('allProducts'), products.length, state.category)];
    categories.forEach(function (category) {
      const count = products.filter(function (p) { return p.category === category.id; }).length;
      html.push(chipMarkup(category.id, localized(category.label), count, state.category));
    });
    wrap.innerHTML = html.join('');
  }

  function basketQty(id) {
    return state.basket[id] || 0;
  }

  function productCard(product) {
    const name = localized(product.name);
    const desc = localized(product.desc);
    const category = categoryById.get(product.category);
    const qty = basketQty(product.id);
    const inBasket = qty > 0;

    let control;
    if (inBasket) {
      control = '<div class="mini-stepper">' +
        '<button type="button" data-action="dec-basket" data-id="' + product.id + '" aria-label="' + esc(t('decreaseQty')) + '">' + icon('minus') + '</button>' +
        '<span>' + formatWeight(qty) + '</span>' +
        '<button type="button" data-action="inc-basket" data-id="' + product.id + '" aria-label="' + esc(t('increaseQty')) + '">' + icon('plus') + '</button>' +
        '</div>';
    } else {
      control = '<button class="btn btn-primary btn-add" type="button" data-action="add-basket" data-id="' + product.id + '">' +
        icon('plus') + '<span>' + esc(t('add')) + '</span></button>';
    }

    return '<article class="product-card' + (inBasket ? ' in-basket' : '') + '">' +
      '<button class="product-media" type="button" data-action="open-product" data-id="' + product.id + '" aria-label="' + esc(t('viewProduct', { name: name })) + '">' +
      '<span class="category-pill">' + esc(category ? localized(category.label) : '') + '</span>' +
      '<img class="product-photo" src="imgs/products/' + esc(product.image) + '.webp" alt="" width="400" height="400" loading="lazy" decoding="async">' +
      '</button>' +
      '<div class="product-body">' +
      '<h3><button class="product-name-btn" type="button" data-action="open-product" data-id="' + product.id + '">' + esc(name) + '</button></h3>' +
      '<p>' + esc(desc) + '</p>' +
      '<div class="product-foot"><span class="unit">' + esc(t('perKg')) + '</span>' + control + '</div>' +
      '</div>' +
      '</article>';
  }

  function renderProducts() {
    const grid = $('#productGrid');
    if (!grid) return;
    const list = filteredProducts();

    if (list.length === 0) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' +
        '<span class="empty-icon">' + icon('search') + '</span>' +
        '<h3>' + esc(t('noProductsTitle')) + '</h3>' +
        '<p>' + esc(t('noProductsDesc')) + '</p>' +
        '<button class="btn btn-secondary" type="button" data-action="reset-filters">' + esc(t('resetFilters')) + '</button>' +
        '</div>';
    } else {
      grid.innerHTML = list.map(productCard).join('');
    }

    const count = $('#resultCount');
    if (count) count.textContent = formatQty(list.length) + ' ' + t('references');
  }

  /* -------------------------------- basket -------------------------------- */
  function basketItems() {
    return products
      .filter(function (product) { return basketQty(product.id) > 0; })
      .map(function (product) { return { product: product, qty: basketQty(product.id) }; });
  }

  function basketTotal() {
    return basketItems().reduce(function (sum, item) { return sum + item.qty; }, 0);
  }

  function addToBasket(id, qty) {
    if (!productById.has(id)) return;
    state.basket[id] = clampQty(basketQty(id) + qty);
    saveBasket();
    renderProducts();
    renderBasket();
  }

  function changeBasketQty(id, delta) {
    if (!productById.has(id)) return;
    const next = Math.round((basketQty(id) + delta) * 2) / 2;
    if (next <= 0) {
      delete state.basket[id];
    } else {
      state.basket[id] = clampQty(next);
    }
    saveBasket();
    renderProducts();
    renderBasket();
  }

  function setBasketQty(id, value) {
    if (!productById.has(id)) return;
    const qty = clampQty(value);
    state.basket[id] = qty;
    saveBasket();
    renderProducts();
    renderBasket();
  }

  function removeFromBasket(id) {
    if (!state.basket[id]) return;
    delete state.basket[id];
    saveBasket();
    renderProducts();
    renderBasket();
  }

  function clearBasket() {
    state.basket = {};
    state.note = '';
    saveBasket();
    saveNote();
    renderProducts();
    renderBasket();
  }

  function basketLineMarkup(item) {
    const name = localized(item.product.name);
    return '<div class="basket-line">' +
      '<img class="basket-thumb" src="imgs/products/' + esc(item.product.image) + '.webp" alt="" width="44" height="44" loading="lazy">' +
      '<div class="basket-line-main">' +
      '<div class="basket-line-top"><b>' + esc(name) + '</b>' +
      '<button class="remove-btn" type="button" data-action="remove-basket" data-id="' + item.product.id + '" aria-label="' + esc(t('remove') + ' — ' + name) + '">' + icon('trash') + '</button></div>' +
      '<div class="basket-line-bottom">' +
      '<div class="qty-stepper">' +
      '<button type="button" data-action="dec-basket" data-id="' + item.product.id + '" aria-label="' + esc(t('decreaseQty')) + '">' + icon('minus') + '</button>' +
      '<input class="qty-input" type="number" inputmode="decimal" min="' + MIN_QTY + '" max="' + MAX_QTY + '" step="' + STEP + '" value="' + item.qty + '" data-id="' + item.product.id + '" aria-label="' + esc(t('quantityKg') + ' — ' + name) + '">' +
      '<span class="unit-suffix">' + esc(t('kg')) + '</span>' +
      '<button type="button" data-action="inc-basket" data-id="' + item.product.id + '" aria-label="' + esc(t('increaseQty')) + '">' + icon('plus') + '</button>' +
      '</div>' +
      '<span class="line-weight">' + formatWeight(item.qty) + '</span>' +
      '</div></div></div>';
  }

  function basketMarkup(suffix) {
    const items = basketItems();
    if (items.length === 0) {
      return '<div class="basket-empty">' +
        '<span class="empty-icon">' + icon('box') + '</span>' +
        '<h3>' + esc(t('basketEmptyTitle')) + '</h3>' +
        '<p>' + esc(t('basketEmptyDesc')) + '</p>' +
        '</div>';
    }

    return '<div class="basket-lines">' + items.map(basketLineMarkup).join('') + '</div>' +
      '<div class="basket-summary"><span>' + esc(t('totalWeight')) + '</span><strong>' + formatWeight(basketTotal()) + '</strong></div>' +
      '<div class="note-field"><label for="basketNote-' + suffix + '">' + esc(t('deliveryNote')) + '</label>' +
      '<textarea id="basketNote-' + suffix + '" data-role="basket-note" rows="2" maxlength="500" placeholder="' + esc(t('deliveryNotePlaceholder')) + '">' + esc(state.note) + '</textarea></div>' +
      '<button class="btn btn-primary btn-block" type="button" data-action="open-request">' + esc(t('sendRequest')) + icon('arrow-right') + '</button>' +
      '<p class="basket-hint">' + icon('shield') + '<span>' + esc(t('noPaymentNote')) + '</span></p>' +
      '<div class="basket-clear"><button class="link-btn" type="button" data-action="clear-basket">' + esc(t('clearRequest')) + '</button></div>';
  }

  function renderBasket() {
    const items = basketItems();
    const count = items.length;
    const badge = $('#basketCount');
    if (badge) badge.textContent = String(count);

    const desktop = $('#basketDesktopBody');
    if (desktop) desktop.innerHTML = basketMarkup('desktop');

    const dialog = $('#basketDialogBody');
    if (dialog) dialog.innerHTML = basketMarkup('dialog');

    updateMobileCart();
  }

  function updateMobileCart() {
    const cart = $('#mobileCart');
    if (!cart) return;
    const items = basketItems();
    const show = state.view === 'catalogue' && items.length > 0;
    cart.hidden = !show;
    if (!show) return;
    const weight = $('#mobileCartWeight');
    const label = $('#mobileCartItems');
    if (weight) weight.textContent = formatWeight(basketTotal());
    if (label) label.textContent = formatQty(items.length) + ' ' + t('references');
  }

  /* -------------------------------- orders -------------------------------- */
  function findOrder(id) {
    return state.orders.filter(function (order) { return order.id === id; })[0] || null;
  }

  function sortedOrders() {
    return state.orders.slice().sort(function (a, b) {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  function orderTotal(order) {
    return order.items.reduce(function (sum, item) { return sum + Number(item.qty || 0); }, 0);
  }

  function orderItemNames(order, limit) {
    const names = order.items.map(function (item) {
      const product = productById.get(item.id);
      return product ? localized(product.name) : '';
    }).filter(Boolean);
    if (names.length <= limit) return names.join(', ');
    return names.slice(0, limit).join(', ') + ' ' + t('moreItems', { n: names.length - limit });
  }

  function demoTag(order) {
    return order.demo ? '<span class="demo-tag">' + esc(t('sampleBadge')) + '</span>' : '';
  }

  function nextAction(order) {
    switch (order.status) {
      case 'new':
        return { type: 'advance', label: t('actionReview'), cls: 'btn-primary' };
      case 'review':
        return { type: 'propose', label: t('actionPropose'), cls: 'btn-primary' };
      case 'accepted':
        return { type: 'advance', label: t('actionConfirm'), cls: 'btn-primary' };
      case 'proposal_rejected':
        return { type: 'propose', label: t('actionRevise'), cls: 'btn-primary' };
      case 'confirmed':
        return { type: 'advance', label: t('actionPrepare'), cls: 'btn-primary' };
      case 'preparing':
        return { type: 'advance', label: t('actionReady'), cls: 'btn-primary' };
      case 'ready':
        return { type: 'advance', label: t('actionDeliver'), cls: 'btn-primary' };
      default:
        return null;
    }
  }

  function actionButton(order) {
    const action = nextAction(order);
    if (!action) {
      if (order.status === 'proposal') {
        return '<span class="waiting-chip">' + icon('clock') + esc(t('waitingCustomer')) + '</span>';
      }
      return '';
    }
    return '<button class="btn ' + action.cls + ' btn-sm" type="button" data-action="' + action.type +
      '" data-id="' + esc(order.id) + '">' + esc(action.label) + '</button>';
  }

  /* ---------------------------- customer orders --------------------------- */
  function customerRow(order) {
    return '<tr>' +
      '<td><div class="ref-cell"><button class="ref-link" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(order.ref) + '</button>' + demoTag(order) + '</div></td>' +
      '<td class="date-cell">' + esc(formatDate(order.createdAt)) + '</td>' +
      '<td class="items-cell">' + esc(orderItemNames(order, 2)) + '</td>' +
      '<td class="weight-cell">' + formatWeight(orderTotal(order)) + '</td>' +
      '<td>' + statusBadge(order.status) + '</td>' +
      '<td class="action-cell"><button class="btn btn-secondary btn-sm" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(t('actionDetails')) + '</button></td>' +
      '</tr>';
  }

  function customerCard(order) {
    return '<article class="order-card">' +
      '<div class="order-card-head">' +
      '<div class="order-card-ref"><button class="ref-link" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(order.ref) + '</button>' + demoTag(order) + '</div>' +
      statusBadge(order.status) +
      '</div>' +
      '<div class="order-card-items">' + esc(orderItemNames(order, 3)) + '</div>' +
      '<div class="order-card-meta"><span>' + esc(t('tableDate')) + ' <strong>' + esc(formatDate(order.createdAt)) + '</strong></span>' +
      '<span>' + esc(t('tableWeight')) + ' <strong>' + formatWeight(orderTotal(order)) + '</strong></span></div>' +
      '<div class="order-card-foot"><span></span><button class="btn btn-secondary btn-sm" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(t('actionDetails')) + '</button></div>' +
      '</article>';
  }

  function renderOrders() {
    const list = sortedOrders();
    const body = $('#customerOrdersBody');
    const cards = $('#customerOrdersCards');
    if (body) body.innerHTML = list.map(customerRow).join('');
    if (cards) cards.innerHTML = list.map(customerCard).join('');

    const empty = $('#ordersEmpty');
    const table = $('#ordersTableWrap');
    const has = list.length > 0;
    if (empty) empty.hidden = has;
    if (table) table.hidden = !has;
  }

  /* ------------------------------- dashboard ------------------------------ */
  function groupCount(group) {
    if (group === 'all') return state.orders.length;
    const statuses = statusGroups[group] || [];
    return state.orders.filter(function (order) {
      return statuses.indexOf(order.status) !== -1;
    }).length;
  }

  function filteredDashOrders() {
    const query = norm(state.orderSearch.trim());
    return sortedOrders().filter(function (order) {
      if (state.dashFilter !== 'all') {
        const statuses = statusGroups[state.dashFilter] || [];
        if (statuses.indexOf(order.status) === -1) return false;
      }
      if (!query) return true;
      return norm([order.ref, order.business, order.contact, order.phone, order.city].join(' ')).indexOf(query) !== -1;
    });
  }

  function renderDashboardStats() {
    const map = {
      statTotalValue: 'all',
      statNewValue: 'new',
      statAwaitingValue: 'awaiting',
      statPreparingValue: 'preparing',
      statReadyValue: 'ready',
      statDeliveredValue: 'delivered'
    };
    Object.keys(map).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.textContent = String(groupCount(map[id]));
    });

    $$('[data-status-filter]').forEach(function (card) {
      const active = card.getAttribute('data-status-filter') === state.dashFilter;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-pressed', String(active));
    });
  }

  function renderDashboardFilters() {
    const wrap = $('#dashboardFilters');
    if (!wrap) return;
    const groups = [
      ['all', t('filterAll')],
      ['new', t('filterNew')],
      ['awaiting', t('filterAwaiting')],
      ['preparing', t('filterPreparing')],
      ['ready', t('filterReady')],
      ['delivered', t('filterDelivered')]
    ];
    wrap.innerHTML = groups.map(function (pair) {
      const key = pair[0];
      const active = state.dashFilter === key;
      return '<button class="chip' + (active ? ' is-active' : '') + '" type="button" data-filter="' + key +
        '" aria-pressed="' + active + '">' + esc(pair[1]) +
        ' <span class="chip-count">' + groupCount(key) + '</span></button>';
    }).join('');
  }

  function dashboardRow(order) {
    return '<tr>' +
      '<td><div class="ref-cell"><button class="ref-link" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(order.ref) + '</button>' + demoTag(order) + '</div></td>' +
      '<td><div class="client-cell"><strong>' + esc(order.business) + '</strong><span>' + esc(order.contact) + ' · ' + esc(order.phone) + '</span></div></td>' +
      '<td class="items-cell">' + esc(orderItemNames(order, 2)) + '</td>' +
      '<td class="weight-cell">' + formatWeight(orderTotal(order)) + '</td>' +
      '<td class="date-cell">' + esc(formatDate(order.createdAt)) + '</td>' +
      '<td>' + statusBadge(order.status) + '</td>' +
      '<td class="action-cell">' + actionButton(order) +
      '<button class="btn btn-secondary btn-sm" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(t('actionDetails')) + '</button></td>' +
      '</tr>';
  }

  function dashboardCard(order) {
    return '<article class="order-card">' +
      '<div class="order-card-head">' +
      '<div class="order-card-ref"><button class="ref-link" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(order.ref) + '</button>' + demoTag(order) + '</div>' +
      statusBadge(order.status) +
      '</div>' +
      '<div class="order-card-customer">' + esc(order.business) + '</div>' +
      '<div class="order-card-contact">' + esc(order.contact) + ' · ' + esc(order.phone) + '</div>' +
      '<div class="order-card-items">' + esc(orderItemNames(order, 3)) + '</div>' +
      '<div class="order-card-meta"><span>' + esc(t('tableWeight')) + ' <strong>' + formatWeight(orderTotal(order)) + '</strong></span>' +
      '<span>' + esc(t('tableDate')) + ' <strong>' + esc(formatDate(order.createdAt)) + '</strong></span></div>' +
      '<div class="order-card-foot">' + (actionButton(order) || '<span></span>') +
      '<button class="btn btn-secondary btn-sm" type="button" data-action="open-order" data-id="' + esc(order.id) + '">' + esc(t('actionDetails')) + '</button></div>' +
      '</article>';
  }

  function renderDashboard() {
    renderDashboardStats();
    renderDashboardFilters();

    const list = filteredDashOrders();
    const body = $('#dashboardOrdersBody');
    const cards = $('#dashboardOrdersCards');
    if (body) body.innerHTML = list.map(dashboardRow).join('');
    if (cards) cards.innerHTML = list.map(dashboardCard).join('');

    const empty = $('#dashboardEmpty');
    const table = $('#dashboardTableWrap');
    const has = list.length > 0;
    if (empty) empty.hidden = has;
    if (table) table.hidden = !has;
  }

  /* -------------------------------- dialogs ------------------------------- */
  function showDialog(id) {
    const dialog = document.getElementById(id);
    if (!dialog) return;
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    document.body.classList.add('dialog-open');
  }

  function closeDialog(id) {
    const dialog = id ? document.getElementById(id) : null;
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    if (!document.querySelector('dialog[open]')) document.body.classList.remove('dialog-open');
  }

  function toast(message, isError) {
    const el = $('#toast');
    const text = $('#toastText');
    if (!el || !text) return;
    text.textContent = message;
    el.classList.toggle('is-error', !!isError);
    el.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('is-visible'); }, 3400);
  }

  /* --------------------------- product details ---------------------------- */
  function renderProductDialog(id, qty) {
    const product = productById.get(id);
    if (!product) return;
    state.currentProductId = id;
    state.detailQty = clampQty(qty);

    const name = localized(product.name);
    const desc = localized(product.desc);
    const category = categoryById.get(product.category);
    const content = $('#productDialogContent');
    if (!content) return;

    content.innerHTML =
      '<button class="icon-btn dialog-close" type="button" data-action="close-dialog" data-dialog="productDialog" aria-label="' + esc(t('close')) + '">' + icon('x') + '</button>' +
      '<div class="product-detail-grid">' +
      '<div class="product-detail-media">' +
      '<span class="category-pill">' + esc(category ? localized(category.label) : '') + '</span>' +
      '<img src="imgs/products/' + esc(product.image) + '.webp" alt="' + esc(name) + '" width="600" height="600">' +
      '</div>' +
      '<div class="product-detail-body">' +
      '<p class="eyebrow">' + esc(t('productDetailEyebrow')) + '</p>' +
      '<h2 id="productDialogTitle">' + esc(name) + '</h2>' +
      '<p>' + esc(desc) + '</p>' +
      '<div class="detail-facts">' +
      '<div class="detail-fact"><span>' + esc(t('saleUnit')) + '</span><strong>' + esc(t('saleUnitValue')) + '</strong></div>' +
      '<div class="detail-fact"><span>' + esc(t('validationLabel')) + '</span><strong>' + esc(t('validationValue')) + '</strong></div>' +
      '</div>' +
      '<div class="detail-qty"><label for="detailQty">' + esc(t('quantityKg')) + '</label>' +
      '<div class="qty-stepper">' +
      '<button type="button" data-action="detail-dec" aria-label="' + esc(t('decreaseQty')) + '">' + icon('minus') + '</button>' +
      '<input id="detailQty" type="number" inputmode="decimal" min="' + MIN_QTY + '" max="' + MAX_QTY + '" step="' + STEP + '" value="' + state.detailQty + '" aria-label="' + esc(t('quantityKg')) + '">' +
      '<span class="unit-suffix">' + esc(t('kg')) + '</span>' +
      '<button type="button" data-action="detail-inc" aria-label="' + esc(t('increaseQty')) + '">' + icon('plus') + '</button>' +
      '</div></div>' +
      '<button class="btn btn-primary btn-lg btn-block" type="button" data-action="add-product-detail">' +
      icon('plus') + '<span>' + esc(t('addToRequest', { qty: formatWeight(state.detailQty) })) + '</span></button>' +
      '<p class="product-detail-hint">' + icon('shield') + '<span>' + esc(t('productHint')) + '</span></p>' +
      '</div></div>';
  }

  function setDetailQty(value) {
    state.detailQty = clampQty(value);
    const input = $('#detailQty');
    if (input) input.value = String(state.detailQty);
    const label = $('[data-action="add-product-detail"] span');
    if (label) label.textContent = t('addToRequest', { qty: formatWeight(state.detailQty) });
  }

  /* ----------------------------- request form ----------------------------- */
  function updateRequestSummary() {
    const items = basketItems();
    const list = $('#requestSummaryItems');
    if (list) {
      list.innerHTML = items.map(function (item) {
        return '<div class="summary-line"><span>' + esc(localized(item.product.name)) + '</span><span>' + formatWeight(item.qty) + '</span></div>';
      }).join('');
    }
    const weight = $('#requestSummaryWeight');
    if (weight) weight.textContent = formatWeight(basketTotal());
    const note = $('#requestSummaryNote');
    if (note) note.textContent = state.note.trim() ? state.note.trim() : t('noNote');
  }

  function openRequestDialog() {
    if (basketItems().length === 0) {
      toast(t('addFirst'), true);
      return;
    }
    closeDialog('basketDialog');

    const customer = state.customer || {};
    const fields = {
      business: customer.business || '',
      contact: customer.contact || '',
      phone: customer.phone || '',
      city: customer.city || 'Tanger',
      address: customer.address || ''
    };
    Object.keys(fields).forEach(function (key) {
      const input = document.getElementById(key);
      if (input) input.value = fields[key];
    });
    clearFormErrors();

    updateRequestSummary();
    showDialog('requestDialog');
  }

  function clearFormErrors() {
    $$('#requestForm [aria-invalid="true"]').forEach(function (input) {
      input.removeAttribute('aria-invalid');
    });
    $$('#requestForm .field-error').forEach(function (el) { el.textContent = ''; });
  }

  function setFieldError(input, message) {
    if (!input) return;
    input.setAttribute('aria-invalid', 'true');
    const error = document.getElementById('err-' + input.id);
    if (error) error.textContent = message;
  }

  function validateRequest() {
    const form = $('#requestForm');
    if (!form) return null;
    clearFormErrors();

    const values = {
      business: form.elements.business.value.trim(),
      contact: form.elements.contact.value.trim(),
      phone: form.elements.phone.value.trim(),
      city: form.elements.city.value.trim(),
      address: form.elements.address.value.trim(),
      preferredDate: form.elements.preferredDate.value
    };

    let firstInvalid = null;
    function invalid(key, message) {
      const input = form.elements[key];
      setFieldError(input, message);
      if (!firstInvalid) firstInvalid = input;
    }

    if (!values.business) invalid('business', t('fieldRequired'));
    if (!values.contact) invalid('contact', t('fieldRequired'));
    if (!values.city) invalid('city', t('fieldRequired'));
    if (!values.phone) {
      invalid('phone', t('fieldRequired'));
    } else if (values.phone.replace(/\D/g, '').length < 6) {
      invalid('phone', t('invalidPhone'));
    }
    if (values.preferredDate && values.preferredDate < todayISO()) {
      invalid('preferredDate', t('invalidDate'));
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return null;
    }
    return values;
  }

  function nextReference() {
    const year = new Date().getFullYear();
    let max = 1000;
    state.orders.forEach(function (order) {
      const match = String(order.ref || '').match(/(\d+)\s*$/);
      if (match) max = Math.max(max, Number(match[1]));
    });
    return 'MC-' + year + '-' + String(max + 1).padStart(4, '0');
  }

  function submitRequest(event) {
    event.preventDefault();
    if (basketItems().length === 0) {
      toast(t('addFirst'), true);
      return;
    }
    const values = validateRequest();
    if (!values) return;

    const items = basketItems().map(function (item) {
      return { id: item.product.id, qty: item.qty };
    });
    const timestamp = nowISO();
    const order = {
      id: 'ord-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      ref: nextReference(),
      demo: false,
      business: values.business,
      contact: values.contact,
      phone: values.phone,
      city: values.city,
      address: values.address,
      preferredDate: values.preferredDate || '',
      notes: state.note.trim() ? triple(state.note.trim()) : null,
      items: items,
      status: 'new',
      createdAt: timestamp,
      updatedAt: timestamp,
      history: [{ status: 'new', at: timestamp, by: 'customer' }]
    };

    state.orders.push(order);
    saveOrders();

    state.customer = {
      business: values.business,
      contact: values.contact,
      phone: values.phone,
      city: values.city,
      address: values.address
    };
    saveCustomer();

    state.lastOrderId = order.id;
    state.basket = {};
    state.note = '';
    saveBasket();
    saveNote();

    closeDialog('requestDialog');
    renderAll();

    const ref = $('#successRef');
    if (ref) ref.textContent = order.ref;
    showDialog('successDialog');
  }

  /* ------------------------------ order detail ---------------------------- */
  function timelineMarkup(order) {
    const history = order.history && order.history.length ? order.history : [{ status: order.status, at: order.updatedAt, by: 'system' }];
    return history.map(function (entry, index) {
      const current = index === history.length - 1 ? ' is-current' : '';
      return '<li class="' + current.trim() + '"><span class="timeline-dot" aria-hidden="true"></span>' +
        '<strong>' + esc(t('status_' + entry.status)) + '</strong>' +
        '<span>' + esc(formatDate(entry.at, true)) + ' · ' + esc(byLabel(entry.by)) + '</span></li>';
    }).join('');
  }

  function orderItemsMarkup(order) {
    return order.items.map(function (item) {
      const product = productById.get(item.id);
      const name = product ? localized(product.name) : '—';
      const adjusted = item.proposedQty != null && item.proposedQty !== item.qty;
      const qtyHtml = adjusted
        ? '<span class="item-old">' + formatWeight(item.qty) + '</span>' + formatWeight(item.proposedQty) +
          '<span class="item-adjusted">' + esc(t('proposedQty')) + '</span>'
        : formatWeight(item.qty);
      const image = product ? '<img src="imgs/products/' + esc(product.image) + '.webp" alt="" width="36" height="36" loading="lazy">' : '';
      return '<div class="item-row">' + image +
        '<span class="item-name">' + esc(name) + '</span>' +
        '<span class="item-qty">' + qtyHtml + '</span></div>';
    }).join('');
  }

  function proposalBoxMarkup(order) {
    if (!order.proposal) return '';
    const lines = order.items.map(function (item) {
      const product = productById.get(item.id);
      const name = product ? localized(product.name) : '—';
      const proposed = item.proposedQty != null ? item.proposedQty : item.qty;
      const old = item.proposedQty != null && item.proposedQty !== item.qty
        ? '<span class="old">' + formatWeight(item.qty) + '</span>' : '';
      return '<div class="proposal-line"><span>' + esc(name) + '</span>' +
        '<span class="proposed">' + old + formatWeight(proposed) + '</span></div>';
    }).join('');

    let stateHtml = '';
    if (order.status === 'proposal') {
      if (state.currentOrderSource === 'customer') {
        stateHtml = '<div class="proposal-state"><span>' + icon('clock') + '</span><div><strong>' + esc(t('proposalWaitingTitle')) + '</strong><br>' +
          esc(t('proposalWaitingDesc')) + '</div></div>';
      } else {
        stateHtml = '<div class="proposal-state"><span>' + icon('clock') + '</span><div>' + esc(t('waitingCustomer')) + '</div></div>';
      }
    } else if (order.status === 'proposal_rejected') {
      stateHtml = '<div class="proposal-state is-no"><span>' + icon('x') + '</span><div><strong>' + esc(t('proposalRejectedTitle')) + '</strong><br>' +
        esc(t('proposalRejectedDesc')) + '</div></div>';
    } else {
      stateHtml = '<div class="proposal-state is-ok"><span>' + icon('check') + '</span><div><strong>' + esc(t('proposalAcceptedTitle')) + '</strong><br>' +
        esc(t('proposalAcceptedDesc')) + '</div></div>';
    }

    return '<div class="proposal-box">' +
      '<h3>' + icon('layers') + esc(t('proposalTitle')) + '</h3>' +
      '<p class="proposal-meta">' + esc(t('proposalMeta', { date: formatDate(order.proposal.at, true) })) + '</p>' +
      '<p class="proposal-message">' + esc(localized(order.proposal.note)) + '</p>' +
      '<div class="proposal-lines">' + lines + '</div>' +
      stateHtml +
      '</div>';
  }

  function orderFooterActions(order) {
    let buttons = '';
    if (state.currentOrderSource === 'dashboard') {
      const action = nextAction(order);
      if (action) {
        buttons += '<button class="btn ' + action.cls + '" type="button" data-action="' + action.type + '" data-id="' + esc(order.id) + '">' + esc(action.label) + '</button>';
      } else if (order.status === 'proposal') {
        buttons += '<span class="waiting-chip">' + icon('clock') + esc(t('waitingCustomer')) + '</span>';
      }
    }
    if (state.currentOrderSource === 'customer' && order.status === 'proposal') {
      buttons += '<button class="btn btn-primary" type="button" data-action="accept-proposal" data-id="' + esc(order.id) + '">' + icon('check') + esc(t('acceptProposal')) + '</button>' +
        '<button class="btn btn-danger-line" type="button" data-action="reject-proposal" data-id="' + esc(order.id) + '">' + esc(t('rejectProposal')) + '</button>';
    }
    return '<div class="dialog-footer order-footer-actions">' +
      '<div class="left">' + buttons + '</div>' +
      '<button class="btn btn-secondary" type="button" data-action="close-dialog" data-dialog="orderDialog">' + esc(t('close')) + '</button>' +
      '</div>';
  }

  function renderOrderDialog(id) {
    const order = findOrder(id);
    const content = $('#orderDialogContent');
    if (!order || !content) return;
    state.currentOrderId = id;

    const preferred = order.preferredDate ? formatDate(order.preferredDate) : t('notProvided');
    const notes = order.notes ? localized(order.notes) : t('noNotes');
    const phoneHref = 'tel:' + String(order.phone || '').replace(/[^\d+]/g, '');

    content.innerHTML =
      '<button class="icon-btn dialog-close" type="button" data-action="close-dialog" data-dialog="orderDialog" aria-label="' + esc(t('close')) + '">' + icon('x') + '</button>' +
      '<div class="dialog-head">' +
      '<p class="eyebrow">' + esc(order.ref) + '</p>' +
      '<h2 id="orderDialogTitle">' + esc(t('orderDetailTitle')) + '</h2>' +
      '<div class="order-detail-meta">' + statusBadge(order.status) + demoTag(order) +
      '<time>' + esc(t('createdAt')) + ' ' + esc(formatDate(order.createdAt, true)) + '</time></div>' +
      '</div>' +
      '<div class="dialog-body">' +
      '<div class="status-note ' + statusTone(order.status) + '">' + icon('info') + '<div>' + esc(t('statusDesc_' + order.status)) + '</div></div>' +
      '<div class="detail-summary-grid" style="margin-top:14px">' +
      '<div class="summary-tile"><span>' + esc(t('tableWeight')) + '</span><strong>' + formatWeight(orderTotal(order)) + '</strong></div>' +
      '<div class="summary-tile"><span>' + esc(t('preferredDelivery')) + '</span><strong>' + esc(preferred) + '</strong></div>' +
      '<div class="summary-tile"><span>' + esc(t('tableRef')) + '</span><strong>' + esc(order.ref) + '</strong></div>' +
      '</div>' +
      '<section class="detail-section"><h3>' + icon('box') + esc(t('requestedItems')) + '</h3><div class="item-list">' + orderItemsMarkup(order) + '</div></section>' +
      proposalBoxMarkup(order) +
      '<section class="detail-section"><h3>' + icon('user') + esc(t('customerInfo')) + '</h3>' +
      '<div class="customer-grid">' +
      '<div class="customer-block"><span>' + esc(t('businessLabel')) + '</span><strong>' + esc(order.business) + '</strong></div>' +
      '<div class="customer-block"><span>' + esc(t('contactLabel')) + '</span><strong>' + esc(order.contact) + '</strong></div>' +
      '<div class="customer-block"><span>' + esc(t('phoneLabel')) + '</span><strong><a href="' + esc(phoneHref) + '">' + esc(order.phone) + '</a></strong></div>' +
      '<div class="customer-block"><span>' + esc(t('cityLabel')) + '</span><strong>' + esc(order.city) + '</strong></div>' +
      '<div class="customer-block" style="grid-column:1/-1"><span>' + esc(t('deliveryAddress')) + '</span><strong>' + esc(order.address || t('notProvided')) + '</strong></div>' +
      '</div></section>' +
      '<section class="detail-section"><h3>' + icon('note') + esc(t('notes')) + '</h3><p class="detail-copy">' + esc(notes) + '</p></section>' +
      '<section class="detail-section"><h3>' + icon('clock') + esc(t('timeline')) + '</h3><ul class="timeline">' + timelineMarkup(order) + '</ul></section>' +
      '</div>' +
      orderFooterActions(order);
  }

  /* ------------------------------- proposal ------------------------------- */
  function renderProposalItems(orderId) {
    const order = findOrder(orderId);
    const wrap = $('#proposalItems');
    if (!order || !wrap) return;

    wrap.innerHTML = order.items.map(function (item) {
      const product = productById.get(item.id);
      const name = product ? localized(product.name) : '—';
      const value = item.proposedQty != null ? item.proposedQty : item.qty;
      return '<div class="proposal-item">' +
        (product ? '<img src="imgs/products/' + esc(product.image) + '.webp" alt="" width="38" height="38" loading="lazy">' : '<span></span>') +
        '<div class="proposal-item-name">' + esc(name) +
        '<small>' + esc(t('proposalRequested', { qty: formatWeight(item.qty) })) + '</small></div>' +
        '<div class="proposal-input"><input class="proposal-qty" type="number" inputmode="decimal" min="0.1" max="' + MAX_QTY + '" step="' + STEP + '" value="' + value + '" data-id="' + item.id + '" aria-label="' + esc(t('proposalProposed') + ' — ' + name) + '"><span class="unit">' + esc(t('kg')) + '</span></div>' +
        '</div>';
    }).join('');
  }

  function openProposalDialog(orderId) {
    const order = findOrder(orderId);
    if (!order) return;
    state.proposalOrderId = orderId;

    const ref = $('#proposalOrderRef');
    if (ref) ref.textContent = order.ref + ' · ' + order.business;

    if (order.proposal && order.proposal.note) {
      $('#proposalNote').value = localized(order.proposal.note);
    } else {
      $('#proposalNote').value = t('proposalNoteDefault');
    }

    const error = $('#proposalError');
    if (error) { error.hidden = true; error.textContent = ''; }
    $$('.proposal-qty').forEach(function (input) { input.removeAttribute('aria-invalid'); });

    renderProposalItems(orderId);
    showDialog('proposalDialog');
  }

  function submitProposal(event) {
    event.preventDefault();
    const order = findOrder(state.proposalOrderId);
    if (!order) return;

    const inputs = $$('.proposal-qty');
    const values = {};
    let valid = true;
    inputs.forEach(function (input) {
      const value = Math.round(Number(input.value) * 2) / 2;
      if (!isFinite(value) || value <= 0) {
        valid = false;
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
        values[input.getAttribute('data-id')] = value;
      }
    });

    const error = $('#proposalError');
    if (!valid) {
      if (error) { error.textContent = t('proposalInvalid'); error.hidden = false; }
      return;
    }

    const note = $('#proposalNote').value.trim() || t('proposalNoteDefault');
    const timestamp = nowISO();

    order.items.forEach(function (item) {
      if (values[String(item.id)] != null) item.proposedQty = values[String(item.id)];
    });
    order.proposal = { at: timestamp, note: triple(note) };
    order.status = 'proposal';
    order.updatedAt = timestamp;
    order.history.push({ status: 'proposal', at: timestamp, by: 'supplier' });
    saveOrders();

    closeDialog('proposalDialog');
    renderAll();
    if (document.getElementById('orderDialog').open) renderOrderDialog(order.id);
    toast(t('proposalSent'));
  }

  /* -------------------------------- confirm ------------------------------- */
  function confirmCopy(type) {
    if (type === 'clearBasket') {
      return { title: t('clearBasketTitle'), desc: t('clearBasketDesc'), confirm: t('clearBasketConfirm') };
    }
    if (type === 'rejectProposal') {
      return { title: t('rejectTitle'), desc: t('rejectDesc'), confirm: t('rejectConfirm') };
    }
    return { title: t('resetTitle'), desc: t('resetDesc'), confirm: t('resetConfirm') };
  }

  function updateConfirmText() {
    if (!pendingConfirm) return;
    const copy = confirmCopy(pendingConfirm.type);
    const title = $('#confirmTitle');
    const desc = $('#confirmDesc');
    const button = $('[data-action="confirm-action"]');
    if (title) title.textContent = copy.title;
    if (desc) desc.textContent = copy.desc;
    if (button) button.textContent = copy.confirm;
  }

  function openConfirm(type, orderId) {
    pendingConfirm = { type: type, orderId: orderId || null };
    updateConfirmText();
    showDialog('confirmDialog');
  }

  /* ------------------------------- workflow ------------------------------- */
  function acceptProposal(orderId) {
    const order = findOrder(orderId);
    if (!order || order.status !== 'proposal') return;

    order.items.forEach(function (item) {
      if (item.proposedQty != null) {
        item.qty = item.proposedQty;
        delete item.proposedQty;
      }
    });
    order.status = 'accepted';
    order.updatedAt = nowISO();
    order.history.push({ status: 'accepted', at: order.updatedAt, by: 'customer' });
    saveOrders();

    renderAll();
    if (document.getElementById('orderDialog').open) renderOrderDialog(order.id);
    toast(t('acceptedToast'));
  }

  function rejectProposal(orderId) {
    const order = findOrder(orderId);
    if (!order || order.status !== 'proposal') return;

    order.status = 'proposal_rejected';
    order.updatedAt = nowISO();
    order.history.push({ status: 'proposal_rejected', at: order.updatedAt, by: 'customer' });
    saveOrders();

    renderAll();
    if (document.getElementById('orderDialog').open) renderOrderDialog(order.id);
    toast(t('rejectedToast'));
  }

  function advanceOrder(orderId) {
    const order = findOrder(orderId);
    if (!order) return;
    const nextByStatus = {
      new: 'review',
      accepted: 'confirmed',
      confirmed: 'preparing',
      preparing: 'ready',
      ready: 'delivered'
    };
    const next = nextByStatus[order.status];
    if (!next) return;

    order.status = next;
    order.updatedAt = nowISO();
    order.history.push({ status: next, at: order.updatedAt, by: 'supplier' });
    saveOrders();

    renderAll();
    if (document.getElementById('orderDialog').open) renderOrderDialog(order.id);
    toast(t('statusUpdated'));
  }

  function resetDemo() {
    state.orders = DATA.seedOrders(Date.now());
    saveOrders();
    state.basket = {};
    state.note = '';
    state.customer = {};
    state.dashFilter = 'all';
    state.orderSearch = '';
    state.lastOrderId = null;
    saveBasket();
    saveNote();
    saveCustomer();
    const search = $('#orderSearch');
    if (search) search.value = '';
    renderAll();
    toast(t('resetDone'));
  }

  function runConfirm() {
    const pending = pendingConfirm;
    pendingConfirm = null;
    closeDialog('confirmDialog');
    if (!pending) return;
    if (pending.type === 'clearBasket') {
      clearBasket();
      toast(t('basketCleared'));
    } else if (pending.type === 'rejectProposal') {
      rejectProposal(pending.orderId);
    } else {
      resetDemo();
    }
  }

  function resetFilters() {
    state.search = '';
    state.category = 'all';
    const search = $('#catalogueSearch');
    if (search) search.value = '';
    renderChips();
    renderProducts();
  }

  /* --------------------------------- views -------------------------------- */
  function renderAll() {
    applyTranslations();
    renderChips();
    renderProducts();
    renderBasket();
    renderOrders();
    renderDashboard();
    syncViewChrome();
  }

  function syncViewChrome() {
    ['catalogue', 'orders', 'dashboard'].forEach(function (view) {
      const section = document.getElementById('view-' + view);
      if (section) section.hidden = view !== state.view;
    });

    $$('.primary-nav [data-view], .mobile-nav [data-view]').forEach(function (button) {
      const active = button.getAttribute('data-view') === state.view;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });

    updateMobileCart();
  }

  function parseRoute() {
    const raw = window.location.hash.replace(/^#\/?/, '');
    return raw === 'orders' || raw === 'dashboard' ? raw : 'catalogue';
  }

  function setView(view) {
    state.view = view;
    renderAll();
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  function navigate(view) {
    if (['catalogue', 'orders', 'dashboard'].indexOf(view) === -1) view = 'catalogue';
    if (window.location.hash !== '#' + view) {
      window.location.hash = view;
    } else {
      setView(view);
    }
  }

  function scrollToCatalogue() {
    if (state.view !== 'catalogue') navigate('catalogue');
    window.setTimeout(function () {
      const target = $('#cataloguePageTitle');
      if (!target) return;
      const top = target.getBoundingClientRect().top + window.pageYOffset - 84;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 80);
  }

  function trackLastOrder() {
    closeDialog('successDialog');
    if (!state.lastOrderId) {
      navigate('orders');
      return;
    }
    state.currentOrderSource = 'customer';
    navigate('orders');
    renderOrderDialog(state.lastOrderId);
    showDialog('orderDialog');
  }

  function setLanguage(lang) {
    if (!I18N[lang]) lang = 'fr';
    state.lang = lang;
    saveLang();
    renderAll();
    refreshOpenDialogs();
  }

  function refreshOpenDialogs() {
    if (document.getElementById('productDialog').open && state.currentProductId) {
      renderProductDialog(state.currentProductId, state.detailQty);
    }
    if (document.getElementById('orderDialog').open && state.currentOrderId) {
      renderOrderDialog(state.currentOrderId);
    }
    if (document.getElementById('requestDialog').open) {
      updateRequestSummary();
    }
    if (document.getElementById('proposalDialog').open && state.proposalOrderId) {
      const noteInput = $('#proposalNote');
      const noteValue = noteInput ? noteInput.value : '';
      const values = {};
      $$('.proposal-qty').forEach(function (input) {
        values[input.getAttribute('data-id')] = input.value;
      });
      renderProposalItems(state.proposalOrderId);
      $$('.proposal-qty').forEach(function (input) {
        const value = values[input.getAttribute('data-id')];
        if (value != null) input.value = value;
      });
      if (noteInput) noteInput.value = noteValue;
    }
    updateConfirmText();
  }

  /* -------------------------------- actions ------------------------------- */
  function handleAction(action, element) {
    switch (action) {
      case 'open-demo-info':
        showDialog('demoInfoDialog');
        break;
      case 'close-dialog':
        closeDialog(element.getAttribute('data-dialog') || (element.closest('dialog') || {}).id);
        break;
      case 'scroll-catalogue':
        scrollToCatalogue();
        break;
      case 'open-product':
        renderProductDialog(Number(element.getAttribute('data-id')), DEFAULT_QTY);
        showDialog('productDialog');
        break;
      case 'detail-dec':
        setDetailQty(state.detailQty - STEP);
        break;
      case 'detail-inc':
        setDetailQty(state.detailQty + STEP);
        break;
      case 'add-product-detail': {
        const product = productById.get(state.currentProductId);
        if (!product) return;
        const qty = state.detailQty;
        addToBasket(product.id, qty);
        closeDialog('productDialog');
        toast(t('addedToRequest', { name: localized(product.name), qty: formatWeight(qty) }));
        break;
      }
      case 'add-basket': {
        const product = productById.get(Number(element.getAttribute('data-id')));
        if (!product) return;
        addToBasket(product.id, DEFAULT_QTY);
        toast(t('addedToRequest', { name: localized(product.name), qty: formatWeight(DEFAULT_QTY) }));
        break;
      }
      case 'inc-basket':
        changeBasketQty(Number(element.getAttribute('data-id')), STEP);
        break;
      case 'dec-basket':
        changeBasketQty(Number(element.getAttribute('data-id')), -STEP);
        break;
      case 'remove-basket': {
        const id = Number(element.getAttribute('data-id'));
        if (!state.basket[id]) return;
        removeFromBasket(id);
        toast(t('removedFromRequest'));
        break;
      }
      case 'open-basket':
        renderBasket();
        showDialog('basketDialog');
        break;
      case 'open-request':
        openRequestDialog();
        break;
      case 'clear-basket':
        openConfirm('clearBasket');
        break;
      case 'reset-filters':
        resetFilters();
        break;
      case 'open-order':
        state.currentOrderSource = state.view === 'dashboard' ? 'dashboard' : 'customer';
        renderOrderDialog(element.getAttribute('data-id'));
        showDialog('orderDialog');
        break;
      case 'accept-proposal':
        acceptProposal(element.getAttribute('data-id'));
        break;
      case 'reject-proposal':
        openConfirm('rejectProposal', element.getAttribute('data-id'));
        break;
      case 'advance':
        advanceOrder(element.getAttribute('data-id'));
        break;
      case 'propose':
        openProposalDialog(element.getAttribute('data-id'));
        break;
      case 'reset-demo':
        openConfirm('resetDemo');
        break;
      case 'confirm-action':
        runConfirm();
        break;
      case 'success-track':
        trackLastOrder();
        break;
      case 'success-close':
        closeDialog('successDialog');
        navigate('orders');
        break;
      default:
        break;
    }
  }

  /* --------------------------------- events ------------------------------- */
  function onClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const brandLink = target.closest('[data-view-link]');
    if (brandLink) {
      event.preventDefault();
      navigate(brandLink.getAttribute('data-view-link'));
      return;
    }

    const categoryChip = target.closest('[data-category]');
    if (categoryChip) {
      state.category = categoryChip.getAttribute('data-category');
      renderChips();
      renderProducts();
      return;
    }

    const filterChip = target.closest('[data-filter]');
    if (filterChip) {
      state.dashFilter = filterChip.getAttribute('data-filter');
      renderDashboard();
      return;
    }

    const statCard = target.closest('[data-status-filter]');
    if (statCard) {
      state.dashFilter = statCard.getAttribute('data-status-filter');
      renderDashboard();
      return;
    }

    const viewButton = target.closest('[data-view]');
    if (viewButton) {
      event.preventDefault();
      navigate(viewButton.getAttribute('data-view'));
      return;
    }

    const actionButton = target.closest('[data-action]');
    if (actionButton) {
      event.preventDefault();
      handleAction(actionButton.getAttribute('data-action'), actionButton);
    }
  }

  function onDocumentInput(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.matches('[data-role="basket-note"]')) {
      state.note = target.value;
      saveNote();
      $$('[data-role="basket-note"]').forEach(function (other) {
        if (other !== target) other.value = target.value;
      });
    }
  }

  function onDocumentChange(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.classList.contains('qty-input')) {
      setBasketQty(Number(target.getAttribute('data-id')), target.value);
      return;
    }
    if (target.id === 'detailQty') {
      setDetailQty(target.value);
    }
  }

  function wireEvents() {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('change', onDocumentChange);

    const langSelect = $('#langSelect');
    if (langSelect) {
      langSelect.addEventListener('change', function () { setLanguage(langSelect.value); });
    }

    const catalogueSearch = $('#catalogueSearch');
    if (catalogueSearch) {
      catalogueSearch.addEventListener('input', function () {
        state.search = catalogueSearch.value;
        renderProducts();
      });
    }

    const orderSearch = $('#orderSearch');
    if (orderSearch) {
      orderSearch.addEventListener('input', function () {
        state.orderSearch = orderSearch.value;
        renderDashboard();
      });
    }

    const requestForm = $('#requestForm');
    if (requestForm) requestForm.addEventListener('submit', submitRequest);

    const proposalForm = $('#proposalForm');
    if (proposalForm) proposalForm.addEventListener('submit', submitProposal);

    const skipLink = $('.skip-link');
    if (skipLink) {
      skipLink.addEventListener('click', function (event) {
        event.preventDefault();
        const main = document.getElementById('main');
        if (!main) return;
        main.focus({ preventScroll: true });
        main.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    $$('dialog').forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeDialog(dialog.id);
      });
      dialog.addEventListener('close', function () {
        if (!document.querySelector('dialog[open]')) document.body.classList.remove('dialog-open');
        if (dialog.id === 'confirmDialog') pendingConfirm = null;
      });
    });

    window.addEventListener('hashchange', function () {
      state.view = parseRoute();
      renderAll();
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
  }

  /* ---------------------------------- init -------------------------------- */
  function init() {
    const storedLang = readJSON(STORAGE.lang, 'fr');
    if (I18N[storedLang]) state.lang = storedLang;

    const storedBasket = readJSON(STORAGE.basket, {});
    const cleanBasket = {};
    if (storedBasket && typeof storedBasket === 'object' && !Array.isArray(storedBasket)) {
      products.forEach(function (product) {
        const value = Number(storedBasket[product.id]);
        if (value > 0) cleanBasket[product.id] = clampQty(value);
      });
    }
    state.basket = cleanBasket;

    const storedNote = readJSON(STORAGE.note, '');
    if (typeof storedNote === 'string') state.note = storedNote;

    const storedCustomer = readJSON(STORAGE.customer, {});
    if (storedCustomer && typeof storedCustomer === 'object' && !Array.isArray(storedCustomer)) {
      state.customer = storedCustomer;
    }

    let storedOrders = readJSON(STORAGE.orders, null);
    if (!Array.isArray(storedOrders)) {
      storedOrders = DATA.seedOrders(Date.now());
      writeJSON(STORAGE.orders, storedOrders);
    }
    state.orders = storedOrders;

    state.view = parseRoute();
    wireEvents();
    renderAll();
    window.scrollTo(0, 0);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
