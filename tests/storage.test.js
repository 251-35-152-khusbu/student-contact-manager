const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { ContactStorage } = require('../src/main/storage');

function createTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scm-test-'));
  return { dir, file: path.join(dir, 'contacts.json') };
}

test('creates 5 contacts, persists across restart, searches/gets, edits, and deletes', () => {
  const { dir, file } = createTempDbPath();
  try {
    const store = new ContactStorage(file, { seedOnInit: false });
    assert.equal(store.getAll().length, 0);

    // Create 5 contacts
    const createdIds = [];
    for (let i = 1; i <= 5; i += 1) {
      const created = store.add({
        id: `STU-10${i}`,
        fullName: `Student User ${i}`,
        phone: `+880-1700-00000${i}`,
        email: `student${i}@university.edu`,
        address: `Hall ${i}, Campus Road`,
        category: i % 3 === 0 ? 'Professional' : i % 2 === 0 ? 'Personal' : 'Academic'
      });
      createdIds.push(created.id);
    }

    assert.equal(store.getAll().length, 5);

    // Simulate app restart by instantiating a new ContactStorage on the same JSON file
    const restartedStore = new ContactStorage(file, { seedOnInit: false });
    assert.equal(restartedStore.getAll().length, 5);

    // Get one contact by ID
    const fetched = restartedStore.getById('STU-103');
    assert.ok(fetched);
    assert.equal(fetched.fullName, 'Student User 3');

    // Prevent duplicate Contact ID (case-insensitive)
    assert.throws(
      () =>
        restartedStore.add({
          id: 'stu-103',
          fullName: 'Duplicate User',
          phone: '+880-1700-111222',
          email: 'dup@university.edu',
          address: 'Campus',
          category: 'Academic'
        }),
      /Duplicate Contact ID/i
    );

    // Validate required fields
    assert.throws(
      () =>
        restartedStore.add({
          id: 'STU-999',
          fullName: '',
          phone: '123456',
          email: 'a@b.com',
          address: 'City',
          category: 'Academic'
        }),
      /Full Name is required/i
    );

    // Edit contact
    const updated = restartedStore.update('STU-102', {
      id: 'STU-102',
      fullName: 'Student User Two Updated',
      phone: '+880-1800-222333',
      email: 'updated2@university.edu',
      address: 'New Address',
      category: 'Professional'
    });
    assert.equal(updated.fullName, 'Student User Two Updated');
    assert.equal(restartedStore.getById('STU-102').category, 'Professional');

    // Prevent ID collision on edit
    assert.throws(
      () =>
        restartedStore.update('STU-102', {
          id: 'STU-101',
          fullName: 'Collision',
          phone: '+880-1800-222333',
          email: 'updated2@university.edu',
          address: 'New Address',
          category: 'Professional'
        }),
      /already uses ID/i
    );

    // Delete contact
    const removed = restartedStore.delete('STU-104');
    assert.equal(removed.id, 'STU-104');
    assert.equal(restartedStore.getById('STU-104'), null);
    assert.equal(restartedStore.getAll().length, 4);

    // Verify persistence after delete
    const finalStore = new ContactStorage(file, { seedOnInit: false });
    assert.equal(finalStore.getAll().length, 4);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('auto-generates unique sequential SCM IDs', () => {
  const { dir, file } = createTempDbPath();
  try {
    const store = new ContactStorage(file, { seedOnInit: true });
    const nextId = store.generateNextId();
    assert.equal(nextId, 'SCM-1007');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
