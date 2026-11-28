// Authentication & Profile UI Controller
const AuthController = {
  init() {
    this.bindEvents();
    this.checkInitialSession();
  },

  bindEvents() {
    // Login Form Submit
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        await this.handleLogin(email, password);
      });
    }

    // Register Form Submit
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('reg-name').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const phone = document.getElementById('reg-phone').value;
        const travelStyle = document.getElementById('reg-style').value;
        await this.handleRegister({ name, email, password, phone, travelStyle });
      });
    }

    // Profile Form Submit
    const profileForm = document.getElementById('profile-edit-form');
    if (profileForm) {
      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('prof-name').value;
        const phone = document.getElementById('prof-phone').value;
        const travel_style = document.getElementById('prof-style').value;
        const preferred_currency = document.getElementById('prof-currency').value;
        const bio = document.getElementById('prof-bio').value;
        await this.handleUpdateProfile({ name, phone, travel_style, preferred_currency, bio });
      });
    }

    // Change Password Form Submit
    const passForm = document.getElementById('change-password-form');
    if (passForm) {
      passForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('pass-current').value;
        const newPassword = document.getElementById('pass-new').value;
        await this.handleChangePassword(currentPassword, newPassword);
      });
    }

    // Listen for session expiry
    window.addEventListener('auth:expired', () => {
      this.updateUIForLoggedOut();
      App.showToast('Your session has expired. Please log in again.', 'warning');
      App.openModal('auth-modal');
    });
  },

  async checkInitialSession() {
    if (API.isAuthenticated()) {
      try {
        const res = await API.getMe();
        if (res.user) {
          API.setUser(res.user);
          this.updateUIForLoggedIn(res.user);
          return;
        }
      } catch (e) {
        API.clearSession();
      }
    }
    this.updateUIForLoggedOut();
  },

  async handleLogin(email, password) {
    try {
      App.setLoading(true);
      const res = await API.login(email, password);
      API.setToken(res.token);
      API.setUser(res.user);
      this.updateUIForLoggedIn(res.user);
      App.closeModal('auth-modal');
      App.showToast(`Welcome back, ${res.user.name}!`, 'success');
      App.navigateTo('dashboard-view');
      App.loadDashboardData();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async handleRegister(data) {
    try {
      App.setLoading(true);
      const res = await API.register(data);
      API.setToken(res.token);
      API.setUser(res.user);
      this.updateUIForLoggedIn(res.user);
      App.closeModal('auth-modal');
      App.showToast('Account created successfully! Welcome to TripNext.', 'success');
      App.navigateTo('dashboard-view');
      App.loadDashboardData();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async handleUpdateProfile(data) {
    try {
      App.setLoading(true);
      const res = await API.updateProfile(data);
      API.setUser(res.user);
      this.updateUIForLoggedIn(res.user);
      App.showToast('Profile updated successfully!', 'success');
      this.loadProfileView();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async handleChangePassword(currentPassword, newPassword) {
    try {
      App.setLoading(true);
      await API.changePassword(currentPassword, newPassword);
      App.showToast('Password changed successfully!', 'success');
      document.getElementById('change-password-form').reset();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  handleLogout() {
    API.clearSession();
    this.updateUIForLoggedOut();
    App.showToast('Logged out successfully.', 'info');
    App.navigateTo('dashboard-view');
  },

  // 1-Click Quick Demo Login for User / Admin
  async quickLogin(role = 'user') {
    if (role === 'admin') {
      await this.handleLogin('admin@tripnext.com', 'Admin@123');
    } else {
      await this.handleLogin('user@tripnext.com', 'User@123');
    }
  },

  updateUIForLoggedIn(user) {
    const loginBtn = document.getElementById('nav-login-btn');
    const userMenu = document.getElementById('nav-user-menu');
    const userNameDisplay = document.getElementById('nav-user-name');
    const userAvatarDisplay = document.getElementById('nav-user-avatar');
    const adminNavPill = document.getElementById('nav-admin-link');

    if (loginBtn) loginBtn.style.display = 'none';
    if (userMenu) userMenu.style.display = 'flex';
    if (userNameDisplay) userNameDisplay.textContent = user.name;
    if (userAvatarDisplay) {
      userAvatarDisplay.textContent = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    }

    if (adminNavPill) {
      adminNavPill.style.display = user.role === 'admin' ? 'inline-flex' : 'none';
    }
  },

  updateUIForLoggedOut() {
    const loginBtn = document.getElementById('nav-login-btn');
    const userMenu = document.getElementById('nav-user-menu');
    const adminNavPill = document.getElementById('nav-admin-link');

    if (loginBtn) loginBtn.style.display = 'inline-flex';
    if (userMenu) userMenu.style.display = 'none';
    if (adminNavPill) adminNavPill.style.display = 'none';
  },

  async loadProfileView() {
    try {
      const res = await API.getProfile();
      const p = res.profile;
      const s = res.stats;

      document.getElementById('prof-name').value = p.name || '';
      document.getElementById('prof-email').value = p.email || '';
      document.getElementById('prof-phone').value = p.phone || '';
      document.getElementById('prof-style').value = p.travel_style || 'Explorer';
      document.getElementById('prof-currency').value = p.preferred_currency || 'INR';
      document.getElementById('prof-bio').value = p.bio || '';

      document.getElementById('prof-stat-trips').textContent = s.totalTrips || 0;
      document.getElementById('prof-stat-bookings').textContent = s.totalBookings || 0;
      document.getElementById('prof-stat-expenses').textContent = `₹${(s.totalExpenses || 0).toLocaleString('en-IN')}`;
    } catch (err) {
      App.showToast('Failed to load profile details: ' + err.message, 'error');
    }
  }
};
