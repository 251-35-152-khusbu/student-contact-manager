(() => {
  const state = {
    contacts: [],
    searchQuery: '',
    activeCategory: 'All',
    sortBy: 'newest',
    pendingDeleteId: null,
    chartsVisible: true
  };

  const el = {
    kpiTotal: document.getElementById('kpiTotal'),
    kpiAcademic: document.getElementById('kpiAcademic'),
    kpiAcademicPct: document.getElementById('kpiAcademicPct'),
    kpiPersonal: document.getElementById('kpiPersonal'),
    kpiPersonalPct: document.getElementById('kpiPersonalPct'),
    kpiProfessional: document.getElementById('kpiProfessional'),
    kpiProfessionalPct: document.getElementById('kpiProfessionalPct'),
    kpiCards: document.querySelectorAll('.kpi-card'),

    addContactBtn: document.getElementById('addContactBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    toggleThemeBtn: document.getElementById('toggleThemeBtn'),
    toggleChartsBtn: document.getElementById('toggleChartsBtn'),
    chartsGrid: document.getElementById('chartsGrid'),

    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    categoryPills: document.querySelectorAll('#categoryPills .pill-btn'),
    barModeButtons: document.querySelectorAll('[data-barmode]'),
    sortSelect: document.getElementById('sortSelect'),

    tableBody: document.getElementById('contactsTableBody'),
    emptyState: document.getElementById('emptyState'),
    tableCountText: document.getElementById('tableCountText'),

    deleteModal: document.getElementById('deleteModal'),
    deleteModalText: document.getElementById('deleteModalText'),
    cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
    confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
    toast: document.getElementById('toast')
  };

  let toastTimer = null;

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove('show');
    }, 2600);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  function setCategoryFilter(category) {
    if (category !== 'All' && state.activeCategory === category) {
      state.activeCategory = 'All';
    } else {
      state.activeCategory = category;
    }

    el.categoryPills.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.category === state.activeCategory);
    });
    el.kpiCards.forEach((card) => {
      card.classList.toggle('active', card.dataset.category === state.activeCategory);
    });

    renderAll();
  }

  const graphics = new window.DashboardGraphics({
    donutCanvas: document.getElementById('categoryDonutChart'),
    barCanvas: document.getElementById('domainBarChart'),
    networkCanvas: document.getElementById('networkGraphCanvas'),
    donutLegend: document.getElementById('donutLegend'),
    tooltip: document.getElementById('chartTooltip'),
    onCategoryClick: (category) => setCategoryFilter(category),
    onContactClick: (contactId) => window.contactAPI.openDetailsWindow(contactId)
  });

  function updateKpis() {
    const total = state.contacts.length;
    const academic = state.contacts.filter((c) => c.category === 'Academic').length;
    const personal = state.contacts.filter((c) => c.category === 'Personal').length;
    const professional = state.contacts.filter((c) => c.category === 'Professional').length;

    const pct = (n) => (total ? `${Math.round((n / total) * 100)}% of directory` : '0% of directory');

    el.kpiTotal.textContent = String(total);
    el.kpiAcademic.textContent = String(academic);
    el.kpiAcademicPct.textContent = pct(academic);
    el.kpiPersonal.textContent = String(personal);
    el.kpiPersonalPct.textContent = pct(personal);
    el.kpiProfessional.textContent = String(professional);
    el.kpiProfessionalPct.textContent = pct(professional);
  }

  function getFilteredContacts() {
    const query = state.searchQuery.trim().toLowerCase();
    const filtered = state.contacts.filter((c) => {
      const matchesCategory =
        state.activeCategory === 'All' || c.category === state.activeCategory;
      if (!matchesCategory) return false;
      if (!query) return true;

      return (
        String(c.fullName).toLowerCase().includes(query) ||
        String(c.phone).toLowerCase().includes(query) ||
        String(c.email).toLowerCase().includes(query) ||
        String(c.id).toLowerCase().includes(query) ||
        String(c.address).toLowerCase().includes(query)
      );
    });

    filtered.sort((a, b) => {
      if (state.sortBy === 'name-asc') {
        return a.fullName.localeCompare(b.fullName);
      }
      if (state.sortBy === 'id-asc') {
        return a.id.localeCompare(b.id);
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    return filtered;
  }

  function renderTable() {
    const rows = getFilteredContacts();
    el.tableBody.innerHTML = rows
      .map((contact) => {
        const catClass = contact.category.toLowerCase();
        const initials = getInitials(contact.fullName);
        return `
          <tr>
            <td class="td-contact" data-label="Contact">
              <div class="contact-cell">
                <div class="avatar ${catClass}">${escapeHtml(initials)}</div>
                <div>
                  <div class="contact-name">${escapeHtml(contact.fullName)}</div>
                  <div class="contact-id">${escapeHtml(contact.id)}</div>
                </div>
              </div>
            </td>
            <td data-label="Phone">${escapeHtml(contact.phone)}</td>
            <td data-label="Email">${escapeHtml(contact.email)}</td>
            <td class="address-cell" data-label="Address" title="${escapeHtml(contact.address)}">${escapeHtml(contact.address)}</td>
            <td data-label="Category"><span class="category-badge ${catClass}">${escapeHtml(contact.category)}</span></td>
            <td class="td-actions" data-label="Actions">
              <div class="row-actions">
                <button class="btn btn-sm btn-icon-view" data-action="view" data-id="${escapeHtml(contact.id)}" type="button">View</button>
                <button class="btn btn-sm btn-icon-edit" data-action="edit" data-id="${escapeHtml(contact.id)}" type="button">Edit</button>
                <button class="btn btn-sm btn-icon-delete" data-action="delete" data-id="${escapeHtml(contact.id)}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    el.emptyState.classList.toggle('visible', rows.length === 0);
    el.tableCountText.textContent = `Showing ${rows.length} of ${state.contacts.length} contact${state.contacts.length === 1 ? '' : 's'}`;
  }

  function renderAll() {
    updateKpis();
    renderTable();
    if (state.chartsVisible) {
      graphics.update(state.contacts, state.activeCategory);
    }
  }

  async function loadContacts() {
    const res = await window.contactAPI.getAllContacts();
    if (!res.ok) {
      showToast(res.error || 'Failed to load contacts.');
      return;
    }
    state.contacts = res.data;
    renderAll();
  }

  function openDeleteModal(contactId) {
    const contact = state.contacts.find((c) => c.id === contactId);
    if (!contact) return;
    state.pendingDeleteId = contact.id;
    el.deleteModalText.textContent = `Are you sure you want to delete "${contact.fullName}" (${contact.id})? This change is saved immediately.`;
    el.deleteModal.classList.add('open');
    el.confirmDeleteBtn.focus();
  }

  function closeDeleteModal() {
    state.pendingDeleteId = null;
    el.deleteModal.classList.remove('open');
  }

  // Event listeners
  el.addContactBtn.addEventListener('click', () => {
    window.contactAPI.openAddWindow();
  });

  el.exportJsonBtn.addEventListener('click', async () => {
    const res = await window.contactAPI.exportContactsJson();
    if (res.ok && !res.canceled) {
      showToast('Contacts exported successfully.');
    } else if (!res.ok) {
      showToast(res.error || 'Export failed.');
    }
  });

  el.toggleThemeBtn.addEventListener('click', () => {
    document.body.classList.toggle('theme-light');
    const isLight = document.body.classList.contains('theme-light');
    localStorage.setItem('scm_theme', isLight ? 'light' : 'dark');
    if (state.chartsVisible) {
      graphics.renderAll();
    }
  });

  el.toggleChartsBtn.addEventListener('click', () => {
    state.chartsVisible = !state.chartsVisible;
    el.chartsGrid.classList.toggle('collapsed', !state.chartsVisible);
    el.toggleChartsBtn.textContent = state.chartsVisible ? 'Hide Graphs' : 'Show Graphs';
    if (state.chartsVisible) {
      graphics.update(state.contacts, state.activeCategory);
    }
  });

  el.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    el.clearSearchBtn.classList.toggle('visible', state.searchQuery.length > 0);
    renderTable();
  });

  el.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    el.clearSearchBtn.classList.remove('visible');
    el.searchInput.focus();
    renderTable();
  });

  el.categoryPills.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.category;
      el.categoryPills.forEach((b) =>
        b.classList.toggle('active', b.dataset.category === state.activeCategory)
      );
      el.kpiCards.forEach((card) =>
        card.classList.toggle('active', card.dataset.category === state.activeCategory)
      );
      renderAll();
    });
  });

  el.kpiCards.forEach((card) => {
    card.addEventListener('click', () => {
      setCategoryFilter(card.dataset.category);
    });
  });

  el.barModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      el.barModeButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      graphics.setBarMode(btn.dataset.barmode);
    });
  });

  el.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderTable();
  });

  el.tableBody.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === 'view') {
      window.contactAPI.openDetailsWindow(id);
    } else if (action === 'edit') {
      window.contactAPI.openEditWindow(id);
    } else if (action === 'delete') {
      openDeleteModal(id);
    }
  });

  el.cancelDeleteBtn.addEventListener('click', closeDeleteModal);
  el.deleteModal.addEventListener('click', (e) => {
    if (e.target === el.deleteModal) closeDeleteModal();
  });

  el.confirmDeleteBtn.addEventListener('click', async () => {
    if (!state.pendingDeleteId) return;
    const targetId = state.pendingDeleteId;
    const res = await window.contactAPI.deleteContact(targetId);
    closeDeleteModal();
    if (!res.ok) {
      showToast(res.error || 'Failed to delete contact.');
      return;
    }
    showToast(`Deleted "${res.data.fullName}".`);
    await loadContacts();
  });

  // Subscribe to IPC updates from Main Process
  window.contactAPI.onContactsChanged((payload) => {
    loadContacts();
    if (payload?.action === 'add') {
      showToast(`Added "${payload.contact?.fullName || 'contact'}".`);
    } else if (payload?.action === 'update') {
      showToast(`Updated "${payload.contact?.fullName || 'contact'}".`);
    } else if (payload?.action === 'reset') {
      showToast('Demo contacts restored.');
    }
  });

  window.contactAPI.onMenuAction((action) => {
    if (!action) return;
    if (action.type === 'focus-search') {
      el.searchInput.focus();
      el.searchInput.select();
    } else if (action.type === 'filter-category') {
      state.activeCategory = action.value || 'All';
      el.categoryPills.forEach((b) =>
        b.classList.toggle('active', b.dataset.category === state.activeCategory)
      );
      el.kpiCards.forEach((card) =>
        card.classList.toggle('active', card.dataset.category === state.activeCategory)
      );
      renderAll();
    }
  });

  // Restore saved theme
  if (localStorage.getItem('scm_theme') === 'light') {
    document.body.classList.add('theme-light');
  }

  loadContacts();
})();
