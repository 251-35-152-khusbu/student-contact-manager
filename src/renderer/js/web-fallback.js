(() => {
  // Inside Electron, preload.js already exposes window.contactAPI via contextBridge.
  if (window.contactAPI) return;

  const STORAGE_KEY = 'scm_web_contacts_v1';
  const VALID_CATEGORIES = ['Academic', 'Personal', 'Professional'];
  const DEFAULT_CONTACTS = [
    {
      id: 'SCM-1001',
      fullName: 'Dr. Ananya Rahman',
      phone: '+880-1711-234501',
      email: 'ananya.rahman@university.edu',
      address: 'Faculty Building 3, Room 402, Dhaka',
      category: 'Academic',
      createdAt: '2026-11-28T09:30:00.000Z',
      updatedAt: '2026-11-28T09:30:00.000Z'
    },
    {
      id: 'SCM-1002',
      fullName: 'Tariqul Islam',
      phone: '+880-1812-889910',
      email: 'tariq.islam@techcorp.io',
      address: 'House 14, Road 7, Banani, Dhaka',
      category: 'Professional',
      createdAt: '2026-11-30T14:15:00.000Z',
      updatedAt: '2026-11-30T14:15:00.000Z'
    },
    {
      id: 'SCM-1003',
      fullName: 'Nusrat Jahan',
      phone: '+880-1915-445521',
      email: 'nusrat.jahan@gmail.com',
      address: '22 Green Road, Dhanmondi, Dhaka',
      category: 'Personal',
      createdAt: '2026-12-02T11:00:00.000Z',
      updatedAt: '2026-12-02T11:00:00.000Z'
    },
    {
      id: 'SCM-1004',
      fullName: 'Prof. Mahmud Hasan',
      phone: '+880-1610-332219',
      email: 'm.hasan@cse.university.edu',
      address: 'CSE Lab Wing, Academic Block B',
      category: 'Academic',
      createdAt: '2026-12-04T16:40:00.000Z',
      updatedAt: '2026-12-04T16:40:00.000Z'
    },
    {
      id: 'SCM-1005',
      fullName: 'Farhana Kabir',
      phone: '+880-1755-667788',
      email: 'farhana.kabir@cloudstudio.dev',
      address: 'Level 8, Gulshan Avenue, Dhaka',
      category: 'Professional',
      createdAt: '2026-12-06T10:20:00.000Z',
      updatedAt: '2026-12-06T10:20:00.000Z'
    },
    {
      id: 'SCM-1006',
      fullName: 'Rafiq Ahmed',
      phone: '+880-1552-901234',
      email: 'rafiq.ahmed@outlook.com',
      address: '45 Uttara Sector 11, Dhaka',
      category: 'Personal',
      createdAt: '2026-12-08T18:05:00.000Z',
      updatedAt: '2026-12-08T18:05:00.000Z'
    }
  ];

  const listeners = new Set();
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('scm_contacts_sync') : null;

  function readContacts() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = DEFAULT_CONTACTS.map((c) => ({ ...c }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return DEFAULT_CONTACTS.map((c) => ({ ...c }));
    }
  }

  function writeContacts(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function notify(payload) {
    listeners.forEach((cb) => cb(payload));
    if (channel) {
      channel.postMessage(payload);
    }
  }

  if (channel) {
    channel.addEventListener('message', (e) => {
      listeners.forEach((cb) => cb(e.data));
    });
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      listeners.forEach((cb) => cb({ action: 'refresh' }));
    }
  });

  function validateInput(input, fallbackId = '') {
    const id = String(input?.id || fallbackId || '').trim();
    const fullName = String(input?.fullName || '').trim();
    const phone = String(input?.phone || '').trim();
    const email = String(input?.email || '').trim();
    const address = String(input?.address || '').trim();
    const category = String(input?.category || '').trim();

    if (!id || !/^[A-Za-z0-9_-]{3,24}$/.test(id)) {
      throw new Error('Contact ID must be 3-24 characters (letters, numbers, - or _).');
    }
    if (!fullName || fullName.length < 2) {
      throw new Error('Full Name is required (at least 2 characters).');
    }
    if (!phone || !/^[+]?[\d\s()-]{6,20}$/.test(phone)) {
      throw new Error('A valid Phone Number is required (6-20 digits/symbols).');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('A valid Email Address is required.');
    }
    if (!address) {
      throw new Error('Address is required.');
    }
    if (!VALID_CATEGORIES.includes(category)) {
      throw new Error(`Category must be one of: ${VALID_CATEGORIES.join(', ')}.`);
    }

    return { id, fullName, phone, email, address, category };
  }

  function generateNextId(list) {
    let maxNum = 1000;
    for (const c of list) {
      const m = String(c.id).match(/^SCM-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    let candidate = `SCM-${maxNum + 1}`;
    while (list.some((c) => c.id.toLowerCase() === candidate.toLowerCase())) {
      maxNum += 1;
      candidate = `SCM-${maxNum + 1}`;
    }
    return candidate;
  }

  function openChild(url, name, width, height) {
    const popup = window.open(url, name, `width=${width},height=${height},resizable=yes,scrollbars=yes`);
    if (!popup) {
      window.location.href = url;
    } else {
      popup.focus();
    }
  }

  window.contactAPI = {
    getAllContacts: async () => ({ ok: true, data: readContacts() }),

    getContactById: async (id) => {
      const target = String(id || '').trim().toLowerCase();
      const found = readContacts().find((c) => c.id.toLowerCase() === target);
      return found ? { ok: true, data: found } : { ok: false, error: `Contact "${id}" not found.` };
    },

    generateContactId: async () => ({ ok: true, data: generateNextId(readContacts()) }),

    addContact: async (contact) => {
      try {
        const list = readContacts();
        const clean = validateInput({ ...contact, id: contact?.id || generateNextId(list) });
        if (list.some((c) => c.id.toLowerCase() === clean.id.toLowerCase())) {
          return { ok: false, error: `Duplicate Contact ID "${clean.id}". Please use a unique ID.` };
        }
        const now = new Date().toISOString();
        const created = { ...clean, createdAt: now, updatedAt: now };
        list.unshift(created);
        writeContacts(list);
        notify({ action: 'add', contact: created });
        return { ok: true, data: created };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    },

    updateContact: async (originalId, updates) => {
      try {
        const list = readContacts();
        const lookup = String(originalId || '').trim().toLowerCase();
        const idx = list.findIndex((c) => c.id.toLowerCase() === lookup);
        if (idx === -1) {
          return { ok: false, error: `Contact "${originalId}" was not found.` };
        }
        const current = list[idx];
        const clean = validateInput(updates, current.id);
        if (list.some((c, i) => i !== idx && c.id.toLowerCase() === clean.id.toLowerCase())) {
          return { ok: false, error: `Another contact already uses ID "${clean.id}".` };
        }
        const updated = { ...current, ...clean, updatedAt: new Date().toISOString() };
        list[idx] = updated;
        writeContacts(list);
        notify({ action: 'update', originalId, contact: updated });
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    },

    deleteContact: async (id) => {
      const list = readContacts();
      const lookup = String(id || '').trim().toLowerCase();
      const idx = list.findIndex((c) => c.id.toLowerCase() === lookup);
      if (idx === -1) {
        return { ok: false, error: `Contact "${id}" was not found.` };
      }
      const [removed] = list.splice(idx, 1);
      writeContacts(list);
      notify({ action: 'delete', id: removed.id });
      return { ok: true, data: removed };
    },

    resetDemoContacts: async () => {
      const seeded = DEFAULT_CONTACTS.map((c) => ({ ...c }));
      writeContacts(seeded);
      notify({ action: 'reset' });
      return { ok: true, data: seeded };
    },

    exportContactsJson: async () => {
      const blob = new Blob([JSON.stringify(readContacts(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'student-contacts-export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return { ok: true, filePath: 'student-contacts-export.json' };
    },

    openAddWindow: async () => {
      openChild('add-contact.html', 'scm_add_contact', 560, 700);
      return { ok: true };
    },

    openDetailsWindow: async (id) => {
      openChild(`details-contact.html?id=${encodeURIComponent(id)}`, `scm_details_${id}`, 560, 680);
      return { ok: true };
    },

    openEditWindow: async (id) => {
      openChild(`edit-contact.html?id=${encodeURIComponent(id)}`, `scm_edit_${id}`, 560, 700);
      return { ok: true };
    },

    closeCurrentWindow: async () => {
      if (window.opener && !window.opener.closed) {
        window.close();
      } else {
        window.location.href = 'dashboard.html';
      }
      return { ok: true };
    },

    onContactsChanged: (cb) => {
      if (typeof cb !== 'function') return () => {};
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    onMenuAction: () => () => {}
  };
})();
