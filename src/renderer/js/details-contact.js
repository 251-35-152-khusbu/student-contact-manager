(() => {
  if (localStorage.getItem('scm_theme') === 'light') {
    document.body.classList.add('theme-light');
  }

  const params = new URLSearchParams(window.location.search);
  let currentId = params.get('id') || '';
  let loadedContact = null;

  const el = {
    error: document.getElementById('detailsError'),
    avatar: document.getElementById('detailAvatar'),
    fullName: document.getElementById('detailFullName'),
    idBadge: document.getElementById('detailIdBadge'),
    categoryBadge: document.getElementById('detailCategoryBadge'),
    completenessLabel: document.getElementById('completenessLabel'),
    completenessFill: document.getElementById('completenessFill'),
    phone: document.getElementById('detailPhone'),
    email: document.getElementById('detailEmail'),
    address: document.getElementById('detailAddress'),
    timestamps: document.getElementById('detailTimestamps'),
    editBtn: document.getElementById('editFromDetailsBtn'),
    copyBtn: document.getElementById('copySummaryBtn'),
    closeBtn: document.getElementById('closeBtn'),
    toast: document.getElementById('toast')
  };

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  function formatDate(iso) {
    if (!iso) return 'N/A';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
  }

  async function loadDetails() {
    if (!currentId) {
      el.error.textContent = 'No Contact ID was provided.';
      el.error.classList.add('visible');
      return;
    }

    const res = await window.contactAPI.getContactById(currentId);
    if (!res.ok) {
      el.error.textContent = res.error || 'Contact not found.';
      el.error.classList.add('visible');
      return;
    }

    el.error.classList.remove('visible');
    const c = res.data;
    loadedContact = c;

    const catClass = c.category.toLowerCase();
    const initials = c.fullName
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    el.avatar.className = `avatar avatar-lg ${catClass}`;
    el.avatar.textContent = initials;
    el.fullName.textContent = c.fullName;
    el.idBadge.textContent = c.id;
    el.categoryBadge.className = `category-badge ${catClass}`;
    el.categoryBadge.textContent = c.category;

    el.phone.textContent = c.phone;
    el.email.textContent = c.email;
    el.address.textContent = c.address;
    el.timestamps.textContent = `Created: ${formatDate(c.createdAt)} • Updated: ${formatDate(c.updatedAt)}`;

    const fields = [c.id, c.fullName, c.phone, c.email, c.address, c.category];
    const filled = fields.filter((v) => String(v || '').trim().length > 0).length;
    const pct = Math.round((filled / fields.length) * 100);
    el.completenessLabel.textContent = `${pct}%`;
    el.completenessFill.style.width = `${pct}%`;
  }

  el.editBtn.addEventListener('click', () => {
    if (loadedContact) {
      window.contactAPI.openEditWindow(loadedContact.id);
    }
  });

  el.copyBtn.addEventListener('click', async () => {
    if (!loadedContact) return;
    const summary = [
      `ID: ${loadedContact.id}`,
      `Name: ${loadedContact.fullName}`,
      `Category: ${loadedContact.category}`,
      `Phone: ${loadedContact.phone}`,
      `Email: ${loadedContact.email}`,
      `Address: ${loadedContact.address}`
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      showToast('Contact details copied to clipboard.');
    } catch (_) {
      showToast('Clipboard copy not permitted.');
    }
  });

  el.closeBtn.addEventListener('click', () => window.contactAPI.closeCurrentWindow());

  window.contactAPI.onContactsChanged((payload) => {
    if (payload?.action === 'update' && payload.originalId === currentId && payload.contact?.id) {
      currentId = payload.contact.id;
    }
    loadDetails();
  });

  loadDetails();
})();
