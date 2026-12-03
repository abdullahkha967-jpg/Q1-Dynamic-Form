/* =====================================================
   script.js - Logic for the Form with Dynamic Table
   Features: add, edit, delete, validation, messages,
   and saving to localStorage so data survives a refresh.
   ===================================================== */

// ---------- 1. Get all the HTML elements we need ----------
const form = document.getElementById("recordForm");
const fullNameInput = document.getElementById("fullName");
const emailInput = document.getElementById("email");
const phoneInput = document.getElementById("phone");
const addressInput = document.getElementById("address");

const submitBtn = document.getElementById("submitBtn");
const cancelBtn = document.getElementById("cancelBtn");
const formTitle = document.getElementById("form-title");
const messageBox = document.getElementById("message");

const tableBody = document.getElementById("tableBody");
const emptyState = document.getElementById("emptyState");
const recordCount = document.getElementById("recordCount");
const recordsTable = document.getElementById("recordsTable");

const modal = document.getElementById("modal");
const modalText = document.getElementById("modalText");
const confirmDeleteBtn = document.getElementById("confirmDelete");
const cancelDeleteBtn = document.getElementById("cancelDelete");

// ---------- 2. Application data (state) ----------
let records = [];        // array that stores all records
let editingId = null;    // id of the record being edited (null = adding new)
let deleteId = null;     // id of the record waiting for delete confirmation
let messageTimer = null; // timer used to hide the message automatically

const STORAGE_KEY = "studentRecords";

// ---------- 3. localStorage helpers ----------
// Load saved records when the page opens
function loadRecords() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    records = saved ? JSON.parse(saved) : [];
  } catch (error) {
    records = []; // if saved data is broken, start fresh
  }
}

// Save the records array to the browser
function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (error) {
    // Storage may be blocked; the app still works without it
  }
}

// ---------- 4. Validation functions ----------

// Each function returns an error message, or "" if the value is valid.

function validateName(value) {
  if (value === "") return "Full name is required.";
  if (value.length < 3) return "Name must be at least 3 characters.";
  // Letters (any language), spaces, dots, apostrophes and hyphens only
  if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(value)) {
    return "Name can only contain letters and spaces.";
  }
  return "";
}

function validateEmail(value) {
  if (value === "") return "Email address is required.";
  // Pattern: something@something.something (no spaces)
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(value)) return "Enter a valid email, e.g. name@example.com.";
  return "";
}

function validatePhone(value) {
  if (value === "") return "Phone number is required.";
  // Only digits and an optional leading +
  if (!/^\+?[0-9]+$/.test(value)) {
    return "Phone can only contain digits and an optional leading +.";
  }
  // Count only the digits: must be between 7 and 15
  const digitCount = value.replace(/\D/g, "").length;
  if (digitCount < 7 || digitCount > 15) {
    return "Phone number must have 7 to 15 digits.";
  }
  return "";
}

function validateAddress(value) {
  if (value === "") return "Home address is required.";
  if (value.length < 5) return "Address must be at least 5 characters.";
  return "";
}

// Show or clear the error under one input
function setFieldState(input, errorMessage) {
  const errorElement = document.getElementById(input.id + "Error");
  errorElement.textContent = errorMessage;

  if (errorMessage) {
    input.classList.add("invalid");
    input.classList.remove("valid");
  } else {
    input.classList.remove("invalid");
    input.classList.add("valid");
  }
}

// Validate one field by its input element
function validateField(input) {
  const value = input.value.trim();
  let error = "";

  if (input === fullNameInput) error = validateName(value);
  else if (input === emailInput) error = validateEmail(value);
  else if (input === phoneInput) error = validatePhone(value);
  else if (input === addressInput) error = validateAddress(value);

  setFieldState(input, error);
  return error === ""; // true if valid
}

// Validate the whole form; returns true only if every field is valid
function validateForm() {
  const inputs = [fullNameInput, emailInput, phoneInput, addressInput];
  let allValid = true;

  inputs.forEach(function (input) {
    if (!validateField(input)) allValid = false;
  });

  return allValid;
}

// Remove all error/valid styling (used after submit or cancel)
function clearValidationStyles() {
  [fullNameInput, emailInput, phoneInput, addressInput].forEach(function (input) {
    input.classList.remove("valid", "invalid");
    document.getElementById(input.id + "Error").textContent = "";
  });
}

// ---------- 5. Message helper ----------
// type can be "success", "info" or "danger"
function showMessage(text, type) {
  messageBox.textContent = text;
  messageBox.className = "message show " + type;

  clearTimeout(messageTimer);
  messageTimer = setTimeout(function () {
    messageBox.className = "message";
  }, 3500); // hide after 3.5 seconds
}

// ---------- 6. Render (draw) the table ----------
function renderTable() {
  // Remove all old rows first
  tableBody.innerHTML = "";

  records.forEach(function (record, index) {
    const row = document.createElement("tr");
    if (record.id === editingId) row.classList.add("editing");

    // Helper that creates a <td> with text and a data-label (used on mobile)
    function createCell(label, text) {
      const cell = document.createElement("td");
      cell.setAttribute("data-label", label);
      cell.textContent = text; // textContent is safe (prevents HTML injection)
      return cell;
    }

    row.appendChild(createCell("#", index + 1));
    row.appendChild(createCell("Full Name", record.name));
    row.appendChild(createCell("Email", record.email));
    row.appendChild(createCell("Phone", record.phone));
    row.appendChild(createCell("Address", record.address));

    // Action cell with Edit and Delete buttons
    const actionCell = document.createElement("td");
    actionCell.setAttribute("data-label", "Action");

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.className = "btn btn-sm btn-edit";
    editBtn.addEventListener("click", function () {
      startEdit(record.id);
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "btn btn-sm btn-danger";
    deleteBtn.addEventListener("click", function () {
      openDeleteModal(record.id);
    });

    const buttonGroup = document.createElement("div");
    buttonGroup.appendChild(editBtn);
    buttonGroup.appendChild(deleteBtn);
    actionCell.appendChild(buttonGroup);

    row.appendChild(actionCell);
    tableBody.appendChild(row);
  });

  // Show "no records" text or the table
  const hasRecords = records.length > 0;
  emptyState.classList.toggle("hidden", hasRecords);
  recordsTable.classList.toggle("hidden", !hasRecords);

  // Update the counter badge
  recordCount.textContent = records.length + (records.length === 1 ? " record" : " records");
}

// ---------- 7. Add or update a record ----------
form.addEventListener("submit", function (event) {
  event.preventDefault(); // stop the page from refreshing

  if (!validateForm()) {
    showMessage("Please fix the errors in the form.", "danger");
    return;
  }

  // Get clean values
  const data = {
    name: fullNameInput.value.trim(),
    email: emailInput.value.trim(),
    phone: phoneInput.value.trim(),
    address: addressInput.value.trim()
  };

  if (editingId === null) {
    // ----- ADD a new record -----
    data.id = Date.now(); // unique id based on the current time
    records.push(data);
    showMessage("Record added successfully!", "success");
  } else {
    // ----- UPDATE an existing record -----
    const record = records.find(function (r) { return r.id === editingId; });
    if (record) {
      record.name = data.name;
      record.email = data.email;
      record.phone = data.phone;
      record.address = data.address;
    }
    showMessage("Record updated successfully!", "success");
    exitEditMode();
  }

  saveRecords();
  renderTable();
  form.reset();
  clearValidationStyles();
  fullNameInput.focus();
});

// ---------- 8. Edit ----------
function startEdit(id) {
  const record = records.find(function (r) { return r.id === id; });
  if (!record) return;

  editingId = id;

  // Put the record's data back into the form
  fullNameInput.value = record.name;
  emailInput.value = record.email;
  phoneInput.value = record.phone;
  addressInput.value = record.address;

  // Change the form to "edit mode"
  formTitle.textContent = "Edit Record";
  submitBtn.textContent = "Update Record";
  cancelBtn.classList.remove("hidden");

  clearValidationStyles();
  renderTable(); // re-draw to highlight the row being edited

  // Scroll up to the form and focus the first field
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  fullNameInput.focus();
  showMessage("Editing record. Change the details and click Update.", "info");
}

function exitEditMode() {
  editingId = null;
  formTitle.textContent = "Add New Record";
  submitBtn.textContent = "Submit";
  cancelBtn.classList.add("hidden");
}

cancelBtn.addEventListener("click", function () {
  exitEditMode();
  form.reset();
  clearValidationStyles();
  renderTable();
  showMessage("Edit cancelled.", "info");
});

// ---------- 9. Delete (with confirmation popup) ----------
function openDeleteModal(id) {
  const record = records.find(function (r) { return r.id === id; });
  if (!record) return;

  deleteId = id;
  modalText.textContent = 'Are you sure you want to delete "' + record.name + '"? This cannot be undone.';
  modal.classList.remove("hidden");
}

function closeDeleteModal() {
  deleteId = null;
  modal.classList.add("hidden");
}

confirmDeleteBtn.addEventListener("click", function () {
  // Keep every record except the one being deleted
  records = records.filter(function (r) { return r.id !== deleteId; });

  // If the deleted record was being edited, leave edit mode
  if (editingId === deleteId) {
    exitEditMode();
    form.reset();
    clearValidationStyles();
  }

  saveRecords();
  renderTable();
  closeDeleteModal();
  showMessage("Record deleted successfully.", "success");
});

cancelDeleteBtn.addEventListener("click", closeDeleteModal);

// Close the popup when clicking the dark background
modal.addEventListener("click", function (event) {
  if (event.target === modal) closeDeleteModal();
});

// Close the popup with the Escape key
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !modal.classList.contains("hidden")) {
    closeDeleteModal();
  }
});

// ---------- 10. Live validation while typing ----------
// When the user leaves a field, check it immediately
[fullNameInput, emailInput, phoneInput, addressInput].forEach(function (input) {
  input.addEventListener("blur", function () {
    validateField(input);
  });

  // While typing, re-check only if the field already shows an error
  input.addEventListener("input", function () {
    if (input.classList.contains("invalid")) validateField(input);
  });
});

// ---------- 10b. Phone field: allow only numbers while typing ----------
// This runs on every key press AND when text is pasted.
phoneInput.addEventListener("input", function () {
  let value = phoneInput.value;

  // Remember if the user typed a "+" at the very start
  const hasPlus = value.startsWith("+");

  // Remove everything that is not a digit (letters, symbols, spaces)
  value = value.replace(/\D/g, "");

  // Put the "+" back only at the beginning
  phoneInput.value = hasPlus ? "+" + value : value;
});

// ---------- 11. Start the app ----------
loadRecords();
renderTable();