// Main TripNext Single Page Application Controller
const App = {
  currentView: 'dashboard-view',
  THEME_KEY: 'tripnext_theme',

  init() {
    this.initTheme();
    this.bindGlobalNavigation();
    AuthController.init();
    TripPlannerController.init();
    MapViewer.init();
    PaymentGateway.init();
    BookingHubController.init();
    ExpenseTrackerController.init();
    AdminPortalController.init();
    TestRunnerController.init();

    this.loadInitialView();

    // Auto-dismiss the splash screen animation after takeoff completes
    setTimeout(() => {
      this.dismissSplashScreen();
    }, 1800);
  },

  dismissSplashScreen() {
    const splash = document.getElementById('app-splash-screen');
    if (splash && !splash.classList.contains('hidden')) {
      splash.classList.add('hidden');
      setTimeout(() => {
        splash.style.display = 'none';
      }, 600);
    }
  },

  togglePasswordVisibility(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      btnEl.textContent = '🙈';
      btnEl.title = 'Hide password';
    } else {
      input.type = 'password';
      btnEl.textContent = '👁️';
      btnEl.title = 'Show password';
    }
  },

  quickPlanTo(destinationName) {
    this.navigateTo('planner-view');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const destSelect = document.getElementById('plan-destination');
    if (destSelect) {
      for (let i = 0; i < destSelect.options.length; i++) {
        if (destSelect.options[i].value.toLowerCase().includes(destinationName.toLowerCase()) || 
            destSelect.options[i].text.toLowerCase().includes(destinationName.toLowerCase())) {
          destSelect.selectedIndex = i;
          break;
        }
      }
    }
    this.showToast(`Selected destination: ${destinationName}`, 'info');
  },

  handleQuickSearchPlan() {
    const dest = document.getElementById('home-quick-dest').value;
    const start = document.getElementById('home-quick-start').value;
    const end = document.getElementById('home-quick-end').value;
    const budget = document.getElementById('home-quick-budget').value;

    this.navigateTo('planner-view');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const planDest = document.getElementById('plan-destination');
    const planStart = document.getElementById('plan-start-date');
    const planEnd = document.getElementById('plan-end-date');
    const planBudget = document.getElementById('plan-budget');

    if (planDest && dest) {
      for (let i = 0; i < planDest.options.length; i++) {
        if (planDest.options[i].value.toLowerCase().includes(dest.toLowerCase())) {
          planDest.selectedIndex = i;
          break;
        }
      }
    }
    if (planStart && start) planStart.value = start;
    if (planEnd && end) planEnd.value = end;
    if (planBudget && budget) planBudget.value = budget;

    this.showToast(`Loaded parameters for ${dest}! Click "Generate Day-Wise Itinerary" to compute plan.`, 'info');
  },

  initTheme() {
    const savedTheme = localStorage.getItem(this.THEME_KEY) || 'light';
    this.applyTheme(savedTheme, false);
  },

  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    this.applyTheme(newTheme, true);
  },

  applyTheme(theme, showToastNotification = false) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(this.THEME_KEY, theme);

    const iconEl = document.getElementById('theme-toggle-icon');
    const textEl = document.getElementById('theme-toggle-text');

    if (theme === 'dark') {
      if (iconEl) iconEl.textContent = '☀️';
      if (textEl) textEl.textContent = 'Light';
      if (showToastNotification) this.showToast('Dark Mode activated 🌙', 'info');
    } else {
      if (iconEl) iconEl.textContent = '🌙';
      if (textEl) textEl.textContent = 'Dark';
      if (showToastNotification) this.showToast('Light Mode activated ☀️', 'info');
    }
  },

  bindGlobalNavigation() {
    const navButtons = document.querySelectorAll('[data-view-target]');
    navButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const targetView = e.currentTarget.dataset.viewTarget;
        this.navigateTo(targetView);
      });
    });

    // Modal Close Buttons
    const closeButtons = document.querySelectorAll('.modal-close, [data-modal-close]');
    closeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const activeModals = document.querySelectorAll('.modal-overlay.active');
        activeModals.forEach(m => m.classList.remove('active'));
      });
    });

    // Close modal on clicking backdrop
    window.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay')) {
        e.target.classList.remove('active');
      }
    });
  },

  navigateTo(viewId) {
    const sections = document.querySelectorAll('.view-section');
    sections.forEach(s => s.classList.remove('active'));

    const targetSection = document.getElementById(viewId);
    if (targetSection) {
      targetSection.classList.add('active');
      this.currentView = viewId;
    }

    // Update Navbar link state
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
      if (link.dataset.viewTarget === viewId) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Trigger View-Specific Data Loading
    if (viewId === 'dashboard-view') {
      this.loadDashboardData();
    } else if (viewId === 'itineraries-view') {
      TripPlannerController.loadSavedItineraries();
    } else if (viewId === 'map-view') {
      MapViewer.loadDestinationMapAndRecs(MapViewer.currentDestination);
    } else if (viewId === 'bookings-view') {
      BookingHubController.loadServices();
      BookingHubController.loadMyBookings();
    } else if (viewId === 'expenses-view') {
      ExpenseTrackerController.initExpenseView();
    } else if (viewId === 'profile-view') {
      AuthController.loadProfileView();
    } else if (viewId === 'admin-view') {
      AdminPortalController.loadAdminView();
    } else if (viewId === 'test-view') {
      TestRunnerController.executeLiveTests();
    }
  },

  loadInitialView() {
    this.navigateTo('dashboard-view');
  },

  async loadDashboardData() {
    if (!API.isAuthenticated()) {
      document.getElementById('dash-trips-count').textContent = '1';
      document.getElementById('dash-bookings-count').textContent = '2';
      document.getElementById('dash-expense-total').textContent = '₹21,850';
      document.getElementById('dash-dest-count').textContent = '12';
      return;
    }

    try {
      const [itinsRes, bookingsRes, profileRes, destsRes] = await Promise.all([
        API.getItineraries().catch(() => ({ itineraries: [] })),
        API.getBookings().catch(() => ({ bookings: [] })),
        API.getProfile().catch(() => ({ stats: {} })),
        API.getDestinations().catch(() => ({ destinations: [] }))
      ]);

      const itins = itinsRes.itineraries || [];
      const bookings = bookingsRes.bookings || [];
      const stats = profileRes.stats || {};
      const dests = destsRes.destinations || [];

      document.getElementById('dash-trips-count').textContent = itins.length;
      document.getElementById('dash-bookings-count').textContent = bookings.length;
      document.getElementById('dash-expense-total').textContent = `₹${(stats.totalExpenses || 0).toLocaleString('en-IN')}`;
      document.getElementById('dash-dest-count').textContent = dests.length;

      // Populate Quick Itinerary Card
      const activeItin = itins[0];
      const activeContainer = document.getElementById('dash-active-itinerary');
      if (activeContainer) {
        if (activeItin) {
          activeContainer.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
              <span class="badge badge-success">Active Itinerary</span>
              <span style="font-size:0.85rem;color:var(--gray-500);">${activeItin.duration_days} Days</span>
            </div>
            <h3 style="font-size:1.3rem;margin-bottom:0.35rem;">${activeItin.title}</h3>
            <p style="margin-bottom:1rem;">📍 Destination: <strong>${activeItin.destination}</strong> | Budget: <strong>₹${Number(activeItin.budget_limit).toLocaleString('en-IN')}</strong></p>
            <div style="display:flex;gap:0.75rem;">
              <button class="btn btn-primary btn-sm" onclick="TripPlannerController.viewItineraryDetails(${activeItin.id})">Open Day Plan</button>
              <button class="btn btn-outline btn-sm" onclick="ExpenseTrackerController.viewReportForItinerary(${activeItin.id})">View Expenses</button>
            </div>
          `;
        } else {
          activeContainer.innerHTML = `
            <div style="text-align:center;padding:1.5rem 0;">
              <h4>No Upcoming Trips</h4>
              <p style="margin-bottom:1rem;">Ready for your next journey? Generate an AI itinerary in seconds.</p>
              <button class="btn btn-primary" onclick="App.navigateTo('planner-view')">Plan Trip Now</button>
            </div>
          `;
        }
      }
    } catch (err) {
      console.error('Error loading dashboard stats:', err);
    }
  },

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  },

  setLoading(isLoading) {
    const spinner = document.getElementById('global-spinner');
    if (spinner) spinner.style.display = isLoading ? 'flex' : 'none';
  },

  showSpinner(isLoading) {
    this.setLoading(isLoading);
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
      success: '✔',
      error: '✖',
      warning: '⚠️',
      info: 'ℹ️'
    };

    toast.innerHTML = `
      <div style="display:flex;align-items:center;gap:0.6rem;">
        <span style="font-size:1.1rem;">${icons[type] || 'ℹ️'}</span>
        <span>${message}</span>
      </div>
      <button style="background:none;border:none;cursor:pointer;font-size:1.1rem;color:var(--gray-400);" onclick="this.parentElement.remove()">×</button>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 4500);
  }
};

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
