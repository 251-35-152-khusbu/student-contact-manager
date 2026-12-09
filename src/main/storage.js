const fs = require('fs');
const path = require('path');

const VALID_CATEGORIES = ['Academic', 'Personal', 'Professional'];

const DEFAULT_SEED_CONTACTS = [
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

/**
 * Persistent JSON-backed store for student contacts.
 * Designed so the same storage engine runs in Electron Main and unit tests.
 */
class ContactStorage {
  constructor(filePath, options = {}) {
    this.filePath = filePath;
    this.seedOnInit = options.seedOnInit !== false;
    this.contacts = [];
    this._init();
  }

  _init() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(this.filePath)) {
      this.contacts = this.seedOnInit
        ? DEFAULT_SEED_CONTACTS.map((c) => ({ ...c }))
        : [];
      this._save();
      return;
    }

    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      this.contacts = Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      // Preserve a backup of corrupted data before resetting
      const backupPath = `${this.filePath}.bak-${Date.now()}`;
      try {
        fs.copyFileSync(this.filePath, backupPath);
      } catch (_) {
        // Ignore backup failure
      }
      this.contacts = [];
      this._save();
    }
  }

  _save() {
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(this.contacts, null, 2), 'utf-8');
    fs.renameSync(tempPath, this.filePath);
  }

  _normalizeContactInput(input, existingId = null) {
    if (!input || typeof input !== 'object') {
      throw new Error('Contact payload must be an object.');
    }

    const id = String(input.id || existingId || '').trim();
    const fullName = String(input.fullName || '').trim();
    const phone = String(input.phone || '').trim();
    const email = String(input.email || '').trim();
    const address = String(input.address || '').trim();
    const category = String(input.category || '').trim();

    if (!id) {
      throw new Error('Contact ID is required.');
    }
    if (!/^[A-Za-z0-9_-]{3,24}$/.test(id)) {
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

  generateNextId() {
    let maxNum = 1000;
    for (const contact of this.contacts) {
      const match = String(contact.id).match(/^SCM-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) {
          maxNum = num;
        }
      }
    }

    let candidate = `SCM-${maxNum + 1}`;
    while (this.contacts.some((c) => c.id.toLowerCase() === candidate.toLowerCase())) {
      maxNum += 1;
      candidate = `SCM-${maxNum + 1}`;
    }
    return candidate;
  }

  getAll() {
    return this.contacts.map((c) => ({ ...c }));
  }

  getById(id) {
    const target = String(id || '').trim().toLowerCase();
    const found = this.contacts.find((c) => c.id.toLowerCase() === target);
    return found ? { ...found } : null;
  }

  add(input) {
    const clean = this._normalizeContactInput(
      { ...input, id: input?.id || this.generateNextId() }
    );

    const duplicate = this.contacts.some(
      (c) => c.id.toLowerCase() === clean.id.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Duplicate Contact ID "${clean.id}". Please use a unique ID.`);
    }

    const now = new Date().toISOString();
    const record = {
      ...clean,
      createdAt: now,
      updatedAt: now
    };

    this.contacts.unshift(record);
    this._save();
    return { ...record };
  }

  update(originalId, input) {
    const lookup = String(originalId || '').trim().toLowerCase();
    const index = this.contacts.findIndex((c) => c.id.toLowerCase() === lookup);
    if (index === -1) {
      throw new Error(`Contact "${originalId}" was not found.`);
    }

    const current = this.contacts[index];
    const clean = this._normalizeContactInput(input, current.id);

    const idConflict = this.contacts.some(
      (c, idx) => idx !== index && c.id.toLowerCase() === clean.id.toLowerCase()
    );
    if (idConflict) {
      throw new Error(`Another contact already uses ID "${clean.id}".`);
    }

    const updated = {
      ...current,
      ...clean,
      updatedAt: new Date().toISOString()
    };

    this.contacts[index] = updated;
    this._save();
    return { ...updated };
  }

  delete(id) {
    const lookup = String(id || '').trim().toLowerCase();
    const index = this.contacts.findIndex((c) => c.id.toLowerCase() === lookup);
    if (index === -1) {
      throw new Error(`Contact "${id}" was not found.`);
    }

    const [removed] = this.contacts.splice(index, 1);
    this._save();
    return { ...removed };
  }

  resetDemoData() {
    this.contacts = DEFAULT_SEED_CONTACTS.map((c) => ({ ...c }));
    this._save();
    return this.getAll();
  }
}

module.exports = {
  ContactStorage,
  VALID_CATEGORIES,
  DEFAULT_SEED_CONTACTS
};
