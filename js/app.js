/* e-Hôtels — Complete Interactive UI Controller (Miami Neon Edition) */
(function () {
  const store = window.store;
  const { CAPACITY_PERSONS, ALL_AMENITIES, VIEWS, CONDITIONS, addDaysIso } = window.EH_CONSTANTS;
  const { todayIso, calcNights } = window.EH_UTILS;

  const SQM_TO_SQFT = 10.7639;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const priceBounds = store.getPriceBounds();
  const areaBounds = store.getAreaBounds();
  const sizeBounds = store.getHotelSizeBounds();

  const appState = {
    view: 'search',
    unit: 'm2', // 'm2' | 'ft2'
    searchLimit: 12,
    filters: {
      checkIn: addDaysIso(today, 0),
      checkOut: addDaysIso(today, 3),
      capacity: 'ALL',
      minArea: areaBounds.min,
      maxArea: areaBounds.max,
      chainId: 'ALL',
      category: 'ALL',
      minHotelRooms: sizeBounds.min,
      maxHotelRooms: sizeBounds.max,
      minPrice: priceBounds.min,
      maxPrice: priceBounds.max,
      zone: 'ALL',
      sort: 'price_asc',
    },
    employeeTab: 'active', // 'active' | 'walkin' | 'res_history' | 'rent_history'
    employeeSearch: '',
    employeeStatusFilter: 'ALL',
    defaultEmployeeId: (store.state.employees.find((e) => e.role !== 'Gestionnaire') || store.state.employees[0] || {}).id || '',
    walkin: {
      checkIn: addDaysIso(today, 0),
      checkOut: addDaysIso(today, 2),
      zone: 'ALL',
      hotelId: 'ALL',
      roomId: '',
      clientMode: 'existing', // 'existing' | 'new'
      clientId: (store.state.clients[0] || {}).id || '',
      employeeId: (store.state.employees.find((e) => e.role !== 'Gestionnaire') || store.state.employees[0] || {}).id || '',
    },
    crudTab: 'chains', // 'chains' | 'hotels' | 'rooms' | 'clients' | 'employees'
    crudSearch: '',
    crudChainFilter: 'ALL',
    crudHotelFilter: 'ALL',
    crudRoomLimit: 30,
    analytics: {
      checkIn: addDaysIso(today, 0),
      checkOut: addDaysIso(today, 3),
      selectedHotelId: (store.state.hotels[0] || {}).id || '',
    },
  };

  // ---------- Helpers ----------
  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(n) {
    return `${Number(n || 0).toLocaleString('fr-CA')} $`;
  }

  function formatArea(m2) {
    if (appState.unit === 'ft2') {
      return `${Math.round(m2 * SQM_TO_SQFT)} pi²`;
    }
    return `${Math.round(m2)} m²`;
  }

  function starsHtml(count) {
    return '★'.repeat(count) + '☆'.repeat(Math.max(0, 5 - count));
  }

  function formatDateFr(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  function conditionBadge(cond) {
    const c = cond || 'Excellent';
    if (c === 'Excellent') return `<span class="badge badge-green">${icon('checkCircle')} ${esc(c)}</span>`;
    if (c === 'Bon état') return `<span class="badge badge-cyan">${icon('check')} ${esc(c)}</span>`;
    return `<span class="badge badge-amber">${icon('alertTriangle')} ${esc(c)}</span>`;
  }

  function viewBadge(view) {
    if (view === 'Mer') return `<span class="badge badge-magenta">${icon('waves')} Vue Mer</span>`;
    if (view === 'Montagne') return `<span class="badge badge-amber">${icon('mountain')} Vue Montagne</span>`;
    return `<span class="badge badge-cyan">${icon('city')} Vue Ville</span>`;
  }

  function statusBadge(status) {
    const map = {
      active: ['badge-cyan', 'Active'],
      checked_in: ['badge-green', 'Convertie'],
      cancelled: ['badge-red', 'Annulée'],
      completed: ['badge-purple', 'Terminée'],
      archived: ['badge-archived', 'Archivée'],
    };
    const [cls, label] = map[status] || ['badge-muted', status];
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function archivedBadges(flags) {
    if (!flags) return '';
    const labels = [];
    if (flags.chain) labels.push('Chaîne archivée');
    if (flags.hotel && !flags.chain) labels.push('Hôtel archivé');
    if (flags.room && !flags.hotel) labels.push('Chambre archivée');
    if (flags.client) labels.push('Client archivé');
    if (flags.employee) labels.push('Employé archivé');
    return labels.map((l) => `<span class="badge badge-archived">${icon('archive')} ${esc(l)}</span>`).join(' ');
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    const iconName = type === 'error' ? 'alertTriangle' : type === 'info' ? 'info' : 'checkCircle';
    el.innerHTML = `<span class="toast-icon">${icon(iconName)}</span><span>${esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 240);
    }, 3400);
  }

  // ---------- Modal Engine ----------
  let currentModalOnClose = null;

  function openModal({ title, subtitle = '', bodyHtml = '', footerHtml = '', large = false, onOpen = null, onClose = null }) {
    const backdrop = document.getElementById('modal-backdrop');
    const dialog = document.getElementById('modal-dialog');
    document.getElementById('modal-title').textContent = title;
    const sub = document.getElementById('modal-subtitle');
    sub.textContent = subtitle;
    sub.style.display = subtitle ? 'block' : 'none';
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml;
    dialog.classList.toggle('modal-lg', Boolean(large));
    backdrop.hidden = false;
    currentModalOnClose = onClose;
    hydrateIcons(dialog);
    if (typeof onOpen === 'function') onOpen(dialog);
  }

  function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.hidden = true;
    document.getElementById('modal-body').innerHTML = '';
    document.getElementById('modal-footer').innerHTML = '';
    if (typeof currentModalOnClose === 'function') {
      const fn = currentModalOnClose;
      currentModalOnClose = null;
      fn();
    }
  }

  function openConfirmModal({ title, messageHtml, confirmText = 'Confirmer', danger = false, onConfirm }) {
    openModal({
      title,
      bodyHtml: messageHtml,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm-btn">${esc(confirmText)}</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#modal-confirm-btn').addEventListener('click', () => {
          try {
            onConfirm();
            closeModal();
          } catch (err) {
            showToast(err.message || 'Erreur lors de l’opération.', 'error');
          }
        });
      },
    });
  }

  // ---------- 3D Glass Tilt Effect ----------
  function bindCardTilt(container) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    container.querySelectorAll('.room-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(950px) rotateX(${(-y * 5.5).toFixed(2)}deg) rotateY(${(x * 5.5).toFixed(2)}deg) translateY(-5px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  // ---------- Global Chrome Updates ----------
  function syncBounds() {
    const p = store.getPriceBounds();
    const a = store.getAreaBounds();
    const s = store.getHotelSizeBounds();
    appState.filters.minPrice = Math.max(p.min, Math.min(appState.filters.minPrice, p.max));
    appState.filters.maxPrice = Math.min(p.max, Math.max(appState.filters.maxPrice, p.min));
    appState.filters.minArea = Math.max(a.min, Math.min(appState.filters.minArea, a.max));
    appState.filters.maxArea = Math.min(a.max, Math.max(appState.filters.maxArea, a.min));
    appState.filters.minHotelRooms = Math.max(s.min, Math.min(appState.filters.minHotelRooms, s.max));
    appState.filters.maxHotelRooms = Math.min(s.max, Math.max(appState.filters.maxHotelRooms, s.min));
  }

  function updateChrome() {
    const activeResCount = store.state.reservations.filter((r) => r.status === 'active').length;
    const badge = document.getElementById('badge-active-res');
    if (badge) badge.textContent = String(activeResCount);

    const footerStats = document.getElementById('footer-stats');
    if (footerStats) {
      footerStats.textContent = `${store.state.chains.length} chaînes • ${store.state.hotels.length} hôtels • ${store.state.rooms.length} chambres • ${store.state.clients.length} clients • ${store.state.employees.length} employés`;
    }

    const unitLabel = document.getElementById('unit-label');
    if (unitLabel) unitLabel.textContent = appState.unit === 'm2' ? 'm²' : 'pi²';

    // Ensure valid default employee & analytics hotel
    if (!store.getEmployee(appState.defaultEmployeeId)) {
      appState.defaultEmployeeId = (store.state.employees[0] || {}).id || '';
    }
    if (!store.getEmployee(appState.walkin.employeeId)) {
      appState.walkin.employeeId = (store.state.employees[0] || {}).id || '';
    }
    if (!store.getHotel(appState.analytics.selectedHotelId)) {
      appState.analytics.selectedHotelId = (store.state.hotels[0] || {}).id || '';
    }
  }

  function switchView(viewName) {
    appState.view = viewName;
    document.querySelectorAll('.nav-tab, .mobile-nav-item').forEach((btn) => {
      const active = btn.getAttribute('data-nav') === viewName;
      btn.classList.toggle('active', active);
      if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.getElementById('mobile-nav').classList.remove('open');
    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderActiveView() {
    updateChrome();
    if (appState.view === 'search') renderSearchView();
    else if (appState.view === 'employee') renderEmployeeView();
    else if (appState.view === 'crud') renderCrudView();
    else if (appState.view === 'analytics') renderAnalyticsView();
  }

  // ---------- Dual Range Helper ----------
  function updateDualFill(groupEl, minVal, maxVal, boundMin, boundMax) {
    const fill = groupEl.querySelector('.range-fill');
    if (!fill) return;
    const span = Math.max(1, boundMax - boundMin);
    const leftPct = ((minVal - boundMin) / span) * 100;
    const rightPct = ((maxVal - boundMin) / span) * 100;
    fill.style.left = `${leftPct}%`;
    fill.style.width = `${Math.max(0, rightPct - leftPct)}%`;
  }

  // =========================================================================
  // SECTION 1: RECHERCHE & RÉSERVATION (VUE CLIENT)
  // =========================================================================
  function renderSearchView() {
    const container = document.getElementById('view-search');
    const pBounds = store.getPriceBounds();
    const aBounds = store.getAreaBounds();
    const sBounds = store.getHotelSizeBounds();
    const f = appState.filters;
    const zones = store.getZones();

    container.innerHTML = `
      <div class="hero">
        <div class="hero-content">
          <div class="hero-eyebrow">${icon('sparkles')} Réservation en temps réel</div>
          <h1 class="hero-title">Trouvez votre nuit parfaite sous les néons.</h1>
          <p class="hero-desc">Filtrez instantanément parmi les suites, penthouses et chambres disponibles. Réservez en quelques secondes ou enregistrez une location directe.</p>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <div class="hero-stat-value">${store.state.chains.length}</div>
            <div class="hero-stat-label">Chaînes</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-value">${store.state.hotels.length}</div>
            <div class="hero-stat-label">Hôtels</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-value">${store.state.rooms.length}</div>
            <div class="hero-stat-label">Chambres</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-value">${zones.length}</div>
            <div class="hero-stat-label">Zones</div>
          </div>
        </div>
      </div>

      <div class="search-layout">
        <!-- Sticky Filters Sidebar -->
        <aside class="glass-panel filter-panel" aria-label="Filtres de recherche">
          <div class="filter-header">
            <h2 class="filter-title">${icon('sliders')} Filtres combinés</h2>
            <button class="btn btn-ghost btn-xs" id="btn-reset-filters">${icon('refresh')} Réinitialiser</button>
          </div>

          <div class="filter-group">
            <div class="filter-label"><span>Dates de séjour</span></div>
            <div class="filter-row-2">
              <div>
                <label class="form-hint" for="f-checkin">Arrivée</label>
                <input type="date" id="f-checkin" class="input" value="${esc(f.checkIn)}" />
              </div>
              <div>
                <label class="form-hint" for="f-checkout">Départ</label>
                <input type="date" id="f-checkout" class="input" value="${esc(f.checkOut)}" />
              </div>
            </div>
            <div class="form-hint" id="f-date-error" style="color:#ff7fa0; margin-top:4px; display:none;">La date de départ doit être après l’arrivée.</div>
          </div>

          <div class="filter-group">
            <div class="filter-label"><span>Zone / Ville</span></div>
            <select id="f-zone" class="select">
              <option value="ALL">Toutes les zones (${zones.length})</option>
              ${zones.map((z) => `<option value="${esc(z)}"${f.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}
            </select>
          </div>

          <div class="filter-group">
            <div class="filter-label"><span>Chaîne hôtelière</span></div>
            <select id="f-chain" class="select">
              <option value="ALL">Toutes les chaînes</option>
              ${store.state.chains.map((c) => `<option value="${esc(c.id)}"${f.chainId === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>

          <div class="filter-group">
            <div class="filter-label"><span>Capacité</span></div>
            <div class="pill-group" id="f-capacity">
              ${['ALL', 'Simple', 'Double', 'Triple', 'Suite', 'Penthouse'].map((cap) => `
                <label class="pill-radio">
                  <input type="radio" name="cap" value="${cap}" ${f.capacity === cap ? 'checked' : ''} />
                  <span>${cap === 'ALL' ? 'Toutes' : cap}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-label"><span>Catégorie (étoiles)</span></div>
            <div class="pill-group" id="f-category">
              ${[['ALL', 'Toutes'], ['3', '3★'], ['4', '4★'], ['5', '5★']].map(([val, lbl]) => `
                <label class="pill-radio">
                  <input type="radio" name="cat" value="${val}" ${String(f.category) === val ? 'checked' : ''} />
                  <span>${lbl}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <div class="filter-group" id="f-price-group">
            <div class="filter-label">
              <span>Prix / nuit</span>
              <span class="filter-value-pill" id="f-price-val">${formatMoney(f.minPrice)} – ${formatMoney(f.maxPrice)}</span>
            </div>
            <div class="range-slider-wrap">
              <div class="range-dual">
                <div class="range-track"></div>
                <div class="range-fill"></div>
                <input type="range" id="f-price-min" class="range-input" min="${pBounds.min}" max="${pBounds.max}" step="10" value="${f.minPrice}" />
                <input type="range" id="f-price-max" class="range-input" min="${pBounds.min}" max="${pBounds.max}" step="10" value="${f.maxPrice}" />
              </div>
            </div>
          </div>

          <div class="filter-group" id="f-area-group">
            <div class="filter-label">
              <span>Superficie</span>
              <span class="filter-value-pill" id="f-area-val">${formatArea(f.minArea)} – ${formatArea(f.maxArea)}</span>
            </div>
            <div class="range-slider-wrap">
              <div class="range-dual">
                <div class="range-track"></div>
                <div class="range-fill"></div>
                <input type="range" id="f-area-min" class="range-input" min="${aBounds.min}" max="${aBounds.max}" step="5" value="${f.minArea}" />
                <input type="range" id="f-area-max" class="range-input" min="${aBounds.min}" max="${aBounds.max}" step="5" value="${f.maxArea}" />
              </div>
            </div>
          </div>

          <div class="filter-group" id="f-size-group">
            <div class="filter-label">
              <span>Nb. chambres de l’hôtel</span>
              <span class="filter-value-pill" id="f-size-val">${f.minHotelRooms} – ${f.maxHotelRooms}</span>
            </div>
            <div class="range-slider-wrap">
              <div class="range-dual">
                <div class="range-track"></div>
                <div class="range-fill"></div>
                <input type="range" id="f-size-min" class="range-input" min="${sBounds.min}" max="${sBounds.max}" step="1" value="${f.minHotelRooms}" />
                <input type="range" id="f-size-max" class="range-input" min="${sBounds.min}" max="${sBounds.max}" step="1" value="${f.maxHotelRooms}" />
              </div>
            </div>
          </div>
        </aside>

        <!-- Results Area -->
        <div>
          <div class="results-header">
            <div class="results-count">
              <span id="results-count-text">0 chambre disponible</span>
              <span class="results-nights-pill" id="results-nights-pill">3 nuits</span>
            </div>
            <div class="results-controls">
              <select id="f-sort" class="select" style="width:auto; min-width:190px; padding-top:8px; padding-bottom:8px;">
                <option value="price_asc"${f.sort === 'price_asc' ? ' selected' : ''}>Prix : croissant</option>
                <option value="price_desc"${f.sort === 'price_desc' ? ' selected' : ''}>Prix : décroissant</option>
                <option value="area_desc"${f.sort === 'area_desc' ? ' selected' : ''}>Superficie : grande → petite</option>
                <option value="category_desc"${f.sort === 'category_desc' ? ' selected' : ''}>Catégorie : 5★ → 3★</option>
              </select>
            </div>
          </div>

          <div id="search-results-mount"></div>
        </div>
      </div>
    `;

    hydrateIcons(container);

    // Dual slider fills
    updateDualFill(container.querySelector('#f-price-group'), f.minPrice, f.maxPrice, pBounds.min, pBounds.max);
    updateDualFill(container.querySelector('#f-area-group'), f.minArea, f.maxArea, aBounds.min, aBounds.max);
    updateDualFill(container.querySelector('#f-size-group'), f.minHotelRooms, f.maxHotelRooms, sBounds.min, sBounds.max);

    const onFilterChange = () => {
      appState.searchLimit = 12;
      renderSearchResults();
    };

    // Dates
    const checkInEl = container.querySelector('#f-checkin');
    const checkOutEl = container.querySelector('#f-checkout');
    const dateErrEl = container.querySelector('#f-date-error');
    const syncDates = () => {
      f.checkIn = checkInEl.value;
      f.checkOut = checkOutEl.value;
      const bad = !f.checkIn || !f.checkOut || f.checkOut <= f.checkIn;
      dateErrEl.style.display = bad ? 'block' : 'none';
      onFilterChange();
    };
    checkInEl.addEventListener('change', syncDates);
    checkOutEl.addEventListener('change', syncDates);

    container.querySelector('#f-zone').addEventListener('change', (e) => {
      f.zone = e.target.value;
      onFilterChange();
    });
    container.querySelector('#f-chain').addEventListener('change', (e) => {
      f.chainId = e.target.value;
      onFilterChange();
    });
    container.querySelector('#f-sort').addEventListener('change', (e) => {
      f.sort = e.target.value;
      renderSearchResults();
    });

    container.querySelectorAll('#f-capacity input').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        f.capacity = e.target.value;
        onFilterChange();
      });
    });
    container.querySelectorAll('#f-category input').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        f.category = e.target.value;
        onFilterChange();
      });
    });

    // Dual range handlers
    function bindDual(minId, maxId, groupSel, valSel, minKey, maxKey, bounds, formatter) {
      const minEl = container.querySelector(minId);
      const maxEl = container.querySelector(maxId);
      const groupEl = container.querySelector(groupSel);
      const valEl = container.querySelector(valSel);

      const handle = (changed) => {
        let lo = Number(minEl.value);
        let hi = Number(maxEl.value);
        if (lo > hi) {
          if (changed === 'min') {
            hi = lo;
            maxEl.value = String(hi);
          } else {
            lo = hi;
            minEl.value = String(lo);
          }
        }
        f[minKey] = lo;
        f[maxKey] = hi;
        valEl.textContent = formatter(lo, hi);
        updateDualFill(groupEl, lo, hi, bounds.min, bounds.max);
        onFilterChange();
      };
      minEl.addEventListener('input', () => handle('min'));
      maxEl.addEventListener('input', () => handle('max'));
    }

    bindDual('#f-price-min', '#f-price-max', '#f-price-group', '#f-price-val', 'minPrice', 'maxPrice', pBounds, (lo, hi) => `${formatMoney(lo)} – ${formatMoney(hi)}`);
    bindDual('#f-area-min', '#f-area-max', '#f-area-group', '#f-area-val', 'minArea', 'maxArea', aBounds, (lo, hi) => `${formatArea(lo)} – ${formatArea(hi)}`);
    bindDual('#f-size-min', '#f-size-max', '#f-size-group', '#f-size-val', 'minHotelRooms', 'maxHotelRooms', sBounds, (lo, hi) => `${lo} – ${hi}`);

    container.querySelector('#btn-reset-filters').addEventListener('click', () => {
      const pb = store.getPriceBounds();
      const ab = store.getAreaBounds();
      const sb = store.getHotelSizeBounds();
      appState.filters = {
        checkIn: addDaysIso(today, 0),
        checkOut: addDaysIso(today, 3),
        capacity: 'ALL',
        minArea: ab.min,
        maxArea: ab.max,
        chainId: 'ALL',
        category: 'ALL',
        minHotelRooms: sb.min,
        maxHotelRooms: sb.max,
        minPrice: pb.min,
        maxPrice: pb.max,
        zone: 'ALL',
        sort: 'price_asc',
      };
      appState.searchLimit = 12;
      renderSearchView();
      showToast('Filtres réinitialisés.', 'info');
    });

    renderSearchResults();
  }

  function renderSearchResults() {
    const mount = document.getElementById('search-results-mount');
    const countText = document.getElementById('results-count-text');
    const nightsPill = document.getElementById('results-nights-pill');
    if (!mount) return;

    const f = appState.filters;
    const nights = calcNights(f.checkIn, f.checkOut);
    if (nightsPill) {
      nightsPill.textContent = nights > 0 ? `${nights} nuit${nights > 1 ? 's' : ''}` : 'Dates invalides';
    }

    if (nights <= 0) {
      countText.innerHTML = `<strong>0</strong> chambre disponible`;
      mount.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${icon('calendar')}</div>
          <h3>Sélectionnez une période valide</h3>
          <p>La date de départ doit être postérieure à la date d’arrivée pour vérifier la disponibilité en temps réel.</p>
        </div>
      `;
      return;
    }

    const matches = store.searchAvailableRooms(f);
    countText.innerHTML = `<strong>${matches.length}</strong> chambre${matches.length > 1 ? 's' : ''} disponible${matches.length > 1 ? 's' : ''}`;

    if (!matches.length) {
      mount.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${icon('search')}</div>
          <h3>Aucune chambre ne correspond à vos critères</h3>
          <p>Essayez d’élargir la plage de prix, la superficie, les dates ou de sélectionner une autre zone.</p>
          <button class="btn btn-cyan btn-sm" id="btn-empty-reset">${icon('refresh')} Réinitialiser les filtres</button>
        </div>
      `;
      mount.querySelector('#btn-empty-reset').addEventListener('click', () => {
        document.getElementById('btn-reset-filters').click();
      });
      return;
    }

    const visible = matches.slice(0, appState.searchLimit);
    const remaining = matches.length - visible.length;

    mount.innerHTML = `
      <div class="rooms-grid" id="rooms-grid">
        ${visible.map(({ room, hotel, chain, hotelRoomCount }) => {
          const totalStay = room.price * nights;
          const viewClass = room.view === 'Mer' ? 'view-mer' : room.view === 'Montagne' ? 'view-montagne' : 'view-ville';
          const shownAmenities = (room.amenities || []).slice(0, 4);
          const extraCount = Math.max(0, (room.amenities || []).length - 4);
          return `
            <article class="room-card">
              <div class="room-card-banner ${viewClass}">
                <div class="banner-orb"></div>
                <div class="banner-top">
                  <span class="room-number-tag">Chambre ${esc(room.roomNumber)}</span>
                  <span class="stars" title="${hotel.category} étoiles">${starsHtml(hotel.category)}</span>
                </div>
                <div class="banner-bottom">
                  ${viewBadge(room.view)}
                  <div class="room-price-block">
                    <div class="room-price">${formatMoney(room.price)}</div>
                    <div class="room-price-unit">par nuit</div>
                  </div>
                </div>
              </div>
              <div class="room-card-body">
                <div class="room-hotel-meta">
                  <span class="room-chain-name">${esc(chain.name)}</span>
                  <span>${icon('mapPin')} ${esc(hotel.zone)}</span>
                </div>
                <div>
                  <h3 class="room-title">${esc(hotel.name)}</h3>
                  <div class="room-subline">
                    <span>${icon('building')} ${hotelRoomCount} ch. dans l’hôtel</span>
                    <span>•</span>
                    <span>${esc(hotel.address)}</span>
                  </div>
                </div>
                <div class="room-metrics">
                  <div class="room-metric">
                    <div class="room-metric-val">${esc(room.capacity)}</div>
                    <div class="room-metric-lbl">${CAPACITY_PERSONS[room.capacity] || 2} pers.</div>
                  </div>
                  <div class="room-metric">
                    <div class="room-metric-val">${formatArea(room.area)}</div>
                    <div class="room-metric-lbl">Surface</div>
                  </div>
                  <div class="room-metric">
                    <div class="room-metric-val">${room.extraBed ? 'Oui' : 'Non'}</div>
                    <div class="room-metric-lbl">Lit supp.</div>
                  </div>
                </div>
                <div class="badges-row">
                  ${conditionBadge(room.condition)}
                  ${room.extraBed ? `<span class="badge badge-purple">${icon('bed')} Lit supplémentaire</span>` : ''}
                </div>
                <div class="badges-row">
                  ${shownAmenities.map((a) => `<span class="badge badge-muted">${esc(a)}</span>`).join('')}
                  ${extraCount > 0 ? `<span class="badge badge-muted">+${extraCount}</span>` : ''}
                </div>
                <div class="room-card-total">
                  <span>Estimation ${nights} nuit${nights > 1 ? 's' : ''}</span>
                  <strong>${formatMoney(totalStay)}</strong>
                </div>
                <div class="room-card-actions">
                  <button class="btn btn-primary btn-sm" data-action="reserve" data-room-id="${esc(room.id)}">
                    ${icon('calendar')} Réserver
                  </button>
                  <button class="btn btn-cyan btn-sm" data-action="rent" data-room-id="${esc(room.id)}">
                    ${icon('key')} Louer
                  </button>
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
      ${remaining > 0 ? `
        <div class="load-more-wrap">
          <div class="load-more-meta">Affichage de ${visible.length} sur ${matches.length} chambres disponibles</div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
            <button class="btn btn-ghost btn-sm" id="btn-load-more">${icon('plus')} Afficher 12 de plus</button>
            <button class="btn btn-cyan btn-sm" id="btn-load-all">Tout afficher (${matches.length})</button>
          </div>
        </div>
      ` : ''}
    `;

    bindCardTilt(mount);

    mount.querySelectorAll('[data-action="reserve"]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingModal(btn.getAttribute('data-room-id'), 'reservation'));
    });
    mount.querySelectorAll('[data-action="rent"]').forEach((btn) => {
      btn.addEventListener('click', () => openBookingModal(btn.getAttribute('data-room-id'), 'rental'));
    });

    const loadMoreBtn = mount.querySelector('#btn-load-more');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        appState.searchLimit += 12;
        renderSearchResults();
      });
    }
    const loadAllBtn = mount.querySelector('#btn-load-all');
    if (loadAllBtn) {
      loadAllBtn.addEventListener('click', () => {
        appState.searchLimit = matches.length;
        renderSearchResults();
      });
    }
  }

  // Booking Modal (Reservation OR Direct Rental)
  function openBookingModal(roomId, mode) {
    const room = store.getRoom(roomId);
    if (!room) return showToast('Chambre introuvable.', 'error');
    const hotel = store.getHotel(room.hotelId);
    const chain = hotel ? store.getChain(hotel.chainId) : null;
    if (!hotel || !chain) return showToast('Hôtel ou chaîne introuvable.', 'error');

    const isRental = mode === 'rental';
    const initialIn = appState.filters.checkIn || todayIso();
    const initialOut = appState.filters.checkOut > initialIn ? appState.filters.checkOut : addDaysIso(today, 3);

    openModal({
      title: isRental ? 'Location directe (Sans réservation)' : 'Réserver une chambre',
      subtitle: `${hotel.name} • Chambre ${room.roomNumber} (${chain.name})`,
      bodyHtml: `
        <div class="modal-summary-box">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <div style="font-weight:700; color:#fff; font-size:15px;">${esc(room.capacity)} • ${formatArea(room.area)} • Vue ${esc(room.view)}</div>
              <div class="cell-secondary">${esc(hotel.address)} — ${starsHtml(hotel.category)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-family:var(--font-display); font-size:22px; font-weight:800; color:var(--neon-cyan);" id="bk-total">${formatMoney(room.price * calcNights(initialIn, initialOut))}</div>
              <div class="cell-secondary">${formatMoney(room.price)} / nuit • <span id="bk-nights">${calcNights(initialIn, initialOut)} nuits</span></div>
            </div>
          </div>
        </div>

        <form id="booking-form">
          <div class="form-grid" style="margin-bottom:16px;">
            <div class="form-field">
              <label class="form-label" for="bk-in">Date d’arrivée <span class="req">*</span></label>
              <input type="date" id="bk-in" class="input" value="${esc(initialIn)}" required />
            </div>
            <div class="form-field">
              <label class="form-label" for="bk-out">Date de départ <span class="req">*</span></label>
              <input type="date" id="bk-out" class="input" value="${esc(initialOut)}" required />
            </div>
          </div>

          <div class="inline-mode-switch">
            <button type="button" class="btn btn-primary btn-sm" id="bk-mode-existing">${icon('users')} Client existant</button>
            <button type="button" class="btn btn-ghost btn-sm" id="bk-mode-new">${icon('userPlus')} Créer un client</button>
          </div>

          <div id="bk-client-existing" class="form-field" style="margin-bottom:14px;">
            <label class="form-label" for="bk-client-id">Sélectionner le client <span class="req">*</span></label>
            <select id="bk-client-id" class="select">
              ${store.state.clients.map((c) => `<option value="${esc(c.id)}">${esc(c.fullName)} — NAS: ${esc(c.ssn)}</option>`).join('')}
            </select>
          </div>

          <div id="bk-client-new" class="form-grid" style="display:none; margin-bottom:14px;">
            <div class="form-field full">
              <label class="form-label" for="bk-new-name">Nom complet <span class="req">*</span></label>
              <input type="text" id="bk-new-name" class="input" placeholder="ex: Camille Tremblay" />
            </div>
            <div class="form-field">
              <label class="form-label" for="bk-new-ssn">NAS / SSN <span class="req">*</span></label>
              <input type="text" id="bk-new-ssn" class="input" placeholder="ex: 492-184-772" />
            </div>
            <div class="form-field">
              <label class="form-label" for="bk-new-date">Date d’inscription</label>
              <input type="date" id="bk-new-date" class="input" value="${todayIso()}" />
            </div>
            <div class="form-field full">
              <label class="form-label" for="bk-new-addr">Adresse complète <span class="req">*</span></label>
              <input type="text" id="bk-new-addr" class="input" placeholder="ex: 500 Ocean Drive, Miami Beach, FL" />
            </div>
          </div>

          ${isRental ? `
            <div class="form-field">
              <label class="form-label" for="bk-emp-id">Employé responsable du check-in <span class="req">*</span></label>
              <select id="bk-emp-id" class="select" required>
                ${store.state.employees.map((e) => `<option value="${esc(e.id)}"${e.id === appState.defaultEmployeeId ? ' selected' : ''}>${esc(e.fullName)} (${esc(e.role)})</option>`).join('')}
              </select>
            </div>
          ` : ''}

          <div class="modal-info-box">
            ${icon('info')} Aucun paiement requis dans cette interface. La chambre sera immédiatement bloquée sur les dates choisies.
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn ${isRental ? 'btn-cyan' : 'btn-primary'} btn-pulse" id="bk-submit">
          ${icon(isRental ? 'key' : 'calendar')} ${isRental ? 'Confirmer la location' : 'Confirmer la réservation'}
        </button>
      `,
      onOpen: (dialog) => {
        let clientMode = 'existing';
        const btnExist = dialog.querySelector('#bk-mode-existing');
        const btnNew = dialog.querySelector('#bk-mode-new');
        const boxExist = dialog.querySelector('#bk-client-existing');
        const boxNew = dialog.querySelector('#bk-client-new');

        const setClientMode = (m) => {
          clientMode = m;
          boxExist.style.display = m === 'existing' ? 'flex' : 'none';
          boxNew.style.display = m === 'new' ? 'grid' : 'none';
          btnExist.className = `btn btn-sm ${m === 'existing' ? 'btn-primary' : 'btn-ghost'}`;
          btnNew.className = `btn btn-sm ${m === 'new' ? 'btn-primary' : 'btn-ghost'}`;
        };
        btnExist.addEventListener('click', () => setClientMode('existing'));
        btnNew.addEventListener('click', () => setClientMode('new'));

        const inEl = dialog.querySelector('#bk-in');
        const outEl = dialog.querySelector('#bk-out');
        const totalEl = dialog.querySelector('#bk-total');
        const nightsEl = dialog.querySelector('#bk-nights');
        const updateSummary = () => {
          const n = calcNights(inEl.value, outEl.value);
          nightsEl.textContent = n > 0 ? `${n} nuit${n > 1 ? 's' : ''}` : 'Dates invalides';
          totalEl.textContent = n > 0 ? formatMoney(room.price * n) : '—';
        };
        inEl.addEventListener('change', updateSummary);
        outEl.addEventListener('change', updateSummary);

        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#bk-submit').addEventListener('click', () => {
          try {
            let clientId = dialog.querySelector('#bk-client-id').value;
            if (clientMode === 'new') {
              const created = store.saveClient({
                fullName: dialog.querySelector('#bk-new-name').value,
                ssn: dialog.querySelector('#bk-new-ssn').value,
                address: dialog.querySelector('#bk-new-addr').value,
                registeredAt: dialog.querySelector('#bk-new-date').value || todayIso(),
              });
              clientId = created.id;
            }
            if (isRental) {
              const empId = dialog.querySelector('#bk-emp-id').value;
              store.createDirectRental({
                roomId: room.id,
                clientId,
                employeeId: empId,
                checkIn: inEl.value,
                checkOut: outEl.value,
              });
              showToast(`Location directe créée — Chambre ${room.roomNumber} (${hotel.name}).`);
            } else {
              store.createReservation({
                roomId: room.id,
                clientId,
                checkIn: inEl.value,
                checkOut: outEl.value,
              });
              showToast(`Réservation confirmée — Chambre ${room.roomNumber} (${hotel.name}).`);
            }
            closeModal();
            renderActiveView();
          } catch (err) {
            showToast(err.message || 'Impossible de valider.', 'error');
          }
        });
      },
    });
  }

  // =========================================================================
  // SECTION 2: DASHBOARD EMPLOYÉ (RÉSERVATIONS & LOCATIONS)
  // =========================================================================
  function renderEmployeeView() {
    const container = document.getElementById('view-employee');
    const activeRes = store.state.reservations.filter((r) => r.status === 'active');
    const activeRent = store.state.rentals.filter((r) => r.status === 'active');
    const totalRes = store.state.reservations.length;
    const totalRent = store.state.rentals.length;

    container.innerHTML = `
      <div class="hero">
        <div class="hero-content">
          <div class="hero-eyebrow">${icon('briefcase')} Espace réception &amp; opérations</div>
          <h1 class="hero-title">Dashboard Employé</h1>
          <p class="hero-desc">Convertissez les réservations actives en locations en un seul clic, enregistrez des arrivées sans réservation (walk-in) et consultez l’historique intégral archivé.</p>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <div class="hero-stat-value">${activeRes.length}</div>
            <div class="hero-stat-label">Rés. actives</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-value">${activeRent.length}</div>
            <div class="hero-stat-label">Locations live</div>
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon cyan">${icon('calendar')}</div>
          <div>
            <div class="kpi-value">${activeRes.length}</div>
            <div class="kpi-label">Réservations actives</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon magenta">${icon('key')}</div>
          <div>
            <div class="kpi-value">${activeRent.length}</div>
            <div class="kpi-label">Locations en cours</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon purple">${icon('history')}</div>
          <div>
            <div class="kpi-value">${totalRes}</div>
            <div class="kpi-label">Historique réservations</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon green">${icon('layers')}</div>
          <div>
            <div class="kpi-value">${totalRent}</div>
            <div class="kpi-label">Historique locations</div>
          </div>
        </div>
      </div>

      <div class="subtabs" role="tablist">
        <button class="subtab-btn ${appState.employeeTab === 'active' ? 'active' : ''}" data-emp-tab="active">
          ${icon('zap')} Réservations actives <span class="subtab-count">${activeRes.length}</span>
        </button>
        <button class="subtab-btn ${appState.employeeTab === 'walkin' ? 'active' : ''}" data-emp-tab="walkin">
          ${icon('key')} Location directe (Walk-in)
        </button>
        <button class="subtab-btn ${appState.employeeTab === 'res_history' ? 'active' : ''}" data-emp-tab="res_history">
          ${icon('history')} Historique réservations <span class="subtab-count">${totalRes}</span>
        </button>
        <button class="subtab-btn ${appState.employeeTab === 'rent_history' ? 'active' : ''}" data-emp-tab="rent_history">
          ${icon('archive')} Historique locations <span class="subtab-count">${totalRent}</span>
        </button>
      </div>

      <div class="glass-panel" id="emp-panel"></div>
    `;

    hydrateIcons(container);
    container.querySelectorAll('[data-emp-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.employeeTab = btn.getAttribute('data-emp-tab');
        appState.employeeSearch = '';
        appState.employeeStatusFilter = 'ALL';
        renderEmployeeView();
      });
    });

    const panel = container.querySelector('#emp-panel');
    if (appState.employeeTab === 'active') renderEmpActiveReservations(panel);
    else if (appState.employeeTab === 'walkin') renderEmpWalkIn(panel);
    else if (appState.employeeTab === 'res_history') renderEmpResHistory(panel);
    else renderEmpRentHistory(panel);
  }

  function renderEmpActiveReservations(panel) {
    const q = appState.employeeSearch.trim().toLowerCase();
    const list = store.state.reservations
      .filter((r) => r.status === 'active')
      .filter((r) => !q || `${r.snapshot.clientName} ${r.snapshot.hotelName} ${r.snapshot.chainName} ${r.snapshot.hotelZone} ${r.snapshot.roomNumber}`.toLowerCase().includes(q));

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="emp-search" class="input" placeholder="Rechercher client, hôtel, chambre…" value="${esc(appState.employeeSearch)}" />
          </div>
        </div>
        <div class="toolbar-right">
          <div class="emp-selector-bar">
            <label for="emp-default-select">${icon('userCheck')} Employé assigné au check-in :</label>
            <select id="emp-default-select" class="select">
              ${store.state.employees.map((e) => `<option value="${esc(e.id)}"${e.id === appState.defaultEmployeeId ? ' selected' : ''}>${esc(e.fullName)} — ${esc(e.role)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>
      ${list.length ? `
        <div class="table-scroll">
          <table class="neon-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Hôtel &amp; Chaîne</th>
                <th>Chambre</th>
                <th>Dates</th>
                <th>Nuits</th>
                <th style="text-align:right;">Action 1-clic</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((r) => {
                const nights = calcNights(r.checkIn, r.checkOut);
                return `
                  <tr>
                    <td>
                      <div class="cell-primary">${esc(r.snapshot.clientName)}</div>
                      <div class="cell-secondary">Créée le ${formatDateFr(r.createdAt)}</div>
                    </td>
                    <td>
                      <div class="cell-primary">${esc(r.snapshot.hotelName)} <span class="stars">${starsHtml(r.snapshot.hotelCategory)}</span></div>
                      <div class="cell-secondary">${esc(r.snapshot.chainName)} • ${esc(r.snapshot.hotelZone)}</div>
                    </td>
                    <td>
                      <span class="badge badge-purple">Ch. ${esc(r.snapshot.roomNumber)}</span>
                      <div class="cell-secondary">${esc(r.snapshot.roomCapacity)} • ${formatMoney(r.snapshot.roomPrice)}/n</div>
                    </td>
                    <td>
                      <div>${formatDateFr(r.checkIn)} → ${formatDateFr(r.checkOut)}</div>
                    </td>
                    <td><strong>${nights}</strong></td>
                    <td style="text-align:right;">
                      <div class="row-actions">
                        <button class="btn btn-primary btn-sm" data-checkin="${esc(r.id)}">
                          ${icon('checkCircle')} Check-in : Convertir en Location
                        </button>
                        <button class="btn btn-danger btn-sm btn-icon" title="Annuler la réservation" data-cancel-res="${esc(r.id)}">
                          ${icon('x')}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state" style="border:none;">
          <div class="empty-icon">${icon('calendar')}</div>
          <h3>Aucune réservation active</h3>
          <p>Toutes les réservations ont été converties ou aucune ne correspond à votre recherche.</p>
        </div>
      `}
    `;

    panel.querySelector('#emp-search').addEventListener('input', (e) => {
      appState.employeeSearch = e.target.value;
      renderEmpActiveReservations(panel);
      const inp = panel.querySelector('#emp-search');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });

    panel.querySelector('#emp-default-select').addEventListener('change', (e) => {
      appState.defaultEmployeeId = e.target.value;
      showToast('Employé assigné mis à jour.', 'info');
    });

    panel.querySelectorAll('[data-checkin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const resId = btn.getAttribute('data-checkin');
        if (!appState.defaultEmployeeId) {
          return showToast('Veuillez sélectionner un employé responsable.', 'error');
        }
        try {
          const rent = store.checkInReservation(resId, appState.defaultEmployeeId);
          showToast(`Check-in réussi ! Location active pour ${rent.snapshot.clientName} (Ch. ${rent.snapshot.roomNumber}).`);
          renderEmployeeView();
          updateChrome();
        } catch (err) {
          showToast(err.message || 'Échec du check-in.', 'error');
        }
      });
    });

    panel.querySelectorAll('[data-cancel-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const resId = btn.getAttribute('data-cancel-res');
        openConfirmModal({
          title: 'Annuler cette réservation ?',
          messageHtml: '<p>La réservation passera au statut <strong>Annulée</strong> dans l’historique et la chambre sera immédiatement libérée.</p>',
          confirmText: 'Oui, annuler',
          danger: true,
          onConfirm: () => {
            store.cancelReservation(resId);
            showToast('Réservation annulée et archivée.', 'info');
            renderEmployeeView();
            updateChrome();
          },
        });
      });
    });
  }

  function renderEmpWalkIn(panel) {
    const w = appState.walkin;
    const zones = store.getZones();
    const filteredHotels = store.state.hotels
      .filter((h) => w.zone === 'ALL' || h.zone === w.zone)
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

    const validDates = w.checkIn && w.checkOut && w.checkOut > w.checkIn;
    const availableRooms = validDates
      ? store.state.rooms
          .filter((r) => {
            const h = store.getHotel(r.hotelId);
            if (!h) return false;
            if (w.zone !== 'ALL' && h.zone !== w.zone) return false;
            if (w.hotelId !== 'ALL' && h.id !== w.hotelId) return false;
            return store.isRoomAvailable(r.id, w.checkIn, w.checkOut);
          })
          .map((r) => ({ room: r, hotel: store.getHotel(r.hotelId) }))
          .sort((a, b) => a.hotel.name.localeCompare(b.hotel.name, 'fr') || a.room.price - b.room.price)
      : [];

    if (!availableRooms.some((x) => x.room.id === w.roomId)) {
      w.roomId = availableRooms[0] ? availableRooms[0].room.id : '';
    }
    const selectedRoomObj = availableRooms.find((x) => x.room.id === w.roomId) || null;
    const nights = calcNights(w.checkIn, w.checkOut);

    panel.innerHTML = `
      <div class="walkin-panel">
        <div style="margin-bottom:18px;">
          <h2 style="margin:0; font-family:var(--font-heading); font-size:20px; color:#fff;">${icon('key')} Enregistrer une location directe (Walk-in)</h2>
          <p class="cell-secondary" style="margin-top:4px; font-size:13.5px;">Pour un client arrivant directement à la réception sans réservation préalable.</p>
        </div>

        <form id="walkin-form">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="wk-in">Date d’arrivée <span class="req">*</span></label>
              <input type="date" id="wk-in" class="input" value="${esc(w.checkIn)}" required />
            </div>
            <div class="form-field">
              <label class="form-label" for="wk-out">Date de départ <span class="req">*</span></label>
              <input type="date" id="wk-out" class="input" value="${esc(w.checkOut)}" required />
            </div>

            <div class="form-field">
              <label class="form-label" for="wk-zone">Filtrer par zone</label>
              <select id="wk-zone" class="select">
                <option value="ALL">Toutes les zones</option>
                ${zones.map((z) => `<option value="${esc(z)}"${w.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="wk-hotel">Filtrer par hôtel</label>
              <select id="wk-hotel" class="select">
                <option value="ALL">Tous les hôtels (${filteredHotels.length})</option>
                ${filteredHotels.map((h) => `<option value="${esc(h.id)}"${w.hotelId === h.id ? ' selected' : ''}>${esc(h.name)} (${esc(h.zone)})</option>`).join('')}
              </select>
            </div>

            <div class="form-field full">
              <label class="form-label" for="wk-room">Chambre disponible <span class="req">*</span> (${availableRooms.length} dispo)</label>
              <select id="wk-room" class="select" required>
                ${availableRooms.length
                  ? availableRooms.map(({ room, hotel }) => `<option value="${esc(room.id)}"${w.roomId === room.id ? ' selected' : ''}>${esc(hotel.name)} — Ch. ${esc(room.roomNumber)} (${esc(room.capacity)}, ${formatArea(room.area)}, Vue ${esc(room.view)}) — ${formatMoney(room.price)}/nuit</option>`).join('')
                  : '<option value="">Aucune chambre disponible pour ces dates</option>'}
              </select>
            </div>

            <div class="form-field full">
              <div class="inline-mode-switch" style="margin-bottom:4px;">
                <button type="button" class="btn btn-sm ${w.clientMode === 'existing' ? 'btn-primary' : 'btn-ghost'}" id="wk-mode-existing">${icon('users')} Client existant</button>
                <button type="button" class="btn btn-sm ${w.clientMode === 'new' ? 'btn-primary' : 'btn-ghost'}" id="wk-mode-new">${icon('userPlus')} Nouveau client</button>
              </div>
            </div>

            ${w.clientMode === 'existing' ? `
              <div class="form-field">
                <label class="form-label" for="wk-client">Client <span class="req">*</span></label>
                <select id="wk-client" class="select" required>
                  ${store.state.clients.map((c) => `<option value="${esc(c.id)}"${w.clientId === c.id ? ' selected' : ''}>${esc(c.fullName)} — NAS: ${esc(c.ssn)}</option>`).join('')}
                </select>
              </div>
            ` : `
              <div class="form-field">
                <label class="form-label" for="wk-new-name">Nom complet du client <span class="req">*</span></label>
                <input type="text" id="wk-new-name" class="input" placeholder="ex: Julien Lavoie" required />
              </div>
              <div class="form-field">
                <label class="form-label" for="wk-new-ssn">NAS / SSN <span class="req">*</span></label>
                <input type="text" id="wk-new-ssn" class="input" placeholder="ex: 482-991-310" required />
              </div>
              <div class="form-field full">
                <label class="form-label" for="wk-new-addr">Adresse complète <span class="req">*</span></label>
                <input type="text" id="wk-new-addr" class="input" placeholder="ex: 245 Biscayne Blvd, Miami, FL" required />
              </div>
            `}

            <div class="form-field">
              <label class="form-label" for="wk-emp">Employé responsable <span class="req">*</span></label>
              <select id="wk-emp" class="select" required>
                ${store.state.employees.map((e) => `<option value="${esc(e.id)}"${w.employeeId === e.id ? ' selected' : ''}>${esc(e.fullName)} (${esc(e.role)})</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="walkin-summary">
            <div>
              <div style="font-weight:700; color:#fff;">
                ${selectedRoomObj ? `${esc(selectedRoomObj.hotel.name)} • Chambre ${esc(selectedRoomObj.room.roomNumber)}` : 'Sélectionnez une chambre disponible'}
              </div>
              <div class="cell-secondary">
                ${nights > 0 ? `${nights} nuit${nights > 1 ? 's' : ''} (${formatDateFr(w.checkIn)} → ${formatDateFr(w.checkOut)})` : 'Dates invalides'}
                ${selectedRoomObj ? ` • Estimation : <strong style="color:var(--neon-cyan);">${formatMoney(selectedRoomObj.room.price * Math.max(0, nights))}</strong>` : ''}
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-pulse" ${!selectedRoomObj || nights <= 0 ? 'disabled' : ''}>
              ${icon('checkCircle')} Créer la location directe
            </button>
          </div>
        </form>
      </div>
    `;

    hydrateIcons(panel);

    panel.querySelector('#wk-in').addEventListener('change', (e) => { w.checkIn = e.target.value; renderEmpWalkIn(panel); });
    panel.querySelector('#wk-out').addEventListener('change', (e) => { w.checkOut = e.target.value; renderEmpWalkIn(panel); });
    panel.querySelector('#wk-zone').addEventListener('change', (e) => { w.zone = e.target.value; w.hotelId = 'ALL'; renderEmpWalkIn(panel); });
    panel.querySelector('#wk-hotel').addEventListener('change', (e) => { w.hotelId = e.target.value; renderEmpWalkIn(panel); });
    panel.querySelector('#wk-room').addEventListener('change', (e) => { w.roomId = e.target.value; renderEmpWalkIn(panel); });
    panel.querySelector('#wk-emp').addEventListener('change', (e) => { w.employeeId = e.target.value; });
    const clEl = panel.querySelector('#wk-client');
    if (clEl) clEl.addEventListener('change', (e) => { w.clientId = e.target.value; });

    panel.querySelector('#wk-mode-existing').addEventListener('click', () => { w.clientMode = 'existing'; renderEmpWalkIn(panel); });
    panel.querySelector('#wk-mode-new').addEventListener('click', () => { w.clientMode = 'new'; renderEmpWalkIn(panel); });

    panel.querySelector('#walkin-form').addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        let clientId = w.clientId;
        if (w.clientMode === 'new') {
          const created = store.saveClient({
            fullName: panel.querySelector('#wk-new-name').value,
            ssn: panel.querySelector('#wk-new-ssn').value,
            address: panel.querySelector('#wk-new-addr').value,
            registeredAt: todayIso(),
          });
          clientId = created.id;
        }
        const rent = store.createDirectRental({
          roomId: w.roomId,
          clientId,
          employeeId: w.employeeId,
          checkIn: w.checkIn,
          checkOut: w.checkOut,
        });
        showToast(`Location directe créée — ${rent.snapshot.clientName}, Ch. ${rent.snapshot.roomNumber}.`);
        appState.employeeTab = 'rent_history';
        renderEmployeeView();
        updateChrome();
      } catch (err) {
        showToast(err.message || 'Erreur lors de la création.', 'error');
      }
    });
  }

  function renderEmpResHistory(panel) {
    const q = appState.employeeSearch.trim().toLowerCase();
    const st = appState.employeeStatusFilter;
    const list = store.state.reservations.filter((r) => {
      if (st !== 'ALL' && r.status !== st) return false;
      if (!q) return true;
      return `${r.snapshot.clientName} ${r.snapshot.hotelName} ${r.snapshot.chainName} ${r.snapshot.hotelZone} ${r.snapshot.roomNumber}`.toLowerCase().includes(q);
    });

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="emp-search" class="input" placeholder="Rechercher dans l’historique…" value="${esc(appState.employeeSearch)}" />
          </div>
          <select id="emp-status" class="select" style="width:auto; min-width:170px;">
            <option value="ALL"${st === 'ALL' ? ' selected' : ''}>Tous les statuts</option>
            <option value="active"${st === 'active' ? ' selected' : ''}>Active</option>
            <option value="checked_in"${st === 'checked_in' ? ' selected' : ''}>Convertie (Check-in)</option>
            <option value="cancelled"${st === 'cancelled' ? ' selected' : ''}>Annulée</option>
            <option value="archived"${st === 'archived' ? ' selected' : ''}>Archivée</option>
          </select>
        </div>
        <div class="toolbar-right">
          <span class="badge badge-muted">${icon('archive')} Historique conservé même après suppression</span>
        </div>
      </div>
      ${list.length ? `
        <div class="table-scroll">
          <table class="neon-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Hôtel &amp; Chaîne</th>
                <th>Chambre</th>
                <th>Séjour</th>
                <th>Statut &amp; Archivage</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((r) => `
                <tr>
                  <td>
                    <div class="cell-primary">${esc(r.snapshot.clientName)}</div>
                    <div class="cell-secondary">Réservée le ${formatDateFr(r.createdAt)}</div>
                  </td>
                  <td>
                    <div class="cell-primary">${esc(r.snapshot.hotelName)} <span class="stars">${starsHtml(r.snapshot.hotelCategory)}</span></div>
                    <div class="cell-secondary">${esc(r.snapshot.chainName)} • ${esc(r.snapshot.hotelZone)}</div>
                  </td>
                  <td>
                    <span class="badge badge-purple">Ch. ${esc(r.snapshot.roomNumber)}</span>
                    <div class="cell-secondary">${esc(r.snapshot.roomCapacity)} • ${formatMoney(r.snapshot.roomPrice)}/n</div>
                  </td>
                  <td>
                    <div>${formatDateFr(r.checkIn)} → ${formatDateFr(r.checkOut)}</div>
                    <div class="cell-secondary">${calcNights(r.checkIn, r.checkOut)} nuit(s)</div>
                  </td>
                  <td>
                    <div class="badges-row">
                      ${statusBadge(r.status)}
                      ${archivedBadges(r.archivedFlags)}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state" style="border:none;">
          <div class="empty-icon">${icon('history')}</div>
          <h3>Aucun enregistrement trouvé</h3>
          <p>Ajustez votre recherche ou le filtre de statut.</p>
        </div>
      `}
    `;

    panel.querySelector('#emp-search').addEventListener('input', (e) => {
      appState.employeeSearch = e.target.value;
      renderEmpResHistory(panel);
      const inp = panel.querySelector('#emp-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    panel.querySelector('#emp-status').addEventListener('change', (e) => {
      appState.employeeStatusFilter = e.target.value;
      renderEmpResHistory(panel);
    });
  }

  function renderEmpRentHistory(panel) {
    const q = appState.employeeSearch.trim().toLowerCase();
    const st = appState.employeeStatusFilter;
    const list = store.state.rentals.filter((r) => {
      if (st !== 'ALL' && r.status !== st) return false;
      if (!q) return true;
      return `${r.snapshot.clientName} ${r.snapshot.employeeName} ${r.snapshot.hotelName} ${r.snapshot.chainName} ${r.snapshot.hotelZone} ${r.snapshot.roomNumber}`.toLowerCase().includes(q);
    });

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="emp-search" class="input" placeholder="Rechercher client, employé, hôtel…" value="${esc(appState.employeeSearch)}" />
          </div>
          <select id="emp-status" class="select" style="width:auto; min-width:170px;">
            <option value="ALL"${st === 'ALL' ? ' selected' : ''}>Tous les statuts</option>
            <option value="active"${st === 'active' ? ' selected' : ''}>En cours</option>
            <option value="completed"${st === 'completed' ? ' selected' : ''}>Terminée</option>
            <option value="archived"${st === 'archived' ? ' selected' : ''}>Archivée</option>
          </select>
        </div>
        <div class="toolbar-right">
          <span class="badge badge-muted">${icon('archive')} Sans historique de paiement • Archivage permanent</span>
        </div>
      </div>
      ${list.length ? `
        <div class="table-scroll">
          <table class="neon-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Hôtel &amp; Chambre</th>
                <th>Employé</th>
                <th>Origine &amp; Séjour</th>
                <th>Statut &amp; Archivage</th>
                <th style="text-align:right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((r) => `
                <tr>
                  <td>
                    <div class="cell-primary">${esc(r.snapshot.clientName)}</div>
                    <div class="cell-secondary">Check-in : ${formatDateFr(r.createdAt)}</div>
                  </td>
                  <td>
                    <div class="cell-primary">${esc(r.snapshot.hotelName)} • <span style="color:var(--neon-cyan);">Ch. ${esc(r.snapshot.roomNumber)}</span></div>
                    <div class="cell-secondary">${esc(r.snapshot.chainName)} • ${esc(r.snapshot.hotelZone)}</div>
                  </td>
                  <td>
                    <div class="cell-primary">${esc(r.snapshot.employeeName || '—')}</div>
                  </td>
                  <td>
                    <div>${formatDateFr(r.checkIn)} → ${formatDateFr(r.checkOut)}</div>
                    <div class="cell-secondary">${r.reservationId ? 'Issue d’une réservation' : 'Location directe (walk-in)'}</div>
                  </td>
                  <td>
                    <div class="badges-row">
                      ${statusBadge(r.status === 'active' ? 'active' : r.status)}
                      ${archivedBadges(r.archivedFlags)}
                    </div>
                  </td>
                  <td style="text-align:right;">
                    ${r.status === 'active' ? `
                      <button class="btn btn-cyan btn-xs" data-checkout="${esc(r.id)}">
                        ${icon('logout')} Check-out
                      </button>
                    ` : `<span class="cell-secondary">—</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state" style="border:none;">
          <div class="empty-icon">${icon('archive')}</div>
          <h3>Aucune location trouvée</h3>
          <p>Modifiez les critères de recherche ou créez une location directe.</p>
        </div>
      `}
    `;

    panel.querySelector('#emp-search').addEventListener('input', (e) => {
      appState.employeeSearch = e.target.value;
      renderEmpRentHistory(panel);
      const inp = panel.querySelector('#emp-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    panel.querySelector('#emp-status').addEventListener('change', (e) => {
      appState.employeeStatusFilter = e.target.value;
      renderEmpRentHistory(panel);
    });
    panel.querySelectorAll('[data-checkout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        try {
          store.completeRental(btn.getAttribute('data-checkout'));
          showToast('Check-out effectué. Chambre libérée !');
          renderEmployeeView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  // =========================================================================
  // SECTION 3: GESTION CRUD (SANS SQL)
  // =========================================================================
  function renderCrudView() {
    const container = document.getElementById('view-crud');
    const t = appState.crudTab;

    container.innerHTML = `
      <div class="hero">
        <div class="hero-content">
          <div class="hero-eyebrow">${icon('database')} Administration sans SQL</div>
          <h1 class="hero-title">Gestion CRUD &amp; Archivage</h1>
          <p class="hero-desc">Ajoutez, modifiez ou supprimez des chaînes, hôtels, chambres, clients et employés. La suppression en cascade préserve intégralement les historiques de réservations et locations.</p>
        </div>
      </div>

      <div class="subtabs" role="tablist">
        <button class="subtab-btn ${t === 'chains' ? 'active' : ''}" data-crud-tab="chains">
          ${icon('layers')} Chaînes <span class="subtab-count">${store.state.chains.length}</span>
        </button>
        <button class="subtab-btn ${t === 'hotels' ? 'active' : ''}" data-crud-tab="hotels">
          ${icon('building')} Hôtels <span class="subtab-count">${store.state.hotels.length}</span>
        </button>
        <button class="subtab-btn ${t === 'rooms' ? 'active' : ''}" data-crud-tab="rooms">
          ${icon('bed')} Chambres <span class="subtab-count">${store.state.rooms.length}</span>
        </button>
        <button class="subtab-btn ${t === 'clients' ? 'active' : ''}" data-crud-tab="clients">
          ${icon('users')} Clients <span class="subtab-count">${store.state.clients.length}</span>
        </button>
        <button class="subtab-btn ${t === 'employees' ? 'active' : ''}" data-crud-tab="employees">
          ${icon('userCheck')} Employés <span class="subtab-count">${store.state.employees.length}</span>
        </button>
      </div>

      <div class="glass-panel" id="crud-panel"></div>
    `;

    hydrateIcons(container);
    container.querySelectorAll('[data-crud-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.crudTab = btn.getAttribute('data-crud-tab');
        appState.crudSearch = '';
        appState.crudChainFilter = 'ALL';
        appState.crudHotelFilter = 'ALL';
        appState.crudRoomLimit = 30;
        renderCrudView();
      });
    });

    const panel = container.querySelector('#crud-panel');
    if (t === 'chains') renderCrudChains(panel);
    else if (t === 'hotels') renderCrudHotels(panel);
    else if (t === 'rooms') renderCrudRooms(panel);
    else if (t === 'clients') renderCrudClients(panel);
    else renderCrudEmployees(panel);
  }

  function renderCrudChains(panel) {
    const q = appState.crudSearch.trim().toLowerCase();
    const list = store.state.chains.filter((c) => !q || `${c.name} ${c.headquarters} ${c.emails.join(' ')}`.toLowerCase().includes(q));

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="crud-search" class="input" placeholder="Rechercher une chaîne…" value="${esc(appState.crudSearch)}" />
          </div>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-primary btn-sm" id="crud-add">${icon('plus')} Ajouter une chaîne</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="neon-table">
          <thead>
            <tr>
              <th>Chaîne hôtelière</th>
              <th>Siège social</th>
              <th>Nb. hôtels</th>
              <th>Contacts</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map((c) => `
              <tr>
                <td><div class="cell-primary">${esc(c.name)}</div></td>
                <td>${esc(c.headquarters)}</td>
                <td><span class="badge badge-purple">${store.getHotelCountByChain(c.id)} hôtels</span></td>
                <td>
                  <div class="cell-secondary">${icon('mail')} ${esc(c.emails.join(', '))}</div>
                  <div class="cell-secondary">${icon('phone')} ${esc(c.phones.join(', '))}</div>
                </td>
                <td style="text-align:right;">
                  <div class="row-actions">
                    <button class="btn btn-ghost btn-xs btn-icon" title="Modifier" data-edit="${esc(c.id)}">${icon('edit')}</button>
                    <button class="btn btn-danger btn-xs btn-icon" title="Supprimer" data-del="${esc(c.id)}">${icon('trash')}</button>
                  </div>
                </td>
              </tr>
            `).join('') : `<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--text-muted);">Aucune chaîne trouvée.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    bindCrudSearch(panel, renderCrudChains);
    panel.querySelector('#crud-add').addEventListener('click', () => openChainModal(null));
    panel.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openChainModal(b.getAttribute('data-edit'))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => confirmDeleteChain(b.getAttribute('data-del'))));
  }

  function renderCrudHotels(panel) {
    const q = appState.crudSearch.trim().toLowerCase();
    const list = store.state.hotels.filter((h) => {
      if (appState.crudChainFilter !== 'ALL' && h.chainId !== appState.crudChainFilter) return false;
      if (!q) return true;
      const chain = store.getChain(h.chainId);
      return `${h.name} ${h.zone} ${h.address} ${chain ? chain.name : ''}`.toLowerCase().includes(q);
    });

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="crud-search" class="input" placeholder="Rechercher un hôtel, une zone…" value="${esc(appState.crudSearch)}" />
          </div>
          <select id="crud-chain-filter" class="select" style="width:auto; min-width:200px;">
            <option value="ALL">Toutes les chaînes</option>
            ${store.state.chains.map((c) => `<option value="${esc(c.id)}"${appState.crudChainFilter === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-primary btn-sm" id="crud-add">${icon('plus')} Ajouter un hôtel</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="neon-table">
          <thead>
            <tr>
              <th>Hôtel</th>
              <th>Chaîne</th>
              <th>Zone &amp; Adresse</th>
              <th>Chambres</th>
              <th>Gestionnaire</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map((h) => {
              const chain = store.getChain(h.chainId);
              const mgr = h.managerId ? store.getEmployee(h.managerId) : null;
              return `
                <tr>
                  <td>
                    <div class="cell-primary">${esc(h.name)}</div>
                    <div class="stars">${starsHtml(h.category)}</div>
                  </td>
                  <td><span class="badge badge-cyan">${esc(chain ? chain.name : '—')}</span></td>
                  <td>
                    <div class="cell-primary">${esc(h.zone)}</div>
                    <div class="cell-secondary">${esc(h.address)}</div>
                  </td>
                  <td><span class="badge badge-purple">${store.getRoomCountByHotel(h.id)} ch.</span></td>
                  <td>
                    <div class="cell-primary">${esc(mgr ? mgr.fullName : 'Non assigné')}</div>
                    <div class="cell-secondary">${esc(h.phones[0] || '')}</div>
                  </td>
                  <td style="text-align:right;">
                    <div class="row-actions">
                      <button class="btn btn-ghost btn-xs btn-icon" title="Modifier" data-edit="${esc(h.id)}">${icon('edit')}</button>
                      <button class="btn btn-danger btn-xs btn-icon" title="Supprimer" data-del="${esc(h.id)}">${icon('trash')}</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);">Aucun hôtel trouvé.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    bindCrudSearch(panel, renderCrudHotels);
    panel.querySelector('#crud-chain-filter').addEventListener('change', (e) => {
      appState.crudChainFilter = e.target.value;
      renderCrudHotels(panel);
    });
    panel.querySelector('#crud-add').addEventListener('click', () => {
      if (!store.state.chains.length) return showToast('Créez d’abord une chaîne hôtelière.', 'error');
      openHotelModal(null);
    });
    panel.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openHotelModal(b.getAttribute('data-edit'))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => confirmDeleteHotel(b.getAttribute('data-del'))));
  }

  function renderCrudRooms(panel) {
    const q = appState.crudSearch.trim().toLowerCase();
    const filteredHotels = store.state.hotels
      .filter((h) => appState.crudChainFilter === 'ALL' || h.chainId === appState.crudChainFilter)
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

    const allMatches = store.state.rooms.filter((r) => {
      const h = store.getHotel(r.hotelId);
      if (!h) return false;
      if (appState.crudChainFilter !== 'ALL' && h.chainId !== appState.crudChainFilter) return false;
      if (appState.crudHotelFilter !== 'ALL' && r.hotelId !== appState.crudHotelFilter) return false;
      if (!q) return true;
      return `${r.roomNumber} ${r.capacity} ${r.view} ${r.condition} ${h.name} ${h.zone}`.toLowerCase().includes(q);
    });

    const visible = allMatches.slice(0, appState.crudRoomLimit);
    const remaining = allMatches.length - visible.length;

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="crud-search" class="input" placeholder="Chambre, type, vue, état…" value="${esc(appState.crudSearch)}" />
          </div>
          <select id="crud-chain-filter" class="select" style="width:auto; min-width:170px;">
            <option value="ALL">Toutes les chaînes</option>
            ${store.state.chains.map((c) => `<option value="${esc(c.id)}"${appState.crudChainFilter === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <select id="crud-hotel-filter" class="select" style="width:auto; min-width:190px;">
            <option value="ALL">Tous les hôtels (${filteredHotels.length})</option>
            ${filteredHotels.map((h) => `<option value="${esc(h.id)}"${appState.crudHotelFilter === h.id ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-primary btn-sm" id="crud-add">${icon('plus')} Ajouter une chambre</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="neon-table">
          <thead>
            <tr>
              <th>Chambre</th>
              <th>Hôtel</th>
              <th>Capacité &amp; Surface</th>
              <th>Prix / nuit</th>
              <th>Vue &amp; État</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${visible.length ? visible.map((r) => {
              const h = store.getHotel(r.hotelId);
              return `
                <tr>
                  <td>
                    <span class="badge badge-purple">Ch. ${esc(r.roomNumber)}</span>
                    ${r.extraBed ? `<div class="cell-secondary" style="margin-top:4px;">Lit supp. possible</div>` : ''}
                  </td>
                  <td>
                    <div class="cell-primary">${esc(h ? h.name : '—')}</div>
                    <div class="cell-secondary">${esc(h ? h.zone : '')}</div>
                  </td>
                  <td>
                    <div class="cell-primary">${esc(r.capacity)} (${CAPACITY_PERSONS[r.capacity] || 2} pers.)</div>
                    <div class="cell-secondary">${formatArea(r.area)}</div>
                  </td>
                  <td><strong style="color:var(--neon-cyan);">${formatMoney(r.price)}</strong></td>
                  <td>
                    <div class="badges-row">
                      ${viewBadge(r.view)}
                      ${conditionBadge(r.condition)}
                    </div>
                  </td>
                  <td style="text-align:right;">
                    <div class="row-actions">
                      <button class="btn btn-ghost btn-xs btn-icon" title="Modifier" data-edit="${esc(r.id)}">${icon('edit')}</button>
                      <button class="btn btn-danger btn-xs btn-icon" title="Supprimer" data-del="${esc(r.id)}">${icon('trash')}</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);">Aucune chambre trouvée.</td></tr>`}
          </tbody>
        </table>
      </div>
      ${remaining > 0 ? `
        <div class="load-more-wrap" style="padding-bottom:20px;">
          <div class="load-more-meta">${visible.length} / ${allMatches.length} chambres affichées</div>
          <button class="btn btn-ghost btn-sm" id="crud-rooms-more">${icon('plus')} Afficher 30 de plus</button>
        </div>
      ` : ''}
    `;

    bindCrudSearch(panel, renderCrudRooms);
    panel.querySelector('#crud-chain-filter').addEventListener('change', (e) => {
      appState.crudChainFilter = e.target.value;
      appState.crudHotelFilter = 'ALL';
      appState.crudRoomLimit = 30;
      renderCrudRooms(panel);
    });
    panel.querySelector('#crud-hotel-filter').addEventListener('change', (e) => {
      appState.crudHotelFilter = e.target.value;
      appState.crudRoomLimit = 30;
      renderCrudRooms(panel);
    });
    panel.querySelector('#crud-add').addEventListener('click', () => {
      if (!store.state.hotels.length) return showToast('Créez d’abord un hôtel.', 'error');
      openRoomModal(null);
    });
    panel.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openRoomModal(b.getAttribute('data-edit'))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => confirmDeleteRoom(b.getAttribute('data-del'))));
    const more = panel.querySelector('#crud-rooms-more');
    if (more) {
      more.addEventListener('click', () => {
        appState.crudRoomLimit += 30;
        renderCrudRooms(panel);
      });
    }
  }

  function renderCrudClients(panel) {
    const q = appState.crudSearch.trim().toLowerCase();
    const list = store.state.clients.filter((c) => !q || `${c.fullName} ${c.address} ${c.ssn}`.toLowerCase().includes(q));

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="crud-search" class="input" placeholder="Nom, adresse, NAS/SSN…" value="${esc(appState.crudSearch)}" />
          </div>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-primary btn-sm" id="crud-add">${icon('userPlus')} Ajouter un client</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="neon-table">
          <thead>
            <tr>
              <th>Nom complet</th>
              <th>Adresse</th>
              <th>NAS / SSN</th>
              <th>Date d’inscription</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map((c) => `
              <tr>
                <td><div class="cell-primary">${esc(c.fullName)}</div></td>
                <td>${esc(c.address)}</td>
                <td><span class="badge badge-muted">${esc(c.ssn)}</span></td>
                <td>${formatDateFr(c.registeredAt)}</td>
                <td style="text-align:right;">
                  <div class="row-actions">
                    <button class="btn btn-ghost btn-xs btn-icon" title="Modifier" data-edit="${esc(c.id)}">${icon('edit')}</button>
                    <button class="btn btn-danger btn-xs btn-icon" title="Supprimer" data-del="${esc(c.id)}">${icon('trash')}</button>
                  </div>
                </td>
              </tr>
            `).join('') : `<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--text-muted);">Aucun client trouvé.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    bindCrudSearch(panel, renderCrudClients);
    panel.querySelector('#crud-add').addEventListener('click', () => openClientModal(null));
    panel.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openClientModal(b.getAttribute('data-edit'))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => confirmDeleteClient(b.getAttribute('data-del'))));
  }

  function renderCrudEmployees(panel) {
    const q = appState.crudSearch.trim().toLowerCase();
    const list = store.state.employees.filter((e) => {
      const h = e.hotelId ? store.getHotel(e.hotelId) : null;
      return !q || `${e.fullName} ${e.role} ${e.ssn} ${e.address} ${h ? h.name : ''}`.toLowerCase().includes(q);
    });

    panel.innerHTML = `
      <div class="panel-toolbar">
        <div class="toolbar-left">
          <div class="search-input-wrap">
            ${icon('search')}
            <input type="text" id="crud-search" class="input" placeholder="Nom, rôle, NAS/SSN, hôtel…" value="${esc(appState.crudSearch)}" />
          </div>
        </div>
        <div class="toolbar-right">
          <button class="btn btn-primary btn-sm" id="crud-add">${icon('userPlus')} Ajouter un employé</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="neon-table">
          <thead>
            <tr>
              <th>Nom complet</th>
              <th>Rôle</th>
              <th>Hôtel assigné</th>
              <th>NAS / SSN</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.length ? list.map((e) => {
              const h = e.hotelId ? store.getHotel(e.hotelId) : null;
              return `
                <tr>
                  <td>
                    <div class="cell-primary">${esc(e.fullName)}</div>
                    <div class="cell-secondary">${esc(e.address)}</div>
                  </td>
                  <td>
                    <span class="badge ${e.role === 'Gestionnaire' ? 'badge-magenta' : 'badge-cyan'}">${esc(e.role)}</span>
                  </td>
                  <td>${h ? esc(h.name) : '<span class="cell-secondary">Non assigné</span>'}</td>
                  <td><span class="badge badge-muted">${esc(e.ssn)}</span></td>
                  <td style="text-align:right;">
                    <div class="row-actions">
                      <button class="btn btn-ghost btn-xs btn-icon" title="Modifier" data-edit="${esc(e.id)}">${icon('edit')}</button>
                      <button class="btn btn-danger btn-xs btn-icon" title="Supprimer" data-del="${esc(e.id)}">${icon('trash')}</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--text-muted);">Aucun employé trouvé.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    bindCrudSearch(panel, renderCrudEmployees);
    panel.querySelector('#crud-add').addEventListener('click', () => openEmployeeModal(null));
    panel.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openEmployeeModal(b.getAttribute('data-edit'))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => confirmDeleteEmployee(b.getAttribute('data-del'))));
  }

  function bindCrudSearch(panel, renderFn) {
    panel.querySelector('#crud-search').addEventListener('input', (e) => {
      appState.crudSearch = e.target.value;
      appState.crudRoomLimit = 30;
      renderFn(panel);
      const inp = panel.querySelector('#crud-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
  }

  // ---- CRUD Modals ----
  function openChainModal(id) {
    const existing = id ? store.getChain(id) : null;
    openModal({
      title: existing ? 'Modifier la chaîne hôtelière' : 'Ajouter une chaîne hôtelière',
      bodyHtml: `
        <form id="chain-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Nom de la chaîne <span class="req">*</span></label>
            <input type="text" id="cf-name" class="input" value="${esc(existing ? existing.name : '')}" required />
          </div>
          <div class="form-field full">
            <label class="form-label">Siège social <span class="req">*</span></label>
            <input type="text" id="cf-hq" class="input" value="${esc(existing ? existing.headquarters : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">E-mails (séparés par virgule) <span class="req">*</span></label>
            <input type="text" id="cf-emails" class="input" value="${esc(existing ? existing.emails.join(', ') : '')}" placeholder="contact@chaine.com" required />
          </div>
          <div class="form-field">
            <label class="form-label">Téléphones (séparés par virgule) <span class="req">*</span></label>
            <input type="text" id="cf-phones" class="input" value="${esc(existing ? existing.phones.join(', ') : '')}" placeholder="+1 305-555-0100" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn btn-primary" id="cf-save">${icon('check')} Enregistrer</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#cf-save').addEventListener('click', () => {
          try {
            store.saveChain({
              name: dialog.querySelector('#cf-name').value,
              headquarters: dialog.querySelector('#cf-hq').value,
              emails: dialog.querySelector('#cf-emails').value.split(','),
              phones: dialog.querySelector('#cf-phones').value.split(','),
            }, id);
            showToast(existing ? 'Chaîne mise à jour.' : 'Chaîne ajoutée.');
            closeModal();
            renderCrudView();
            updateChrome();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      },
    });
  }

  function confirmDeleteChain(id) {
    const chain = store.getChain(id);
    if (!chain) return;
    const impact = store.getCascadeImpact('chain', id);
    openConfirmModal({
      title: `Supprimer « ${chain.name} » ?`,
      danger: true,
      confirmText: 'Supprimer en cascade',
      messageHtml: `
        <p>Cette action supprimera définitivement cette chaîne hôtelière ainsi que ses entités liées :</p>
        <div class="modal-warning-box">
          <strong>Impact en cascade :</strong> ${impact.hotels} hôtel(s) et ${impact.rooms} chambre(s) seront supprimés.
        </div>
        <div class="modal-info-box">
          ${icon('archive')} <strong>Archivage préservé :</strong> ${impact.reservations} réservation(s) et ${impact.rentals} location(s) associées resteront conservées dans l’historique avec le badge <em>Archivé</em>.
        </div>
      `,
      onConfirm: () => {
        store.deleteChain(id);
        syncBounds();
        showToast(`Chaîne « ${chain.name} » supprimée (historiques archivés).`, 'info');
        renderCrudView();
        updateChrome();
      },
    });
  }

  function openHotelModal(id) {
    const existing = id ? store.getHotel(id) : null;
    openModal({
      title: existing ? 'Modifier l’hôtel' : 'Ajouter un hôtel',
      subtitle: 'Un hôtel doit obligatoirement appartenir à une chaîne hôtelière.',
      large: true,
      bodyHtml: `
        <form id="hotel-form" class="form-grid">
          <div class="form-field">
            <label class="form-label">Chaîne hôtelière <span class="req">*</span></label>
            <select id="hf-chain" class="select" required>
              ${store.state.chains.map((c) => `<option value="${esc(c.id)}"${existing && existing.chainId === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Catégorie (étoiles) <span class="req">*</span></label>
            <select id="hf-cat" class="select">
              ${[3, 4, 5].map((n) => `<option value="${n}"${(existing ? existing.category : 4) === n ? ' selected' : ''}>${n} étoiles (${starsHtml(n)})</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Nom de l’hôtel <span class="req">*</span></label>
            <input type="text" id="hf-name" class="input" value="${esc(existing ? existing.name : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">Zone / Ville <span class="req">*</span></label>
            <input type="text" id="hf-zone" class="input" list="zones-datalist" value="${esc(existing ? existing.zone : '')}" required />
            <datalist id="zones-datalist">
              ${store.getZones().map((z) => `<option value="${esc(z)}"></option>`).join('')}
            </datalist>
          </div>
          <div class="form-field full">
            <label class="form-label">Adresse <span class="req">*</span></label>
            <input type="text" id="hf-addr" class="input" value="${esc(existing ? existing.address : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">E-mails (séparés par virgule) <span class="req">*</span></label>
            <input type="text" id="hf-emails" class="input" value="${esc(existing ? existing.emails.join(', ') : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">Téléphones (séparés par virgule) <span class="req">*</span></label>
            <input type="text" id="hf-phones" class="input" value="${esc(existing ? existing.phones.join(', ') : '')}" required />
          </div>
          <div class="form-field full">
            <label class="form-label">Gestionnaire</label>
            <select id="hf-mgr" class="select">
              <option value="">Aucun gestionnaire assigné</option>
              ${store.state.employees.map((e) => `<option value="${esc(e.id)}"${existing && existing.managerId === e.id ? ' selected' : ''}>${esc(e.fullName)} (${esc(e.role)})</option>`).join('')}
            </select>
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn btn-primary" id="hf-save">${icon('check')} Enregistrer</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#hf-save').addEventListener('click', () => {
          try {
            store.saveHotel({
              chainId: dialog.querySelector('#hf-chain').value,
              category: Number(dialog.querySelector('#hf-cat').value),
              name: dialog.querySelector('#hf-name').value,
              zone: dialog.querySelector('#hf-zone').value,
              address: dialog.querySelector('#hf-addr').value,
              emails: dialog.querySelector('#hf-emails').value.split(','),
              phones: dialog.querySelector('#hf-phones').value.split(','),
              managerId: dialog.querySelector('#hf-mgr').value || null,
            }, id);
            showToast(existing ? 'Hôtel mis à jour.' : 'Hôtel ajouté.');
            closeModal();
            renderCrudView();
            updateChrome();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      },
    });
  }

  function confirmDeleteHotel(id) {
    const hotel = store.getHotel(id);
    if (!hotel) return;
    const impact = store.getCascadeImpact('hotel', id);
    openConfirmModal({
      title: `Supprimer « ${hotel.name} » ?`,
      danger: true,
      confirmText: 'Supprimer en cascade',
      messageHtml: `
        <div class="modal-warning-box">
          <strong>Impact en cascade :</strong> ${impact.rooms} chambre(s) de cet hôtel seront supprimées.
        </div>
        <div class="modal-info-box">
          ${icon('archive')} <strong>Archivage préservé :</strong> ${impact.reservations} réservation(s) et ${impact.rentals} location(s) associées resteront conservées dans l’historique.
        </div>
      `,
      onConfirm: () => {
        store.deleteHotel(id);
        syncBounds();
        showToast(`Hôtel « ${hotel.name} » supprimé (historiques archivés).`, 'info');
        renderCrudView();
        updateChrome();
      },
    });
  }

  function openRoomModal(id) {
    const existing = id ? store.getRoom(id) : null;
    const selectedAmenities = new Set(existing ? existing.amenities : ['TV 4K', 'Climatisation', 'Wi-Fi Fibre']);
    openModal({
      title: existing ? `Modifier la chambre ${existing.roomNumber}` : 'Ajouter une chambre',
      subtitle: 'Une chambre doit obligatoirement appartenir à un hôtel.',
      large: true,
      bodyHtml: `
        <form id="room-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Hôtel <span class="req">*</span></label>
            <select id="rf-hotel" class="select" required>
              ${store.state.hotels.map((h) => `<option value="${esc(h.id)}"${existing && existing.hotelId === h.id ? ' selected' : ''}>${esc(h.name)} (${esc(h.zone)})</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Numéro de chambre <span class="req">*</span></label>
            <input type="text" id="rf-num" class="input" value="${esc(existing ? existing.roomNumber : '')}" placeholder="ex: 304 ou PH-1" required />
          </div>
          <div class="form-field">
            <label class="form-label">Capacité <span class="req">*</span></label>
            <select id="rf-cap" class="select">
              ${Object.keys(CAPACITY_PERSONS).map((cap) => `<option value="${cap}"${(existing ? existing.capacity : 'Double') === cap ? ' selected' : ''}>${cap} (${CAPACITY_PERSONS[cap]} pers.)</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Prix par nuit ($) <span class="req">*</span></label>
            <input type="number" id="rf-price" class="input" min="1" value="${esc(existing ? existing.price : 220)}" required />
          </div>
          <div class="form-field">
            <label class="form-label">Superficie (m²) <span class="req">*</span></label>
            <input type="number" id="rf-area" class="input" min="1" value="${esc(existing ? existing.area : 38)}" required />
          </div>
          <div class="form-field">
            <label class="form-label">Vue <span class="req">*</span></label>
            <select id="rf-view" class="select">
              ${VIEWS.map((v) => `<option value="${v}"${(existing ? existing.view : 'Mer') === v ? ' selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label">Lit supplémentaire</label>
            <select id="rf-extra" class="select">
              <option value="true"${!existing || existing.extraBed ? ' selected' : ''}>Oui, possible</option>
              <option value="false"${existing && !existing.extraBed ? ' selected' : ''}>Non</option>
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label">État / dommages éventuels</label>
            <input type="text" id="rf-cond" class="input" list="cond-datalist" value="${esc(existing ? existing.condition : 'Excellent')}" />
            <datalist id="cond-datalist">
              ${Array.from(new Set(CONDITIONS)).map((c) => `<option value="${esc(c)}"></option>`).join('')}
            </datalist>
          </div>
          <div class="form-field full">
            <label class="form-label">Commodités</label>
            <div class="amenities-grid">
              ${ALL_AMENITIES.map((a) => `
                <label class="check-chip">
                  <input type="checkbox" value="${esc(a)}" ${selectedAmenities.has(a) ? 'checked' : ''} />
                  <span>${esc(a)}</span>
                </label>
              `).join('')}
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn btn-primary" id="rf-save">${icon('check')} Enregistrer</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#rf-save').addEventListener('click', () => {
          try {
            const amenities = Array.from(dialog.querySelectorAll('.amenities-grid input:checked')).map((el) => el.value);
            store.saveRoom({
              hotelId: dialog.querySelector('#rf-hotel').value,
              roomNumber: dialog.querySelector('#rf-num').value,
              capacity: dialog.querySelector('#rf-cap').value,
              price: Number(dialog.querySelector('#rf-price').value),
              area: Number(dialog.querySelector('#rf-area').value),
              view: dialog.querySelector('#rf-view').value,
              extraBed: dialog.querySelector('#rf-extra').value === 'true',
              condition: dialog.querySelector('#rf-cond').value,
              amenities,
            }, id);
            syncBounds();
            showToast(existing ? 'Chambre mise à jour.' : 'Chambre ajoutée.');
            closeModal();
            renderCrudView();
            updateChrome();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      },
    });
  }

  function confirmDeleteRoom(id) {
    const room = store.getRoom(id);
    if (!room) return;
    const impact = store.getCascadeImpact('room', id);
    openConfirmModal({
      title: `Supprimer la chambre ${room.roomNumber} ?`,
      danger: true,
      confirmText: 'Supprimer',
      messageHtml: `
        <p>La chambre sera retirée de l’inventaire disponible.</p>
        <div class="modal-info-box">
          ${icon('archive')} <strong>Archivage préservé :</strong> ${impact.reservations} réservation(s) et ${impact.rentals} location(s) associées resteront conservées dans l’historique.
        </div>
      `,
      onConfirm: () => {
        store.deleteRoom(id);
        syncBounds();
        showToast(`Chambre ${room.roomNumber} supprimée (historiques archivés).`, 'info');
        renderCrudView();
        updateChrome();
      },
    });
  }

  function openClientModal(id) {
    const existing = id ? store.getClient(id) : null;
    openModal({
      title: existing ? 'Modifier le client' : 'Ajouter un client',
      bodyHtml: `
        <form id="client-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Nom complet <span class="req">*</span></label>
            <input type="text" id="clf-name" class="input" value="${esc(existing ? existing.fullName : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">NAS / SSN <span class="req">*</span></label>
            <input type="text" id="clf-ssn" class="input" value="${esc(existing ? existing.ssn : '')}" placeholder="ex: 482-910-374" required />
          </div>
          <div class="form-field">
            <label class="form-label">Date d’inscription <span class="req">*</span></label>
            <input type="date" id="clf-date" class="input" value="${esc(existing ? existing.registeredAt : todayIso())}" required />
          </div>
          <div class="form-field full">
            <label class="form-label">Adresse <span class="req">*</span></label>
            <input type="text" id="clf-addr" class="input" value="${esc(existing ? existing.address : '')}" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn btn-primary" id="clf-save">${icon('check')} Enregistrer</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#clf-save').addEventListener('click', () => {
          try {
            store.saveClient({
              fullName: dialog.querySelector('#clf-name').value,
              ssn: dialog.querySelector('#clf-ssn').value,
              registeredAt: dialog.querySelector('#clf-date').value,
              address: dialog.querySelector('#clf-addr').value,
            }, id);
            showToast(existing ? 'Client mis à jour.' : 'Client ajouté.');
            closeModal();
            renderCrudView();
            updateChrome();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      },
    });
  }

  function confirmDeleteClient(id) {
    const client = store.getClient(id);
    if (!client) return;
    const impact = store.getCascadeImpact('client', id);
    openConfirmModal({
      title: `Supprimer « ${client.fullName} » ?`,
      danger: true,
      confirmText: 'Supprimer',
      messageHtml: `
        <div class="modal-info-box">
          ${icon('archive')} Ses ${impact.reservations} réservation(s) et ${impact.rentals} location(s) seront conservées dans l’historique avec le badge <em>Client archivé</em>.
        </div>
      `,
      onConfirm: () => {
        store.deleteClient(id);
        showToast(`Client « ${client.fullName} » supprimé.`, 'info');
        renderCrudView();
        updateChrome();
      },
    });
  }

  function openEmployeeModal(id) {
    const existing = id ? store.getEmployee(id) : null;
    const roles = ['Gestionnaire', 'Réceptionniste', "Agent d'accueil", 'Superviseur', 'Concierge'];
    openModal({
      title: existing ? 'Modifier l’employé' : 'Ajouter un employé',
      bodyHtml: `
        <form id="emp-form" class="form-grid">
          <div class="form-field full">
            <label class="form-label">Nom complet <span class="req">*</span></label>
            <input type="text" id="ef-name" class="input" value="${esc(existing ? existing.fullName : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">NAS / SSN <span class="req">*</span></label>
            <input type="text" id="ef-ssn" class="input" value="${esc(existing ? existing.ssn : '')}" required />
          </div>
          <div class="form-field">
            <label class="form-label">Rôle <span class="req">*</span></label>
            <select id="ef-role" class="select">
              ${roles.map((r) => `<option value="${esc(r)}"${(existing ? existing.role : 'Réceptionniste') === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label">Hôtel assigné</label>
            <select id="ef-hotel" class="select">
              <option value="">Non assigné</option>
              ${store.state.hotels.map((h) => `<option value="${esc(h.id)}"${existing && existing.hotelId === h.id ? ' selected' : ''}>${esc(h.name)} (${esc(h.zone)})</option>`).join('')}
            </select>
          </div>
          <div class="form-field full">
            <label class="form-label">Adresse <span class="req">*</span></label>
            <input type="text" id="ef-addr" class="input" value="${esc(existing ? existing.address : '')}" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-ghost" data-modal-cancel>Annuler</button>
        <button class="btn btn-primary" id="ef-save">${icon('check')} Enregistrer</button>
      `,
      onOpen: (dialog) => {
        dialog.querySelector('[data-modal-cancel]').addEventListener('click', closeModal);
        dialog.querySelector('#ef-save').addEventListener('click', () => {
          try {
            store.saveEmployee({
              fullName: dialog.querySelector('#ef-name').value,
              ssn: dialog.querySelector('#ef-ssn').value,
              role: dialog.querySelector('#ef-role').value,
              hotelId: dialog.querySelector('#ef-hotel').value || null,
              address: dialog.querySelector('#ef-addr').value,
            }, id);
            showToast(existing ? 'Employé mis à jour.' : 'Employé ajouté.');
            closeModal();
            renderCrudView();
            updateChrome();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      },
    });
  }

  function confirmDeleteEmployee(id) {
    const emp = store.getEmployee(id);
    if (!emp) return;
    const impact = store.getCascadeImpact('employee', id);
    openConfirmModal({
      title: `Supprimer « ${emp.fullName} » ?`,
      danger: true,
      confirmText: 'Supprimer',
      messageHtml: `
        ${impact.hotelsManaged ? `<div class="modal-warning-box">Cet employé gère actuellement <strong>${impact.hotelsManaged} hôtel(s)</strong> (le poste deviendra vacant).</div>` : ''}
        <div class="modal-info-box">
          ${icon('archive')} Ses ${impact.rentals} location(s) traitées resteront conservées dans l’historique avec le badge <em>Employé archivé</em>.
        </div>
      `,
      onConfirm: () => {
        store.deleteEmployee(id);
        showToast(`Employé « ${emp.fullName} » supprimé.`, 'info');
        renderCrudView();
        updateChrome();
      },
    });
  }

  // =========================================================================
  // SECTION 4: VUES EN TEMPS RÉEL (ANALYTICS / VUES SQL)
  // =========================================================================
  function renderAnalyticsView() {
    const container = document.getElementById('view-analytics');
    const a = appState.analytics;
    const zoneRows = store.getAvailableRoomsByZone(a.checkIn, a.checkOut);
    const totalAvail = zoneRows.reduce((s, r) => s + r.availableRooms, 0);
    const totalRooms = zoneRows.reduce((s, r) => s + r.totalRooms, 0);

    const hotelsSorted = [...store.state.hotels].sort((x, y) => x.name.localeCompare(y.name, 'fr'));
    if (!store.getHotel(a.selectedHotelId) && hotelsSorted.length) {
      a.selectedHotelId = hotelsSorted[0].id;
    }
    const report = a.selectedHotelId ? store.getHotelCapacityReport(a.selectedHotelId) : null;

    container.innerHTML = `
      <div class="hero">
        <div class="hero-content">
          <div class="hero-eyebrow">${icon('barChart')} Vues analytiques SQL en direct</div>
          <h1 class="hero-title">Vues en temps réel</h1>
          <p class="hero-desc">Deux vues dynamiques recalculées instantanément à chaque réservation, location, check-out ou modification CRUD.</p>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <div class="hero-stat-value">${totalAvail}</div>
            <div class="hero-stat-label">Dispo live</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-value">${totalRooms}</div>
            <div class="hero-stat-label">Inventaire</div>
          </div>
        </div>
      </div>

      <div class="analytics-grid">
        <!-- VUE 1: Chambres disponibles par zone -->
        <section class="glass-panel analytics-card">
          <div class="analytics-card-header">
            <div>
              <div class="analytics-badge">${icon('mapPin')} Vue 1 • Disponibilité géographique</div>
              <h2 class="analytics-title">Chambres disponibles par zone</h2>
              <p class="analytics-subtitle">Cliquez sur une zone pour ouvrir la recherche pré-filtrée.</p>
            </div>
          </div>

          <div class="form-grid" style="margin-bottom:18px;">
            <div class="form-field">
              <label class="form-label" for="an-in">Arrivée</label>
              <input type="date" id="an-in" class="input" value="${esc(a.checkIn)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="an-out">Départ</label>
              <input type="date" id="an-out" class="input" value="${esc(a.checkOut)}" />
            </div>
          </div>

          ${zoneRows.length ? `
            <div class="zone-bars">
              ${zoneRows.map((z) => `
                <div class="zone-bar-row" data-jump-zone="${esc(z.zone)}" title="Voir les chambres disponibles à ${esc(z.zone)}">
                  <div class="zone-bar-top">
                    <span class="zone-name">${icon('mapPin')} ${esc(z.zone)} <span class="badge badge-muted">${z.hotels} hôt.</span></span>
                    <span class="zone-stats"><strong>${z.availableRooms}</strong> / ${z.totalRooms} dispo (${z.availabilityRate}%)</span>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill" style="width:${z.availabilityRate}%;"></div>
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="table-scroll">
              <table class="neon-table">
                <thead>
                  <tr>
                    <th>Zone</th>
                    <th>Hôtels</th>
                    <th>Occupées</th>
                    <th>Disponibles</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${zoneRows.map((z) => `
                    <tr>
                      <td class="cell-primary">${esc(z.zone)}</td>
                      <td>${z.hotels}</td>
                      <td><span style="color:var(--neon-magenta);">${z.occupiedRooms}</span></td>
                      <td><strong style="color:var(--neon-cyan);">${z.availableRooms}</strong></td>
                      <td>${z.totalRooms}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="empty-state">
              <div class="empty-icon">${icon('mapPin')}</div>
              <h3>Aucune zone disponible</h3>
              <p>Ajoutez des hôtels et des chambres dans l’onglet Gestion.</p>
            </div>
          `}
        </section>

        <!-- VUE 2: Capacité totale des chambres d'un hôtel -->
        <section class="glass-panel analytics-card">
          <div class="analytics-card-header">
            <div>
              <div class="analytics-badge">${icon('building')} Vue 2 • Capacité d’accueil</div>
              <h2 class="analytics-title">Capacité totale d’un hôtel</h2>
              <p class="analytics-subtitle">Nombre total de voyageurs accueillis et détail par catégorie de chambre.</p>
            </div>
          </div>

          <div class="form-field" style="margin-bottom:6px;">
            <label class="form-label" for="an-hotel">Sélectionner un hôtel</label>
            <select id="an-hotel" class="select">
              ${hotelsSorted.map((h) => {
                const c = store.getChain(h.chainId);
                return `<option value="${esc(h.id)}"${a.selectedHotelId === h.id ? ' selected' : ''}>${esc(h.name)} — ${esc(h.zone)} (${esc(c ? c.name : '')})</option>`;
              }).join('')}
            </select>
          </div>

          ${report ? `
            <div class="capacity-hero">
              <div class="cap-stat highlight">
                <div class="cap-stat-num">${report.totalPersons}</div>
                <div class="cap-stat-lbl">Places standards</div>
              </div>
              <div class="cap-stat">
                <div class="cap-stat-num">${report.totalWithExtraBeds}</div>
                <div class="cap-stat-lbl">Avec lits supp.</div>
              </div>
              <div class="cap-stat">
                <div class="cap-stat-num">${report.roomCount}</div>
                <div class="cap-stat-lbl">Chambres</div>
              </div>
            </div>

            <div class="hotel-meta-strip">
              <span>${icon('layers')} ${esc(report.chain ? report.chain.name : '—')}</span>
              <span>${icon('mapPin')} ${esc(report.hotel.zone)}</span>
              <span class="stars">${starsHtml(report.hotel.category)}</span>
              <span>${icon('userCheck')} ${esc(report.manager ? report.manager.fullName : 'Sans gestionnaire')}</span>
              <span>Prix moy. : <strong style="color:#fff;">${formatMoney(report.avgPrice)}</strong></span>
              <span>Surface moy. : <strong style="color:#fff;">${formatArea(report.avgArea)}</strong></span>
            </div>

            <div class="breakdown-grid">
              ${report.breakdown.map((b) => `
                <div class="breakdown-tile">
                  <div class="breakdown-tile-type">${esc(b.capacity)}</div>
                  <div class="breakdown-tile-val">${b.persons} pers.</div>
                  <div class="breakdown-tile-sub">${b.count} ch. • max ${b.withExtra}</div>
                </div>
              `).join('')}
            </div>

            <div class="table-scroll">
              <table class="neon-table">
                <thead>
                  <tr>
                    <th>Chambre</th>
                    <th>Type</th>
                    <th>Capacité</th>
                    <th>Surface</th>
                    <th>Prix/nuit</th>
                  </tr>
                </thead>
                <tbody>
                  ${report.rooms.map((r) => `
                    <tr>
                      <td><span class="badge badge-purple">Ch. ${esc(r.roomNumber)}</span></td>
                      <td>${esc(r.capacity)}</td>
                      <td><strong>${CAPACITY_PERSONS[r.capacity] || 2}</strong>${r.extraBed ? ' <span class="cell-secondary">(+1 lit)</span>' : ''}</td>
                      <td>${formatArea(r.area)}</td>
                      <td style="color:var(--neon-cyan); font-weight:600;">${formatMoney(r.price)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="empty-state">
              <div class="empty-icon">${icon('building')}</div>
              <h3>Aucun hôtel sélectionné</h3>
              <p>Ajoutez un hôtel pour consulter sa capacité totale.</p>
            </div>
          `}
        </section>
      </div>
    `;

    hydrateIcons(container);

    container.querySelector('#an-in').addEventListener('change', (e) => {
      appState.analytics.checkIn = e.target.value;
      renderAnalyticsView();
    });
    container.querySelector('#an-out').addEventListener('change', (e) => {
      appState.analytics.checkOut = e.target.value;
      renderAnalyticsView();
    });
    container.querySelector('#an-hotel').addEventListener('change', (e) => {
      appState.analytics.selectedHotelId = e.target.value;
      renderAnalyticsView();
    });
    container.querySelectorAll('[data-jump-zone]').forEach((row) => {
      row.addEventListener('click', () => {
        appState.filters.zone = row.getAttribute('data-jump-zone');
        appState.filters.checkIn = appState.analytics.checkIn;
        appState.filters.checkOut = appState.analytics.checkOut;
        appState.searchLimit = 12;
        switchView('search');
        showToast(`Filtre appliqué : ${appState.filters.zone}`, 'info');
      });
    });
  }

  // ---------- Bootstrap ----------
  function init() {
    hydrateIcons(document);

    // Navigation clicks
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(el.getAttribute('data-nav'));
      });
    });

    // Mobile drawer toggle
    document.getElementById('btn-mobile-menu').addEventListener('click', () => {
      document.getElementById('mobile-nav').classList.toggle('open');
    });

    // Unit toggle m² / pi²
    document.getElementById('btn-unit-toggle').addEventListener('click', () => {
      appState.unit = appState.unit === 'm2' ? 'ft2' : 'm2';
      renderActiveView();
      showToast(`Unité affichée : ${appState.unit === 'm2' ? 'mètres carrés (m²)' : 'pieds carrés (pi²)'}`, 'info');
    });

    // Reset seed data
    document.getElementById('btn-reset-data').addEventListener('click', () => {
      openConfirmModal({
        title: 'Réinitialiser la démonstration ?',
        danger: true,
        confirmText: 'Tout réinitialiser',
        messageHtml: '<p>Toutes vos modifications locales seront remplacées par les données initiales (5 chaînes, 40 hôtels, 220 chambres, 18 clients, 56 employés, réservations et locations de départ).</p>',
        onConfirm: () => {
          store.resetToSeed();
          const pb = store.getPriceBounds();
          const ab = store.getAreaBounds();
          const sb = store.getHotelSizeBounds();
          appState.filters = {
            ...appState.filters,
            chainId: 'ALL',
            zone: 'ALL',
            capacity: 'ALL',
            category: 'ALL',
            minPrice: pb.min,
            maxPrice: pb.max,
            minArea: ab.min,
            maxArea: ab.max,
            minHotelRooms: sb.min,
            maxHotelRooms: sb.max,
          };
          appState.analytics.selectedHotelId = (store.state.hotels[0] || {}).id || '';
          appState.defaultEmployeeId = (store.state.employees.find((e) => e.role !== 'Gestionnaire') || store.state.employees[0] || {}).id || '';
          renderActiveView();
          showToast('Données de démonstration restaurées !', 'success');
        },
      });
    });

    // Modal close bindings
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !document.getElementById('modal-backdrop').hidden) {
        closeModal();
      }
    });

    // Handle initial hash
    const hash = (window.location.hash || '').replace('#', '');
    if (['search', 'employee', 'crud', 'analytics'].includes(hash)) {
      appState.view = hash;
    }

    switchView(appState.view);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
