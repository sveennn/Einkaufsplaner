'use strict';

const $ = id => document.getElementById(id);
const bridge = window.Phone;
const { shops, categories, units } = Planner;
const currency = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimal = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 3 });
const priceDate = new Intl.DateTimeFormat('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
const storageKey = 'einkaufsplaner.v1';

const shapes = {
  basket: '<path d="M3 10h18M5 10l1.8 8a2 2 0 0 0 1.9 1.5h6.6a2 2 0 0 0 1.9-1.5l1.8-8M7 10l3-5m7 5-3-5m-4.2 9 1.5 1.5 3-3"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  pencil: '<path d="m13 7 4 4M5 15l-1 5 5-1L20 8l-4-4Z"/>',
  trash: '<path d="M4 7h16m-10-3h4l1 3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',
  swap: '<path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/>',
  star: '<path d="m12 3 2.7 5.6 6.2.9-4.4 4.4 1 6.1-5.5-2.9-5.5 2.9 1-6.1-4.4-4.4 6.2-.9Z"/>',
  external: '<path d="M13 5h6v6m0-6-8 8M9 5H5v14h14v-4"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-1.9 6M20 5v6h-6"/>',
  leaf: '<path d="M5 15C4 8 12 5 20 4c-1 8-4 17-11 15M4 20 15 9"/>',
  bread: '<path d="M5 11a3 3 0 0 1 0-6h14a3 3 0 0 1 0 6v7H5Z"/>',
  milk: '<path d="M8 3h8m-7 0v4l-3 4v9h12v-9l-3-4V3M6 13h12"/>',
  fish: '<path d="M20 12l2-4-5 2c-2-3-8-5-13 2 5 7 11 5 13 2l5 2-2-4ZM8 12h.01"/>',
  jar: '<path d="M7 4h10v4H7zm0 4-1 3v9h12v-9l-1-3M6 13h12"/>',
  snack: '<path d="M6 10 3 6l6 1m9 7 3 4-6-1M7 8l3-2 8 9-4 3-8-8Z"/>',
  drop: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11Z"/>',
  snow: '<path d="M12 3v18M4 7l16 10M4 17 20 7M9 5l3 3 3-3m-6 14 3-3 3 3"/>',
  home: '<path d="M3 11 12 4l9 7m-16-1v10h14V10M10 20v-6h4v6"/>'
};

function icon(name, size = 20) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size
    + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"'
    + ' stroke-linecap="round" stroke-linejoin="round">' + shapes[name] + '</svg>';
}

function esc(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value == null ? '' : value).replace(/[&<>"']/g, character => entities[character]);
}

function load() {
  try {
    const raw = bridge ? bridge.load() : localStorage.getItem(storageKey);
    const data = raw ? JSON.parse(raw) : null;
    if (data && [1, 2].includes(data.version) && Array.isArray(data.items)) return data;
  } catch (failure) {
    setTimeout(() => toast('Die gespeicherte Liste konnte nicht gelesen werden.'), 100);
  }
  return { version: 2, nextId: 1, items: [], history: [], page: 'list', awake: false };
}

const state = load();
const favorites = new Map((Array.isArray(state.favorites) ? state.favorites : [])
  .filter(entry => entry && entry.offer && entry.offer.key)
  .map(entry => [entry.offer.key, entry]));
let page = state.page === 'shop' && state.items.length ? 'shop' : 'list';
const savedView = state.view || {};
let filter = Number.isInteger(savedView.filter) && savedView.filter >= -1 && savedView.filter < shops.length
  ? savedView.filter : -1;
let openOnly = savedView.openOnly === true;
let running = null;
let activeDialog = null;
let toastTimer;
let ticket = 0;
const pending = new Map();
const day = 24 * 3600 * 1000;

function save() {
  state.page = page;
  state.view = { filter, openOnly };
  state.favorites = [...favorites.values()];
  try {
    const value = JSON.stringify(state);
    if (bridge) {
      if (!bridge.save(value)) throw new Error('storage');
    } else {
      localStorage.setItem(storageKey, value);
    }
  } catch (failure) {
    toast('Speichern fehlgeschlagen. Prüfe den freien Speicherplatz.');
  }
}

function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500);
}

function money(cents) { return 'CHF ' + currency.format(cents / 100); }
function unitName(key) { return units.find(unit => unit[0] === key)[1]; }
function needText(item) {
  const amount = Number(String(item.amount).replace(',', '.'));
  const name = item.unit === 'pack' && amount !== 1 ? 'Packungen' : unitName(item.unit);
  return decimal.format(amount) + ' ' + name;
}
function unitOptions(selected) {
  return units.map(([key, label]) => '<option value="' + key + '"' + (key === selected ? ' selected' : '')
    + '>' + label + '</option>').join('');
}
function categoryOptions(selected) {
  return [['auto', 'Automatisch'], ...categories].map(([key, label]) =>
    '<option value="' + key + '"' + (key === selected ? ' selected' : '') + '>' + label + '</option>').join('');
}

function getItem(id) { return state.items.find(item => item.id === Number(id)); }

function favoriteFits(offer, item) {
  return favorites.has(offer.key) && Planner.relevance(offer, item.name) === 2 && Planner.calculate(offer, item);
}

function currentOffer(item) {
  if (item.selected === 'manual') return item.manual || null;
  if (item.selected === 'none') return null;
  const pinned = item.offers.find(offer => offer.key === item.selected);
  if (pinned) return pinned;
  if (!item.skipFavorites) {
    const favorite = Planner.rank(item.offers.filter(offer => !offer.saved && favoriteFits(offer, item)), item)[0];
    if (favorite) return favorite;
  }
  const preferred = item.offers.find(offer => offer.key === item.preferenceKey);
  const automatic = Planner.autoOffer(item);
  if (!preferred) return automatic;
  if (!preferred.saved || ['idle', 'pending'].includes(item.status[preferred.shop])) return preferred;
  return automatic && !automatic.saved ? automatic : preferred;
}

function forgetPreference(name) {
  const requested = Planner.normal(name);
  for (const entry of state.history) {
    if (Planner.normal(entry.name) === requested) entry.preferredAt = 0;
  }
  state.history = state.history.filter(entry => entry.boughtAt || entry.preferredAt);
}

function remember(item, offer, type, time = Date.now()) {
  const key = JSON.stringify([Planner.normal(item.name),
    offer && (offer.manual ? 'manual:' + offer.shop + ':' + Planner.normal(offer.name) : offer.key)]);
  const previous = state.history.find(entry => entry.key === key);
  if (type === 'preferredAt') forgetPreference(item.name);
  const entry = { key, name: item.name, amount: item.amount, unit: item.unit, category: item.category,
    offer: offer ? { ...offer } : null, boughtAt: previous ? previous.boughtAt : 0,
    preferredAt: previous ? previous.preferredAt : 0 };
  entry[type] = time;
  state.history = state.history.filter(row => row.key !== key).concat(entry);
}

function savedPreference(name) {
  const query = Planner.normal(name);
  return state.history.find(entry => entry.preferredAt && Planner.normal(entry.name) === query);
}

function applyHistory(item, entry) {
  if (!entry || !entry.offer) return;
  const offer = { ...entry.offer, saved: true };
  if (offer.manual) {
    item.manual = { ...offer, cents: 0 };
    item.selected = 'manual';
  } else if (Planner.calculate(offer, item)) {
    item.preferenceKey = offer.key;
    item.preferenceType = entry.preferredAt ? 'preferred' : 'previous';
    item.offers = [offer];
  }
}

function resultCost(offer, item) {
  if (!offer) return null;
  if (offer.manual) return offer.cents > 0 ? { cost: offer.cents, packs: 0 } : null;
  return Planner.calculate(offer, item);
}

function setPage(next, jump = true) {
  if (page !== next) {
    closeDialog();
    page = next;
    save();
    if (jump) window.scrollTo(0, 0);
  }
  if (bridge) bridge.keepAwake(page === 'shop' && state.awake);
  render();
}

function render() {
  $('list-page').hidden = page !== 'list';
  $('shop-page').hidden = page !== 'shop';
  $('list-tab').setAttribute('aria-current', page === 'list' ? 'page' : 'false');
  $('shop-tab').setAttribute('aria-current', page === 'shop' ? 'page' : 'false');
  if (page === 'list') {
    renderInputItems();
    renderSuggestions();
  } else renderShop();
  renderFooter();
}

function empty(mark, title, text) {
  return '<div class="empty"><span class="empty-mark">' + icon(mark) + '</span><strong>'
    + title + '</strong><p>' + text + '</p></div>';
}

function itemButton(item, action, glyph, label) {
  return '<button type="button" class="icon-button" data-action="' + action + '" data-id="' + item.id
    + '" aria-label="' + esc(label + ' ' + item.name) + '">' + icon(glyph, 18) + '</button>';
}

function favoriteButton(offer, item) {
  if (!offer || offer.manual) return '';
  const marked = favorites.has(offer.key);
  return '<button type="button" class="icon-button favorite-button" data-action="toggle-favorite"'
    + (item ? ' data-id="' + item.id + '"' : '') + ' data-key="' + esc(offer.key)
    + '" aria-pressed="' + marked + '" aria-label="'
    + esc(marked ? 'Favorit entfernen: ' + offer.name : 'Als Favorit speichern: ' + offer.name)
    + '">' + icon('star', 19) + '</button>';
}

function renderInputItems() {
  const count = state.items.length;
  $('list-count').textContent = count + (count === 1 ? ' Eintrag' : ' Einträge');
  $('clear-list').hidden = count === 0;
  $('input-items').innerHTML = count ? '<div class="items">' + state.items.map(item => {
    const category = categories.find(row => row[0] === Planner.categoryFor(item));
    return '<article class="input-item"><span class="category-icon">' + icon(category[2], 19)
      + '</span><div class="item-main"><strong>' + esc(item.name)
      + '</strong><span class="item-amount">' + esc(needText(item))
      + (item.done ? ' · abgehakt' : '') + '</span></div><div class="input-actions">'
      + itemButton(item, 'edit', 'pencil', 'Bearbeiten:') + itemButton(item, 'remove', 'trash', 'Entfernen:')
      + '</div></article>';
  }).join('') + '</div>' : empty('basket', 'Deine Liste ist noch leer', 'Füge oben dein erstes Produkt hinzu.');
}

function renderSuggestions() {
  const typed = $('product').value.trim();
  const query = Planner.normal(typed);
  const terms = query ? query.split(' ') : [];
  const favored = [...favorites.values()].reverse().filter(entry =>
    !query || Planner.relevance(entry.offer, typed) === 2 ||
    terms.every(term => Planner.normal(entry.offer.name + ' ' + entry.name).includes(term)));
  const recent = state.history.filter(entry => {
    const termsInEntry = Planner.normal(entry.name + ' ' + (entry.offer ? entry.offer.name : ''));
    return (!entry.offer || !favorites.has(entry.offer.key)) && terms.every(term => termsInEntry.includes(term));
  }).sort((a, b) => {
    const exactA = query && Planner.normal(a.name) === query;
    const exactB = query && Planner.normal(b.name) === query;
    return Number(Boolean(exactB)) - Number(Boolean(exactA))
      || Number(Boolean(b.preferredAt)) - Number(Boolean(a.preferredAt))
      || Math.max(b.boughtAt, b.preferredAt) - Math.max(a.boughtAt, a.preferredAt);
  });
  const entries = favored.concat(recent).slice(0, query ? 6 : 3);
  $('suggestions').hidden = entries.length === 0;
  $('suggestion-items').innerHTML = entries.map(entry => {
    const offer = entry.offer;
    const starred = offer && favorites.has(offer.key);
    const name = offer ? offer.name : entry.name;
    const description = [name === entry.name ? '' : entry.name, needText(entry),
      offer ? shops[offer.shop].name : '', starred ? 'Favorit' : entry.preferredAt ? 'Bevorzugt' : 'Schon gekauft'].filter(Boolean);
    return '<article class="input-item suggestion-item"><span class="category-icon">' + icon(starred ? 'star' : 'refresh', 18)
      + '</span><div class="item-main"><strong>' + esc(name) + '</strong><span class="item-amount">'
      + esc(description.join(' · ')) + '</span></div><button type="button" class="icon-button suggestion-add"'
      + ' data-action="' + (starred ? 'add-favorite' : 'add-history') + '" data-key="' + esc(starred ? offer.key : entry.key)
      + '" aria-label="' + esc(name + ' erneut hinzufügen') + '">' + icon('plus', 20) + '</button></article>';
  }).join('');
}

function renderFooter() {
  const button = (action, glyph, label, css = 'primary', disabled = false) =>
    '<button id="footer-action" type="button" class="' + css + '" data-action="' + action + '"'
      + (disabled ? ' disabled' : '') + '>' + label + icon(glyph, 19) + '</button>';
  if (running) {
    $('footer').innerHTML = button('cancel', 'close', 'Suche stoppen', 'secondary')
      + '<p>Bereits gefundene Preise bleiben erhalten.</p>';
  } else if (page === 'list') {
    $('footer').innerHTML = button('start', 'arrow', 'Einkauf starten', 'primary',
      !state.items.length && !$('product').value.trim()) + '<p>Preisvergleich bei Lidl, Coop und Migros</p>';
  } else if (state.items.some(item => !item.done && item.status.includes('interrupted'))) {
    $('footer').innerHTML = button('resume', 'refresh', 'Suche fortsetzen')
      + '<p>Die offenen Preisabfragen werden fortgesetzt.</p>';
  } else {
    $('footer').innerHTML = button('refresh', 'refresh', 'Preise neu suchen', 'secondary',
      !state.items.some(item => !item.done)) + '<p>Katalogpreise in CHF · Filialpreise können abweichen</p>';
  }
}

function shopperLines() {
  return state.items.map(item => {
    const offer = currentOffer(item);
    return { item, offer, category: Planner.categoryFor(item, offer) };
  }).filter(({ item, offer }) => (filter === -1 || (offer && offer.shop === filter)) && (!openOnly || !item.done));
}

function renderShop() {
  const scoped = state.items.filter(item => filter === -1 || (currentOffer(item) || {}).shop === filter);
  const completed = scoped.filter(item => item.done).length;
  const costs = scoped.map(item => resultCost(currentOffer(item), item));
  const priced = costs.filter(Boolean).length;
  const total = costs.reduce((sum, row) => sum + (row ? row.cost : 0), 0);
  const estimated = costs.some(row => row && row.estimated);
  const target = filter === -1 ? 'alle Läden' : shops[filter].name;
  $('shop-subtitle').textContent = 'Nach Abteilung sortiert · ' + target;
  $('summary').innerHTML = '<div class="summary"><div class="summary-top"><div><small>'
    + (priced < scoped.length ? 'Zwischentotal bekannter Preise' : 'Voraussichtliches Total')
    + '</small><strong class="summary-price">' + (priced ? (estimated ? '≈ ' : '') + money(total) : '—') + '</strong></div>'
    + '<span class="summary-count">' + completed + ' / ' + scoped.length + ' abgehakt</span></div>'
    + '<progress aria-label="Einkaufsfortschritt" max="' + Math.max(scoped.length, 1) + '" value="' + completed
    + '"></progress><small>' + priced + ' von ' + scoped.length + ' mit Preis'
    + (openOnly ? ' · Total inkl. abgehakter Artikel' : '') + '</small></div>';

  const progress = $('progress-box');
  progress.hidden = !running;
  if (running) {
    progress.innerHTML = 'Preise werden gesucht · ' + running.completed + ' von ' + running.total
      + ' Shopabfragen<progress aria-label="Preisvergleich" max="' + running.total
      + '" value="' + running.completed + '"></progress>';
  }
  $('open-filter').setAttribute('aria-pressed', String(openOnly));
  $('filters').innerHTML = ['Alle', ...shops.map(shop => shop.name)].map((label, index) =>
    '<button type="button" data-action="filter" data-filter="' + (index - 1) + '" aria-pressed="'
    + (filter === index - 1) + '">' + label + '</button>').join('');

  const issues = shops.map((shop, i) => {
    const affected = state.items.filter(item =>
      ['blocked', 'limited', 'network', 'error', 'cancelled', 'interrupted'].includes(item.status[i]));
    return affected.length ? shop.name + ' (' + affected.length + ')' : '';
  }).filter(Boolean);
  $('store-note').hidden = !issues.length;
  $('store-note').className = 'notice';
  $('store-note').textContent = issues.length ? 'Preisabfrage teilweise offen bei ' + issues.join(', ') + '.' : '';

  const lines = shopperLines();
  if (!lines.length) {
    const title = !state.items.length ? 'Deine Liste ist noch leer'
      : openOnly && scoped.length ? 'Alles abgehakt' : 'Keine Einträge für diesen Laden';
    const copy = !state.items.length ? 'Füge in der Liste zuerst Produkte hinzu.'
      : openOnly && scoped.length ? 'Zeige alle Einträge, um erledigte Produkte zu sehen.'
        : 'Unter «Alle» findest du auch die Artikel ohne Laden.';
    $('shop-items').innerHTML = '<div class="no-items">' + empty(openOnly ? 'check' : 'basket', title, copy) + '</div>';
    return;
  }
  $('shop-items').innerHTML = categories.map(([key, label, glyph]) => {
    const rows = lines.filter(row => row.category === key);
    if (!rows.length) return '';
    rows.sort((a, b) => Number(a.item.done) - Number(b.item.done) || a.item.id - b.item.id);
    return '<section class="group"><h3>' + icon(glyph, 18) + esc(label)
      + '</h3><div class="group-items">' + rows.map(shopCard).join('') + '</div></section>';
  }).join('');
}

function priceLabel(offer, result) {
  if (!offer) return '';
  if (offer.manual) return 'Manuell erfasst';
  if (!result) return '';
  if (result.estimated) return money(offer.cents) + ' pro ' + offer.size + ' · gewichtsabhängig';
  return result.packs + ' × ' + (offer.size ? offer.size + ' · ' : '') + money(offer.cents) + ' pro Packung';
}

function badge(offer) {
  if (!offer) return '';
  return '<span class="badge store-' + offer.shop + '">' + shops[offer.shop].name + '</span>';
}

function sourceLabel(offer) {
  if (offer.manual) return offer.saved ? 'Laden aus früherem Einkauf' : 'Manuell erfasst am ' + priceDate.format(offer.at);
  const date = priceDate.format(offer.at);
  return offer.saved || Date.now() - offer.at > day ? 'Gespeicherter Preis vom ' + date
    : shops[offer.shop].source + ' · ' + date;
}

function imageSource(offer) {
  return offer && typeof offer.image === 'string' && /^https:\/\//.test(offer.image)
    ? '/product-image?url=' + encodeURIComponent(offer.image) : '';
}

function photoButton(item, offer) {
  const image = imageSource(offer);
  if (!image) return '';
  return '<button type="button" class="product-photo" data-action="photo" data-id="' + item.id
    + '" data-key="' + esc(offer.key) + '" aria-label="' + esc('Foto vergrössern – ' + offer.name)
    + '"><img src="' + esc(image) + '" alt="" width="56" height="56" loading="lazy" decoding="async"></button>';
}

function shopCard({ item, offer }) {
  const result = resultCost(offer, item);
  const busy = running && running.ids.has(item.id) && item.status.includes('pending');
  const interrupted = item.status.includes('interrupted');
  const incomplete = item.status.some(status => ['blocked', 'limited', 'network', 'error', 'cancelled'].includes(status));
  const packAvailable = item.packOffers && item.packOffers.length > 0;
  const note = busy ? 'Suche läuft …' : offer ? sourceLabel(offer)
    : interrupted ? 'Suche unterbrochen'
    : packAvailable ? 'Treffer ohne Mengenvorgabe verfügbar'
    : incomplete ? 'Preisabfrage unvollständig' : item.status.includes('none') || item.status.every(s => s !== 'idle')
      ? 'Kein passender Preis gefunden' : 'Preis noch offen';
  const preference = item.preferenceKey && offer && (offer.key === item.preferenceKey
    ? item.preferenceType === 'preferred' ? 'Bevorzugtes Produkt' : 'Zuletzt gekauft'
    : 'Frühere Auswahl aktuell ohne Treffer');
  const marked = offer && favorites.has(offer.key);
  return '<article class="shop-item' + (item.done ? ' done' : '') + '"><div class="shop-item-top">'
    + '<button type="button" class="check-button" data-action="check" data-id="' + item.id
    + '" role="checkbox" aria-checked="' + item.done + '" aria-label="' + esc(item.name + ' abhaken')
    + '"><span class="check-box">' + (item.done ? icon('check', 15) : '') + '</span></button>'
    + '<div class="item-main"><span class="request">Gesucht: ' + esc(item.name + ' · ' + needText(item.originalNeed || item))
    + '</span><div class="product-line">' + photoButton(item, offer)
    + '<div class="item-main"><strong class="item-name">' + esc(offer ? offer.name : item.name) + '</strong>'
    + '<div class="offer-details">' + badge(offer) + (offer && result ? '<small>' + esc(priceLabel(offer, result)) + '</small>' : '')
    + '</div>' + (marked ? '<small class="favorite-label">Favorit</small>'
      : preference ? '<small class="preference-label">' + esc(preference) + '</small>' : '')
    + '<small>' + esc(note) + '</small></div></div></div><div class="item-price">'
    + (result ? (result.estimated ? '≈ ' : '') + money(result.cost) : '—') + favoriteButton(offer, item)
    + '</div></div><div class="item-buttons">'
    + '<button type="button" class="text-button" data-action="alternatives" data-id="' + item.id + '">'
    + icon('swap', 16) + 'Ähnliche Produkte</button>'
    + (offer && offer.url ? '<button type="button" class="text-button" data-action="source" data-id="'
      + item.id + '" aria-label="Produktseite zu ' + esc(offer.name) + ' öffnen">' + icon('external', 15) + 'Quelle</button>' : '')
    + itemButton(item, 'remove', 'trash', 'Entfernen:')
    + '</div></article>';
}

function validInput(name, amount, unit) {
  return name.trim().length >= 2 && name.trim().length <= 100 && Planner.numberSize(amount, unit);
}

function addEntry(name, amount, unit, category, history) {
  const item = { id: state.nextId++, name, amount, unit, category, done: false, offers: [], selected: null,
    manual: null, packOffers: [], status: ['idle', 'idle', 'idle'] };
  applyHistory(item, history);
  state.items.push(item);
  $('entry-form').reset();
  $('entry-error').hidden = true;
  save();
  render();
}

function appendEntry() {
  const name = $('product').value.trim();
  const amount = $('amount').value.trim();
  const unit = $('unit').value;
  if (!validInput(name, amount, unit)) {
    $('entry-error').textContent = 'Gib einen Produktnamen und eine passende Menge ein, z. B. 2 Stück oder 0,5 kg.';
    $('entry-error').hidden = false;
    return false;
  }
  addEntry(name, amount, unit, 'auto', savedPreference(name));
  return true;
}

function request(shop, query, extended) {
  if (!bridge) return Promise.resolve({ status: 'network', rows: [] });
  const term = query.trim().slice(0, 100).trim();
  if (term.length < 2) return Promise.resolve({ status: 'ok', rows: [] });
  const id = String(++ticket);
  return new Promise(resolve => {
    pending.set(id, resolve);
    bridge.fetch(shop, term, extended, id);
  });
}

window.shopResult = (id, response) => {
  const key = String(id);
  const resolve = pending.get(key);
  pending.delete(key);
  if (resolve) resolve(response);
};

function lookupPlan(item, shop) {
  const general = Planner.queries(item.name);
  const matching = item.skipFavorites ? []
    : [...favorites.values()].reverse().map(entry => entry.offer)
      .filter(offer => offer.shop === shop && favoriteFits(offer, item));
  const preferred = item.offers.find(offer => offer.shop === shop && offer.key === item.preferenceKey);
  const targets = new Map(matching.slice(0, 2).map(offer => [offer.key, offer]));
  if (preferred) targets.set(preferred.key, preferred);
  const hints = [...targets.values()].flatMap(offer => {
    const name = offer.name.slice(0, 100).trim();
    const variants = Planner.queries(name);
    return [...new Set([name, variants[variants.length - 1]])]
      .filter(term => term && term.length >= 2)
      .map(term => ({ term, key: offer.key }));
  });
  const primary = general.length ? [{ term: general[0], extended: true }] : [];
  const terms = primary.concat(hints, general.slice(1).map(term => ({ term })));
  return { terms, matching: new Set(matching.map(offer => offer.key)) };
}

function pickOffers(rows, item, shop, matching) {
  const choices = Planner.choices(rows, item, shop, item.preferenceKey);
  // Search results are capped for the UI. Keep relevant favorites even below the cheapest standard results.
  for (const row of rows) {
    const key = shop + ':' + row.id;
    if (!matching.has(key) || choices.some(offer => offer.key === key)) continue;
    const offer = { ...row, shop, key, score: 2 };
    if (favoriteFits(offer, item)) choices.push(offer);
  }
  return choices;
}

function keptOffers(offers, item, matching) {
  const ranked = Planner.rank(offers, item);
  const previous = ranked.find(offer => offer.key === item.preferenceKey);
  const favoritesFound = ranked.filter(offer => offer.score === 2 && matching.has(offer.key)).slice(0, 6);
  const priorities = new Set([...(previous ? [previous] : []), ...favoritesFound]);
  return [...priorities, ...ranked.filter(offer => !priorities.has(offer))].slice(0, 16);
}

async function runLane(run, shop, items) {
  let unavailable = '';
  const cache = new Map();
  async function catalog(term, extended = false) {
    const key = term.trim().replace(/\s+/g, ' ').toLowerCase();
    const prior = cache.get(key);
    if (prior && (!extended || prior.extended)) return prior.response;
    const response = await request(shop, term, extended);
    if (response.status === 'ok') {
      if (cache.size >= 24) cache.delete(cache.keys().next().value);
      cache.set(key, { extended, response });
    }
    return response;
  }

  for (const item of items) {
    if (running !== run) return;
    const offers = new Map();
    const packOffers = new Map();
    const { terms, matching } = lookupPlan(item, shop);
    let status = unavailable || 'none';
    if (!unavailable) {
      const relaxedName = Planner.withoutQuantity(item.name);
      const packItem = { name: relaxedName, amount: '1', unit: 'pack' };
      const relaxedItem = relaxedName === item.name ? item : { ...item, name: relaxedName };
      function collect(response, searchItem) {
        const rows = Array.isArray(response.rows) ? response.rows : [];
        for (const offer of pickOffers(rows, searchItem, shop, matching)) offers.set(offer.key, offer);
        for (const offer of Planner.choices(rows, packItem, shop)) packOffers.set(offer.key, offer);
        return response.status !== 'ok' ? response.status
          : [...offers.values()].some(offer => offer.score === 2) ? 'ok' : 'none';
      }
      for (const job of terms) {
        if (job.key && offers.get(job.key)?.score === 2) continue;
        if (!job.key && !job.extended && [...offers.values()].filter(offer => offer.score === 2).length >= 2) break;
        const response = await catalog(job.term, job.extended);
        if (running !== run) return;
        status = collect(response, job.term === relaxedName ? relaxedItem : item);
        if (['blocked', 'limited', 'network', 'error', 'cancelled'].includes(status)) {
          if (status === 'blocked' || status === 'limited') unavailable = status;
          break;
        }
      }
      if (status === 'none' && relaxedName !== item.name && !terms.some(job => job.term === relaxedName)) {
        const response = await catalog(relaxedName);
        if (running !== run) return;
        status = collect(response, relaxedItem);
      }
    }
    const refreshed = keptOffers([...offers.values()], item, matching);
    const fetchedIds = new Set(refreshed.map(offer => offer.key));
    const earlier = item.offers.filter(offer => offer.shop !== shop
      || (!fetchedIds.has(offer.key) && (status !== 'ok' || item.selected === offer.key || item.preferenceKey === offer.key)));
    item.offers = earlier.concat(refreshed);
    if (!refreshed.some(offer => offer.score === 2)) {
      item.packOffers.push(...Planner.rank([...packOffers.values()], { amount: '1', unit: 'pack' }).slice(0, 4));
    }
    item.status[shop] = status;
    run.completed++;
    save();
    if (page === 'shop') renderShop();
  }
}

function startRun(ids, resumeOnly = false) {
  if (running) return;
  const items = state.items.filter(item => !item.done && (!ids || ids.includes(item.id)));
  const lanes = shops.map((_, shop) => items.filter(item => !resumeOnly || item.status[shop] === 'interrupted'));
  const total = lanes.reduce((sum, lane) => sum + lane.length, 0);
  if (!total) {
    if (state.items.length) setPage('shop');
    return;
  }
  const run = { ids: new Set(lanes.flat().map(item => item.id)), completed: 0, total };
  if (resumeOnly) {
    for (const item of items) {
      item.packOffers = (item.packOffers || []).filter(offer => item.status[offer.shop] !== 'interrupted');
      item.status = item.status.map(status => status === 'interrupted' ? 'pending' : status);
    }
  } else {
    for (const item of items) {
      if (item.preferenceKey === item.selected) item.selected = null;
      item.offers = item.offers.map(offer => ({ ...offer, saved: true }));
      item.packOffers = [];
      item.status = shops.map(() => 'pending');
    }
    filter = -1;
    openOnly = false;
  }
  running = run;
  if (document.activeElement) document.activeElement.blur();
  closeDialog();
  setPage('shop');
  save();
  Promise.all(lanes.map((itemsForShop, shop) => runLane(run, shop, itemsForShop))).then(() => {
    if (running !== run) return;
    running = null;
    save();
    render();
    toast('Preisvergleich abgeschlossen.');
  }, () => { if (running === run) stopRun(); });
}

function stopRun(quiet = false) {
  if (!running) return;
  running = null;
  if (bridge) bridge.cancelSearch();
  for (const resolve of pending.values()) resolve({ status: 'cancelled', rows: [] });
  pending.clear();
  for (const item of state.items) item.status = item.status.map(s => s === 'pending' ? 'cancelled' : s);
  if (quiet) return;
  save();
  render();
  toast('Suche gestoppt.');
}

function openUrl(url) {
  if (!url) return;
  if (bridge) bridge.open(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

function showDialog(title, html, context) {
  activeDialog = context;
  $('dialog-title').textContent = title;
  $('dialog-body').innerHTML = html;
  if (!$('dialog').open) $('dialog').showModal();
  $('dialog').scrollTop = 0;
}

function closeDialog() {
  activeDialog = null;
  if ($('dialog').open) $('dialog').close();
}

function closeActiveDialog() {
  const previous = activeDialog && activeDialog.type === 'photo' && getItem(activeDialog.returnTo);
  if (previous) alternativesDialog(previous);
  else closeDialog();
}

function photoDialog(item, offer) {
  const image = imageSource(offer);
  if (!image) return;
  const returnTo = activeDialog && activeDialog.type === 'alternatives' ? item.id : null;
  showDialog(offer.name, '<figure class="photo-figure"><img src="' + esc(image) + '" class="photo-large" alt="'
    + esc('Produktfoto von ' + offer.name) + '"><p class="dialog-copy" hidden>Das Foto ist gerade nicht verfügbar.</p></figure>',
    { type: 'photo', returnTo });
}

function clearDialog() {
  const count = state.items.length;
  showDialog('Ganze Liste leeren?', '<p class="dialog-copy">Möchtest du '
    + (count === 1 ? 'den Eintrag' : 'alle ' + count + ' Einträge') + ' von deiner Einkaufsliste entfernen?</p>'
    + '<div class="confirmation-actions"><button type="button" class="secondary" data-action="close" autofocus>Abbrechen</button>'
    + '<button type="button" class="danger-button" data-action="confirm-clear">Liste leeren</button></div>',
    { type: 'clear' });
}

function clearList() {
  stopRun(true);
  state.items = [];
  filter = -1;
  openOnly = false;
  $('entry-form').reset();
  $('entry-error').hidden = true;
  closeDialog();
  setPage('list');
  save();
  toast('Einkaufsliste geleert.');
}

function settingsDialog() {
  showDialog('Über den Einkaufsplaner', '<p class="dialog-copy">Die Liste und deine Auswahl bleiben auf diesem Gerät. '
    + 'Beim Preisvergleich werden die Produktnamen an Lidl, Coop und Migros gesendet.</p>'
    + '<p class="dialog-copy">Die App vergleicht gefundene Angebote in CHF. Preise und Verfügbarkeit können je nach Filiale abweichen.</p>'
    + '<div class="dialog-action-list"><button type="button" class="secondary" data-action="awake">'
    + (state.awake ? 'Bildschirm darf sich ausschalten' : 'Bildschirm beim Einkauf wach halten') + '</button></div>',
    { type: 'info' });
}

function favoritesDialog() {
  const rows = [...favorites.values()].reverse().map(entry => {
    const offer = entry.offer;
    return '<article class="input-item favorite-entry"><div class="item-main"><strong>'
      + esc(offer.name) + '</strong><span class="item-amount">'
      + esc([shops[offer.shop].name, offer.size].filter(Boolean).join(' · '))
      + '</span></div><button type="button" class="icon-button suggestion-add" data-action="add-favorite" data-key="'
      + esc(offer.key) + '" aria-label="' + esc(offer.name + ' zur Liste hinzufügen') + '">' + icon('plus', 20) + '</button>'
      + favoriteButton(offer) + '</article>';
  });
  showDialog('Favoriten', '<p class="dialog-copy">Passende Favoriten werden mit aktuellem Angebot zuerst gewählt.</p>'
    + (rows.length ? '<div class="items">' + rows.join('') + '</div>'
      : empty('star', 'Noch keine Favoriten', 'Tippe bei einem Shopartikel auf den Stern.')),
    { type: 'favorites' });
}

function toggleFavorite(offer, item) {
  const marked = favorites.has(offer.key);
  if (marked) favorites.delete(offer.key);
  else {
    const quantity = Planner.calculate(offer, item) ? item : { amount: '1', unit: 'pack' };
    favorites.set(offer.key, { offer: { ...offer, saved: true }, name: item.name,
      amount: quantity.amount, unit: quantity.unit, category: Planner.categoryFor(item, offer) });
  }
  save();
  const dialog = $('dialog');
  const top = dialog.scrollTop;
  if (activeDialog && activeDialog.type === 'favorites') {
    favoritesDialog();
    if (page === 'list') renderSuggestions();
    else renderShop();
  } else {
    renderShop();
    if (activeDialog && activeDialog.type === 'alternatives') alternativesDialog(item);
  }
  dialog.scrollTop = top;
  const button = [...(dialog.open ? dialog : $('shop-items')).querySelectorAll('[data-action="toggle-favorite"]')]
    .find(control => control.dataset.key === offer.key);
  if (button) button.focus({ preventScroll: true });
  toast(marked ? 'Favorit entfernt.' : 'Als Favorit gespeichert.');
}

function editDialog(item) {
  showDialog('Eintrag bearbeiten', '<form class="dialog-form" id="edit-form"><div><label for="edit-name">Produkt</label>'
    + '<input id="edit-name" name="name" value="' + esc(item.name) + '" maxlength="100" required></div>'
    + '<div class="input-row"><div><label for="edit-amount">Menge</label><input id="edit-amount" name="amount"'
    + ' inputmode="decimal" value="' + esc(item.amount) + '" maxlength="12" required></div>'
    + '<div><label for="edit-unit">Einheit</label><select id="edit-unit" name="unit">' + unitOptions(item.unit) + '</select></div></div>'
    + '<div><label for="category">Abteilung im Laden</label><select id="category" name="category">'
    + categoryOptions(item.category) + '</select></div>'
    + '<p class="error" id="dialog-error" role="alert" hidden></p><button class="primary" type="submit">Speichern</button></form>',
    { type: 'edit', id: item.id });
}

function alternativesDialog(item) {
  const list = Planner.rank(item.offers, item);
  const current = currentOffer(item);
  const exact = list.filter(offer => offer.score === 2);
  const starred = exact.filter(offer => !offer.saved && favoriteFits(offer, item));
  const matches = item.skipFavorites ? exact : starred.concat(exact.filter(offer => !starred.includes(offer)));
  const related = list.filter(offer => offer.score !== 2);
  const packItem = { amount: '1', unit: 'pack' };
  const packs = matches.some(offer => !offer.saved) ? [] : Planner.rank(item.packOffers || [], packItem);
  const cards = (offers, standalonePack = false) => '<div class="alternatives">' + offers.map(offer => {
    const result = resultCost(offer, standalonePack ? packItem : item);
    const selected = current && current.key === offer.key;
    return '<div class="alternative' + (selected ? ' selected' : '') + '"><div class="product-line">'
      + photoButton(item, offer) + '<div class="item-main">' + badge(offer)
      + (selected ? ' <small>Ausgewählt</small>' : '') + '<div class="alternative-head"><strong>'
      + esc(offer.name) + '</strong><span>' + (result.estimated ? '≈ ' : '') + money(result.cost) + '</span></div>'
      + '<small>' + esc(priceLabel(offer, result)) + '<br>' + esc(sourceLabel(offer)) + '</small>'
      + '</div></div>'
      + '<div class="alternative-actions"><button type="button" class="text-button" data-action="offer-link" data-key="'
      + esc(offer.key) + '">' + icon('external', 16) + 'Quelle</button>'
      + favoriteButton(offer, item)
      + '<button type="button" class="secondary" data-action="' + (standalonePack ? 'choose-pack' : 'choose')
      + '" data-key="' + esc(offer.key) + '"' + (!standalonePack && selected ? ' disabled' : '') + '>'
      + (standalonePack ? '1 Packung übernehmen' : selected ? 'Aktuell' : 'Auswählen') + '</button></div></div>';
  }).join('') + '</div>';
  showDialog('Ähnliche Produkte', '<p class="dialog-copy">Gesucht: ' + esc(item.name + ' · ' + needText(item.originalNeed || item)) + '</p>'
    + (matches.length ? cards(matches) : '<p class="dialog-copy">Für diesen Bedarf ist noch kein passendes Angebot mit Preis verfügbar.</p>')
    + (related.length ? '<p class="alt-title">Ähnliche Treffer · gewünschte Eigenschaften prüfen</p>' + cards(related) : '')
    + (packs.length ? '<h3 class="alt-title">Treffer ohne Mengenvorgabe</h3>'
      + '<p class="dialog-copy">Der Preis gilt für eine Packung. Prüfe die Packungsgrösse vor der Übernahme.</p>'
      + cards(packs, true) : '')
    + '<div class="dialog-action-list">'
    + (running || item.done ? '' : '<button type="button" class="secondary" data-action="retry">Diesen Eintrag erneut suchen</button>')
    + '<button type="button" class="secondary" data-action="manual">Laden oder Preis manuell erfassen</button>'
    + (item.selected || item.preferenceKey || (!item.skipFavorites && starred.length)
      ? '<button type="button" class="secondary" data-action="auto">Günstigstes Angebot für diesen Eintrag</button>' : '')
    + (item.skipFavorites && starred.length
      ? '<button type="button" class="secondary" data-action="use-favorites">Favoriten für diesen Eintrag berücksichtigen</button>' : '')
    + '</div><p class="alt-title">Direkt im Shop suchen</p><div class="filters">'
    + shops.map((shop, index) => '<button type="button" data-action="shop-link" data-shop="' + index + '">'
      + shop.name + '</button>').join('') + '</div>', { type: 'alternatives', id: item.id });
}

function manualDialog(item) {
  const previous = item.manual;
  showDialog('Laden oder Preis erfassen', '<p class="dialog-copy">' + esc(item.name + ' · ' + needText(item))
    + '</p><form class="dialog-form" id="manual-form"><div><label for="manual-shop">Laden</label>'
    + '<select id="manual-shop" name="shop">' + shops.map((shop, index) =>
      '<option value="' + index + '"' + (previous && previous.shop === index ? ' selected' : '') + '>'
      + shop.name + '</option>').join('') + '</select></div><div><label for="manual-name">Produktname</label>'
    + '<input id="manual-name" name="name" value="' + esc(previous ? previous.name : item.name)
    + '" maxlength="120" required></div><div><label for="manual-cost">Gesamtpreis für deinen Bedarf in CHF</label>'
    + '<input id="manual-cost" name="cost" inputmode="decimal" placeholder="Optional" value="'
    + (previous && previous.cents ? (previous.cents / 100).toFixed(2) : '') + '" maxlength="12"></div>'
    + '<p class="error" id="dialog-error" role="alert" hidden></p><button class="primary" type="submit">Übernehmen</button></form>',
    { type: 'manual', id: item.id });
}

function dialogError(message) {
  $('dialog-error').textContent = message;
  $('dialog-error').hidden = false;
}

function submitDialog(event) {
  const form = event.target;
  if (!['edit-form', 'manual-form'].includes(form.id)) return;
  event.preventDefault();
  if (!activeDialog) return;
  const item = getItem(activeDialog.id);
  if (!item) return;
  const data = new FormData(form);
  if (form.id === 'edit-form') {
    if (running) return;
    const name = data.get('name').trim();
    const amount = data.get('amount').trim();
    const unit = data.get('unit');
    if (!validInput(name, amount, unit)) {
      dialogError('Gib einen Produktnamen und eine passende Menge ein.');
      return;
    }
    const changed = name !== item.name || amount !== item.amount || unit !== item.unit;
    const previousChoice = Planner.normal(name) === Planner.normal(item.name)
      && item.offers.find(offer => offer.key === item.preferenceKey);
    const history = previousChoice ? { offer: previousChoice, preferredAt: item.preferenceType === 'preferred' }
      : savedPreference(name);
    Object.assign(item, { name, amount, unit, category: data.get('category') });
    if (changed) {
      Object.assign(item, { offers: [], packOffers: [], selected: null, manual: null, originalNeed: null, preferenceKey: null,
        preferenceType: null, skipFavorites: false, status: ['idle', 'idle', 'idle'], done: false });
      applyHistory(item, history);
    }
  } else {
    const value = data.get('cost').trim().replace(',', '.');
    const name = data.get('name').trim();
    if (name.length < 2 || (value && !/^\d{1,7}(?:\.\d{1,2})?$/.test(value))) {
      dialogError('Gib einen Produktnamen und optional einen CHF-Preis ein, z. B. 4.50.');
      return;
    }
    item.manual = { key: 'manual', name, shop: Number(data.get('shop')), cents: Math.round(Number(value) * 100),
      at: Date.now(), manual: true };
    item.selected = 'manual';
  }
  closeDialog();
  save();
  render();
}

function toggleCheck(item) {
  const selected = currentOffer(item);
  item.done = !item.done;
  if (item.done && !item.selected) item.selected = selected ? selected.key : 'none';
  else if (!item.done && item.selected !== 'manual') item.selected = null;
  if (item.done) remember(item, selected, 'boughtAt');
  save();
  renderShop();
  renderFooter();
  const checkbox = document.querySelector('[data-action="check"][data-id="' + item.id + '"]');
  if (checkbox) checkbox.focus({ preventScroll: true });
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  const modalItem = activeDialog && getItem(activeDialog.id);
  const item = getItem(button.dataset.id) || modalItem;
  if (action === 'list' || action === 'shop') setPage(action);
  else if (action === 'start') {
    if (!$('product').value.trim() || appendEntry()) startRun();
  } else if (action === 'refresh') startRun();
  else if (action === 'resume') startRun(null, true);
  else if (action === 'cancel') stopRun();
  else if (action === 'info') settingsDialog();
  else if (action === 'favorites') favoritesDialog();
  else if (action === 'close') closeActiveDialog();
  else if (action === 'clear' && state.items.length) clearDialog();
  else if (action === 'confirm-clear' && activeDialog && activeDialog.type === 'clear') clearList();
  else if (action === 'add-history') {
    const entry = state.history.find(record => record.key === button.dataset.key);
    if (!entry) return;
    addEntry(entry.name, entry.amount, entry.unit, entry.category, entry);
    toast(entry.name + ' erneut hinzugefügt.');
  } else if (action === 'add-favorite') {
    const favorite = favorites.get(button.dataset.key);
    if (!favorite) return;
    closeDialog();
    setPage('list');
    addEntry(favorite.offer.name.slice(0, 100).trim(), favorite.amount, favorite.unit, favorite.category);
    toast('Favorit zur Liste hinzugefügt.');
  } else if (action === 'toggle-favorite') {
    const favorite = favorites.get(button.dataset.key);
    const offer = item && item.offers.concat(item.packOffers || []).find(row => row.key === button.dataset.key);
    if (offer || favorite) toggleFavorite(offer || favorite.offer, item);
  } else if (action === 'awake') {
    state.awake = !state.awake;
    if (bridge) bridge.keepAwake(page === 'shop' && state.awake);
    save();
    settingsDialog();
  } else if (action === 'filter') {
    filter = Number(button.dataset.filter);
    save();
    renderShop();
    $('filters').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  } else if (action === 'open-only') {
    openOnly = !openOnly;
    save();
    renderShop();
  } else if (item && ['edit', 'remove'].includes(action) && running) {
    toast('Stoppe die Suche, um diese Einträge zu bearbeiten.');
  } else if (item && action === 'edit') editDialog(item);
  else if (item && action === 'remove') {
    showDialog('Eintrag entfernen?', '<p class="dialog-copy">' + esc(item.name + ' · ' + needText(item))
      + '</p><div class="confirmation-actions"><button type="button" class="secondary" data-action="close" autofocus>Abbrechen</button>'
      + '<button type="button" class="danger-button" data-action="confirm-remove">Eintrag entfernen</button></div>',
      { type: 'remove', id: item.id });
  } else if (item && action === 'confirm-remove' && !running) {
    state.items = state.items.filter(entry => entry !== item);
    closeDialog();
    save();
    render();
    toast('Eintrag entfernt.');
  } else if (item && action === 'check') toggleCheck(item);
  else if (item && action === 'alternatives') alternativesDialog(item);
  else if (item && action === 'manual') manualDialog(item);
  else if (item && action === 'retry') startRun([item.id]);
  else if (item && action === 'auto') {
    item.selected = null;
    item.preferenceKey = null;
    item.preferenceType = null;
    item.skipFavorites = true;
    save();
    closeDialog();
    renderShop();
  } else if (item && action === 'use-favorites') {
    item.selected = null;
    item.skipFavorites = false;
    save();
    closeDialog();
    renderShop();
  } else if (item && action === 'shop-link') {
    openUrl(shops[Number(button.dataset.shop)].url + encodeURIComponent(item.name));
  } else if (item && action === 'source') {
    const chosen = currentOffer(item);
    if (chosen) openUrl(chosen.url);
  } else if (item && ['offer-link', 'choose', 'choose-pack', 'photo'].includes(action)) {
    const list = action === 'choose' ? item.offers
      : action === 'choose-pack' ? (item.packOffers || []) : item.offers.concat(item.packOffers || []);
    const offer = list.find(candidate => candidate.key === button.dataset.key);
    if (!offer) return;
    if (action === 'offer-link') openUrl(offer.url);
    else if (action === 'photo') photoDialog(item, offer);
    else if (action === 'choose-pack') {
      if (running) {
        toast('Warte auf den Abschluss der Preisabfrage.');
        return;
      }
      if (!item.originalNeed) item.originalNeed = { amount: item.amount, unit: item.unit };
      item.amount = '1';
      item.unit = 'pack';
      item.offers = item.packOffers.slice();
      item.packOffers = [];
      item.preferenceKey = null;
      item.preferenceType = null;
      item.selected = offer.key;
      if (item.done) remember(item, offer, 'boughtAt');
      save();
      closeDialog();
      renderShop();
      toast('1 Packung übernommen.');
    }
    else {
      item.preferenceKey = offer.key;
      item.preferenceType = 'preferred';
      item.selected = offer.key;
      remember(item, offer, 'preferredAt');
      if (item.done) remember(item, offer, 'boughtAt');
      save();
      closeDialog();
      renderShop();
      toast('Produkt gewechselt und als bevorzugt gemerkt.');
    }
  }
});

$('dialog').addEventListener('cancel', event => {
  event.preventDefault();
  closeActiveDialog();
});
document.addEventListener('error', event => {
  const image = event.target;
  if (image.tagName !== 'IMG') return;
  const button = image.closest('.product-photo');
  if (button) button.hidden = true;
  else if (image.classList.contains('photo-large')) {
    image.hidden = true;
    image.nextElementSibling.hidden = false;
  }
}, true);
$('entry-form').addEventListener('submit', event => {
  event.preventDefault();
  if (appendEntry()) $('product').focus();
});
$('product').addEventListener('input', () => {
  renderSuggestions();
  if (page === 'list' && !running) $('footer-action').disabled = !state.items.length && !$('product').value.trim();
});
$('dialog').addEventListener('submit', submitDialog);

window.handleAndroidBack = () => {
  if ($('dialog').open) closeActiveDialog();
  else if (page === 'shop') setPage('list');
  else return false;
  return true;
};

$('brand-icon').innerHTML = icon('basket', 23);
$('list-tab').innerHTML = icon('list', 18) + 'Liste';
$('shop-tab').innerHTML = icon('basket', 18) + 'Einkauf';
$('info-icon').innerHTML = icon('info');
$('favorites-icon').innerHTML = icon('star');
$('add-button').innerHTML = icon('plus', 19) + 'Produkt hinzufügen';
$('close-icon').innerHTML = icon('close');
$('unit').innerHTML = unitOptions('pack');
if (!Array.isArray(state.history)) state.history = [];
if (state.version === 1) {
  for (const item of state.items) {
    const offer = currentOffer(item);
    if (item.done) remember(item, offer, 'boughtAt');
    else if (offer && !offer.manual && item.selected === offer.key) remember(item, offer, 'preferredAt');
  }
  state.version = 2;
  save();
}
const recovered = state.items.filter(item => item.status.includes('pending'));
for (const item of recovered) item.status = item.status.map(status => status === 'pending' ? 'interrupted' : status);
if (recovered.length) save();
setPage(page, false);
