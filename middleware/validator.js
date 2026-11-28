// Input Validation & Sanitization Helpers
function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

function isValidDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime());
}

function isValidIndianPhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  const cleaned = phone.replace(/[\s\-\(\)]/g, '');
  const indianRegex = /^(?:\+91|91|0)?[6-9]\d{9}$/;
  return indianRegex.test(cleaned);
}

function formatINR(amount) {
  const num = parseFloat(amount) || 0;
  return '₹' + num.toLocaleString('en-IN');
}

function sanitizeString(str) {
  if (typeof str !== 'string') return '';
  return str.trim()
    .replace(/[<>]/g, ''); // Basic XSS mitigation
}

function validateTripPlanning(body) {
  const errors = [];
  if (!body.destination || typeof body.destination !== 'string' || !body.destination.trim()) {
    errors.push('Destination is required.');
  }

  if (!isValidDate(body.startDate)) {
    errors.push('Valid start date is required (YYYY-MM-DD).');
  }

  if (!isValidDate(body.endDate)) {
    errors.push('Valid end date is required (YYYY-MM-DD).');
  }

  if (body.startDate && body.endDate) {
    const start = new Date(body.startDate);
    const end = new Date(body.endDate);
    if (end < start) {
      errors.push('End date cannot be prior to the start date.');
    }
    const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 30) {
      errors.push('Maximum trip duration for itinerary generation is 30 days.');
    }
  }

  const budget = parseFloat(body.budget);
  if (isNaN(budget) || budget <= 0) {
    errors.push('Budget limit must be a positive number.');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function validateExpense(body) {
  const errors = [];
  if (!body.title || !body.title.trim()) {
    errors.push('Expense title/description is required.');
  }
  const amount = parseFloat(body.amount);
  if (isNaN(amount) || amount <= 0) {
    errors.push('Expense amount must be a positive number.');
  }
  if (!body.category || !['Stay', 'Transport', 'Food', 'Activities', 'Shopping', 'Miscellaneous'].includes(body.category)) {
    errors.push('Valid category required: Stay, Transport, Food, Activities, Shopping, Miscellaneous.');
  }
  if (!body.expenseDate || !isValidDate(body.expenseDate)) {
    errors.push('Valid expense date is required.');
  }
  return {
    valid: errors.length === 0,
    errors
  };
}

module.exports = {
  isValidEmail,
  isValidDate,
  isValidIndianPhone,
  formatINR,
  sanitizeString,
  validateTripPlanning,
  validateExpense
};
