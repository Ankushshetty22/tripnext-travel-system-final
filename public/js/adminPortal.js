// Admin Operations Controller
// Use Cases: "Manage Users", "Manage Destinations and Recommendations", "Track Expenses and Reports"
const AdminPortalController = {
  activeTab: 'users',

  init() {
    this.bindEvents();
  },

  bindEvents() {
    // Admin Subtabs
    const tabs = document.querySelectorAll('.admin-tab-btn');
    tabs.forEach(btn => {
      btn.addEventListener('click', (e) => {
        tabs.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.activeTab = e.currentTarget.dataset.tab;
        this.switchTab(this.activeTab);
      });
    });

    // User Search Input
    const userSearch = document.getElementById('admin-user-search');
    if (userSearch) {
      userSearch.addEventListener('input', () => {
        this.loadUsers(userSearch.value);
      });
    }

    // Add Destination Form
    const addDestForm = document.getElementById('admin-add-dest-form');
    if (addDestForm) {
      addDestForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleAddDestination();
      });
    }
  },

  async loadAdminView() {
    if (!API.isAdmin()) {
      App.showToast('Access Denied. Administrative privileges required.', 'error');
      App.navigateTo('dashboard-view');
      return;
    }
    this.switchTab(this.activeTab);
  },

  switchTab(tab) {
    document.getElementById('admin-users-panel').style.display = tab === 'users' ? 'block' : 'none';
    document.getElementById('admin-destinations-panel').style.display = tab === 'destinations' ? 'block' : 'none';
    document.getElementById('admin-reports-panel').style.display = tab === 'reports' ? 'block' : 'none';

    if (tab === 'users') this.loadUsers();
    else if (tab === 'destinations') this.loadDestinations();
    else if (tab === 'reports') this.loadReportsAndStats();
  },

  // 1. Manage Users
  async loadUsers(search = '') {
    try {
      App.setLoading(true);
      const res = await API.getAdminUsers(search);
      const users = res.users || [];
      const tbody = document.getElementById('admin-users-tbody');
      if (!tbody) return;

      if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;">No users matching search.</td></tr>';
        return;
      }

      let html = '';
      users.forEach(u => {
        const isCurrent = u.id === API.getUser().id;
        html += `
          <tr>
            <td><strong>#${u.id}</strong></td>
            <td>
              <div style="font-weight:600;color:var(--gray-900);">${u.name} ${isCurrent ? '<small style="color:var(--primary);">(You)</small>' : ''}</div>
              <small style="color:var(--gray-500);">${u.email}</small>
            </td>
            <td>
              <span class="badge ${u.role === 'admin' ? 'badge-warning' : 'badge-primary'}">${u.role}</span>
            </td>
            <td>
              <span class="badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}">${u.status}</span>
            </td>
            <td>
              <small>Trips: ${u.trips_count} | Bookings: ${u.bookings_count}</small>
            </td>
            <td>
              <strong style="color:var(--success);">₹${(u.total_expenses_recorded || 0).toLocaleString('en-IN')}</strong>
            </td>
            <td>
              <div style="display:flex;gap:0.4rem;">
                <button class="btn btn-outline btn-sm" onclick="AdminPortalController.toggleUserRole(${u.id}, '${u.role}')" ${isCurrent ? 'disabled' : ''}>
                  ${u.role === 'admin' ? 'Demote' : 'Make Admin'}
                </button>
                <button class="btn btn-outline btn-sm" onclick="AdminPortalController.toggleUserStatus(${u.id}, '${u.status}')" ${isCurrent ? 'disabled' : ''}>
                  ${u.status === 'active' ? 'Suspend' : 'Activate'}
                </button>
                <button class="btn btn-danger btn-sm" onclick="AdminPortalController.deleteUser(${u.id})" ${isCurrent ? 'disabled' : ''}>Delete</button>
              </div>
            </td>
          </tr>
        `;
      });

      tbody.innerHTML = html;
    } catch (err) {
      App.showToast('Failed to load users: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async toggleUserRole(userId, currentRole) {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    try {
      App.setLoading(true);
      await API.updateAdminUser(userId, { role: newRole });
      App.showToast(`User role updated to ${newRole}.`, 'success');
      this.loadUsers();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async toggleUserStatus(userId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'suspended' : 'active';
    try {
      App.setLoading(true);
      await API.updateAdminUser(userId, { status: newStatus });
      App.showToast(`User status updated to ${newStatus}.`, 'success');
      this.loadUsers();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async deleteUser(userId) {
    if (!confirm('Are you sure you want to permanently delete this user account?')) return;
    try {
      App.setLoading(true);
      await API.deleteAdminUser(userId);
      App.showToast('User account deleted.', 'info');
      this.loadUsers();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  // 2. Manage Destinations & Recommendations
  async loadDestinations() {
    try {
      App.setLoading(true);
      const res = await API.getDestinations();
      const destinations = res.destinations || [];
      const tbody = document.getElementById('admin-destinations-tbody');
      if (!tbody) return;

      let html = '';
      destinations.forEach(d => {
        html += `
          <tr>
            <td><strong>#${d.id}</strong></td>
            <td>
              <strong>${d.name}</strong>
              <small style="display:block;color:var(--gray-500);">${d.country}</small>
            </td>
            <td>
              <small>Lat: ${d.lat}, Lng: ${d.lng}</small>
            </td>
            <td>₹${Number(d.avg_daily_budget).toLocaleString('en-IN')}/day</td>
            <td>${d.best_season || 'Anytime'}</td>
            <td>
              <button class="btn btn-danger btn-sm" onclick="AdminPortalController.deleteDestination(${d.id})">Delete</button>
            </td>
          </tr>
        `;
      });

      tbody.innerHTML = html;
    } catch (err) {
      App.showToast('Failed to load destinations: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async handleAddDestination() {
    const name = document.getElementById('adm-dest-name').value;
    const country = document.getElementById('adm-dest-country').value;
    const lat = document.getElementById('adm-dest-lat').value;
    const lng = document.getElementById('adm-dest-lng').value;
    const budget = document.getElementById('adm-dest-budget').value;
    const season = document.getElementById('adm-dest-season').value;
    const desc = document.getElementById('adm-dest-desc').value;

    try {
      App.setLoading(true);
      await API.addAdminDestination({
        name,
        country,
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        avgDailyBudget: parseFloat(budget),
        bestSeason: season,
        description: desc
      });

      App.closeModal('admin-add-dest-modal');
      App.showToast('New destination added successfully!', 'success');
      this.loadDestinations();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async deleteDestination(id) {
    if (!confirm('Are you sure you want to delete this destination?')) return;
    try {
      App.setLoading(true);
      await API.deleteAdminDestination(id);
      App.showToast('Destination deleted.', 'info');
      this.loadDestinations();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  // 3. Track Expenses & Reports (Platform-wide Analytics)
  async loadReportsAndStats() {
    try {
      App.setLoading(true);
      const res = await API.getAdminStats();
      const m = res.metrics;

      document.getElementById('adm-stat-users').textContent = m.totalUsers;
      document.getElementById('adm-stat-trips').textContent = m.totalTrips;
      document.getElementById('adm-stat-bookings').textContent = m.totalBookings;
      document.getElementById('adm-stat-revenue').textContent = `₹${Number(m.totalBookingValue).toLocaleString('en-IN')}`;
      document.getElementById('adm-stat-expenses').textContent = `₹${Number(m.totalExpensesTracked).toLocaleString('en-IN')}`;

      // Popular destinations
      const popContainer = document.getElementById('admin-popular-dest-list');
      if (popContainer) {
        popContainer.innerHTML = '';
        (res.popularDestinations || []).forEach((p, idx) => {
          popContainer.innerHTML += `
            <div style="display:flex;justify-content:space-between;padding:0.6rem 0;border-bottom:1px solid var(--gray-200);">
              <span><strong>#${idx + 1} ${p.destination}</strong></span>
              <span class="badge badge-primary">${p.trip_count} Trips Planned</span>
            </div>
          `;
        });
      }

      // Audit logs
      const logContainer = document.getElementById('admin-audit-logs-tbody');
      if (logContainer) {
        logContainer.innerHTML = '';
        (res.recentLogs || []).forEach(l => {
          logContainer.innerHTML += `
            <tr>
              <td><small>${l.created_at}</small></td>
              <td><span class="badge badge-secondary">${l.action}</span></td>
              <td><small>${l.details || ''}</small></td>
              <td><small>${l.user_email || 'System'}</small></td>
            </tr>
          `;
        });
      }
    } catch (err) {
      App.showToast('Failed to load platform stats: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  }
};
