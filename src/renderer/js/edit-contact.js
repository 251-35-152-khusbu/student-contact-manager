(() => {
  if (localStorage.getItem('scm_theme') === 'light') {
    document.body.classList.add('theme-light');
  }

  const params = new URLSearchParams(window.location.search);
  const originalId = params.get('id') || '';

  const form = document.getElementById('editContactForm');
  const subtitle = document.getElementById('editSubtitle');
  const errorBox = document.getElementById('formError');
  const contactIdInput = document.getElementById('contactId');
  const fullNameInput = document.getElementById('fullName');
  const phoneInput = document.getElementById('phone');
  const emailInput = document.getElementById('email');
  const categoryInput = document.getElementById('category');
  const addressInput = document.getElementById('address');
  const cancelBtn = document.getElementById('cancelBtn');
  const saveBtn = document.getElementById('saveBtn');

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.add('visible');
  }

  function clearError() {
    errorBox.textContent = '';
    errorBox.classList.remove('visible');
    [contactIdInput, fullNameInput, phoneInput, emailInput, categoryInput, addressInput].forEach(
      (input) => input.classList.remove('invalid')
    );
  }

  function validateForm() {
    const id = contactIdInput.value.trim();
    const fullName = fullNameInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();
    const category = categoryInput.value.trim();
    const address = addressInput.value.trim();

    if (!id || !/^[A-Za-z0-9_-]{3,24}$/.test(id)) {
      contactIdInput.classList.add('invalid');
      return 'Contact ID must be 3-24 characters (letters, numbers, - or _).';
    }
    if (!fullName || fullName.length < 2) {
      fullNameInput.classList.add('invalid');
      return 'Full Name is required (minimum 2 characters).';
    }
    if (!phone || !/^[+]?[\d\s()-]{6,20}$/.test(phone)) {
      phoneInput.classList.add('invalid');
      return 'Please enter a valid Phone Number.';
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailInput.classList.add('invalid');
      return 'Please enter a valid Email Address.';
    }
    if (!category) {
      categoryInput.classList.add('invalid');
      return 'Please select a Category.';
    }
    if (!address) {
      addressInput.classList.add('invalid');
      return 'Address is required.';
    }
    return null;
  }

  async function loadExistingContact() {
    if (!originalId) {
      showError('No contact ID provided.');
      saveBtn.disabled = true;
      return;
    }

    const res = await window.contactAPI.getContactById(originalId);
    if (!res.ok) {
      showError(res.error || 'Contact not found.');
      saveBtn.disabled = true;
      return;
    }

    const c = res.data;
    subtitle.textContent = `Updating record for ${c.fullName} (${c.id})`;
    contactIdInput.value = c.id;
    fullNameInput.value = c.fullName;
    phoneInput.value = c.phone;
    emailInput.value = c.email;
    categoryInput.value = c.category;
    addressInput.value = c.address;
  }

  cancelBtn.addEventListener('click', () => window.contactAPI.closeCurrentWindow());

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const validationError = validateForm();
    if (validationError) {
      showError(validationError);
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    const res = await window.contactAPI.updateContact(originalId, {
      id: contactIdInput.value.trim(),
      fullName: fullNameInput.value.trim(),
      phone: phoneInput.value.trim(),
      email: emailInput.value.trim(),
      category: categoryInput.value.trim(),
      address: addressInput.value.trim()
    });

    if (!res.ok) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes';
      showError(res.error || 'Could not update contact.');
      return;
    }

    await window.contactAPI.closeCurrentWindow();
  });

  loadExistingContact();
})();
