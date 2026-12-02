// TripNext Client-Side API Client & Session Manager
const API = {
  TOKEN_KEY: 'tripnext_auth_token',
  USER_KEY: 'tripnext_auth_user',

  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  setToken(token) {
    if (token) localStorage.setItem(this.TOKEN_KEY, token);
    else localStorage.removeItem(this.TOKEN_KEY);
  },

  getUser() {
    const raw = localStorage.getItem(this.USER_KEY);
    try {
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  setUser(user) {
    if (user) localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(this.USER_KEY);
  },

  clearSession() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  },

  isAuthenticated() {
    return !!this.getToken();
  },

  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  },

  getBaseUrl() {
    try {
      // If loaded as a raw file (file:///) or from VS Code Live Server (5500, 5501)
      const port = window.location.port;
      if (window.location.protocol === 'file:' || port === '5500' || port === '5501') {
        return window.__TRIPNEXT_BACKEND_URL || 'http://localhost:3000';
      }
    } catch (e) {}
    // If served from the TripNext node server (port 3000, 3001, 3002, etc.), use same-origin relative endpoints
    return '';
  },

  async request(endpoint, options = {}) {
    let url = endpoint;
    if (!url.startsWith('http')) {
      url = this.getBaseUrl() + endpoint;
    }
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      method: options.method || 'GET',
      headers,
      ...options
    };

    if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        // If 401 Unauthorized, automatically handle session expiry
        if (response.status === 401 && !endpoint.includes('/api/auth/login')) {
          this.clearSession();
          window.dispatchEvent(new CustomEvent('auth:expired'));
        }
        if (response.status === 405) {
          throw new Error('HTTP 405 Method Not Allowed: Please ensure the TripNext backend is running on http://localhost:3000 (run start.bat or node server.js).');
        }
        throw new Error(data.error || data.message || `Request failed with HTTP ${response.status}`);
      }

      return data;
    } catch (err) {
      console.error(`[API Error] ${config.method} ${endpoint}:`, err);
      if (err.name === 'TypeError' && (err.message.includes('fetch') || err.message.includes('NetworkError'))) {
        throw new Error('Cannot connect to TripNext backend server. Please start the server using start.bat or "node server.js" in your terminal.');
      }
      throw err;
    }
  },

  // Auth Endpoints
  login(email, password) {
    return this.request('/api/auth/login', { method: 'POST', body: { email, password } });
  },

  register(userData) {
    return this.request('/api/auth/register', { method: 'POST', body: userData });
  },

  getMe() {
    return this.request('/api/auth/me');
  },

  // Profile Endpoints
  getProfile() {
    return this.request('/api/profile');
  },

  updateProfile(data) {
    return this.request('/api/profile', { method: 'PUT', body: data });
  },

  changePassword(currentPassword, newPassword) {
    return this.request('/api/profile/password', { method: 'PUT', body: { currentPassword, newPassword } });
  },

  // Itinerary Endpoints
  generateItinerary(params) {
    return this.request('/api/itineraries/generate', { method: 'POST', body: params });
  },

  getItineraries() {
    return this.request('/api/itineraries');
  },

  getItinerary(id) {
    return this.request(`/api/itineraries/${id}`);
  },

  saveItinerary(itineraryData) {
    return this.request('/api/itineraries', { method: 'POST', body: itineraryData });
  },

  updateItinerary(id, data) {
    return this.request(`/api/itineraries/${id}`, { method: 'PUT', body: data });
  },

  deleteItinerary(id) {
    return this.request(`/api/itineraries/${id}`, { method: 'DELETE' });
  },

  // Recommendations & Map Endpoints
  getDestinations() {
    return this.request('/api/destinations');
  },

  getDestination(id) {
    return this.request(`/api/destinations/${id}`);
  },

  getRecommendations(destName) {
    const q = destName ? `?destination=${encodeURIComponent(destName)}` : '';
    return this.request(`/api/recommendations${q}`);
  },

  getMapRoutes(destName) {
    return this.request(`/api/recommendations/routes/${encodeURIComponent(destName)}`);
  },

  // Bookings Endpoints
  getServices(destination, type) {
    let q = '';
    const params = [];
    if (destination) params.push(`destination=${encodeURIComponent(destination)}`);
    if (type) params.push(`type=${encodeURIComponent(type)}`);
    if (params.length) q = `?${params.join('&')}`;
    return this.request(`/api/services${q}`);
  },

  bookService(bookingData) {
    if (!bookingData.currency) bookingData.currency = 'INR';
    return this.request('/api/bookings', { method: 'POST', body: bookingData });
  },

  getBookings() {
    return this.request('/api/bookings');
  },

  getBookingVoucher(ref) {
    return this.request(`/api/bookings/${ref}`);
  },

  getCancellationPreview(ref, simulateDays = null) {
    const q = simulateDays !== null && simulateDays !== undefined ? `?simulateDays=${encodeURIComponent(simulateDays)}` : '';
    return this.request(`/api/bookings/${encodeURIComponent(ref)}/cancellation-preview${q}`);
  },

  cancelBooking(ref, reason = 'Change in travel plans', simulateDays = null) {
    const payload = { reason };
    if (simulateDays !== null && simulateDays !== undefined) payload.simulateDays = simulateDays;
    return this.request(`/api/bookings/${encodeURIComponent(ref)}/cancel`, { method: 'POST', body: payload });
  },

  getChecklist(itineraryId) {
    return this.request(`/api/itineraries/${itineraryId}/checklist`);
  },

  saveChecklist(itineraryId, checklist) {
    return this.request(`/api/itineraries/${itineraryId}/checklist`, { method: 'PUT', body: { checklist } });
  },

  // Expenses & Budget Limits Endpoints
  getExpenseReport(itineraryId) {
    return this.request(`/api/expenses/report/${itineraryId}`);
  },

  addExpense(data) {
    return this.request('/api/expenses', { method: 'POST', body: data });
  },

  deleteExpense(id) {
    return this.request(`/api/expenses/${id}`, { method: 'DELETE' });
  },

  updateBudgetLimit(itineraryId, limits) {
    return this.request(`/api/expenses/budget/${itineraryId}`, { method: 'PUT', body: limits });
  },

  // Admin Endpoints
  getAdminUsers(search = '') {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request(`/api/admin/users${q}`);
  },

  updateAdminUser(id, data) {
    return this.request(`/api/admin/users/${id}`, { method: 'PUT', body: data });
  },

  deleteAdminUser(id) {
    return this.request(`/api/admin/users/${id}`, { method: 'DELETE' });
  },

  addAdminDestination(data) {
    return this.request('/api/admin/destinations', { method: 'POST', body: data });
  },

  deleteAdminDestination(id) {
    return this.request(`/api/admin/destinations/${id}`, { method: 'DELETE' });
  },

  getAdminStats() {
    return this.request('/api/admin/stats');
  },

  // Email Inbox & Delivery Endpoints
  getEmails() {
    return this.request('/api/emails');
  },

  getEmail(id) {
    return this.request(`/api/emails/${id}`);
  },

  sendEmail(emailData) {
    return this.request('/api/emails/send', { method: 'POST', body: emailData });
  },

  markEmailRead(id) {
    return this.request(`/api/emails/${id}/read`, { method: 'PUT' });
  },

  deleteEmail(id) {
    return this.request(`/api/emails/${id}`, { method: 'DELETE' });
  },

  shareItineraryEmail(data) {
    return this.request('/api/emails/share-itinerary', { method: 'POST', body: data });
  },

  // Flight Listings & Search Endpoints
  getFlights(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.request(`/api/flights${q ? '?' + q : ''}`);
  },

  getFlightById(id) {
    return this.request(`/api/flights/${id}`);
  },

  getAirports() {
    return this.request('/api/flights/airports');
  },

  // Interactive Payment Gateway Endpoints
  processPayment(paymentData) {
    return this.request('/api/payments/process', { method: 'POST', body: paymentData });
  },

  getPaymentReceipt(transactionId) {
    return this.request(`/api/payments/receipt/${transactionId}`);
  },

  getPaymentHistory() {
    return this.request('/api/payments/history');
  },

  // Automated Test Endpoint
  runSystemTests() {
    return this.request('/api/test/run', { method: 'POST' });
  }
};
