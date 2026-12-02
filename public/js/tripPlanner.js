// Trip Planner & Itinerary Management Controller
const TripPlannerController = {
  currentGeneratedItinerary: null,
  activeDayIndex: 0,

  init() {
    this.bindEvents();
    this.setupDateDefaults();
  },

  setupDateDefaults() {
    const today = new Date();
    const future = new Date();
    future.setDate(today.getDate() + 3);

    const startInput = document.getElementById('plan-start-date');
    const endInput = document.getElementById('plan-end-date');

    if (startInput) startInput.value = today.toISOString().split('T')[0];
    if (endInput) endInput.value = future.toISOString().split('T')[0];
  },

  bindEvents() {
    // Plan Trip Form Submit
    const planForm = document.getElementById('trip-plan-form');
    if (planForm) {
      planForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleGenerateItinerary();
      });
    }

    // Save Itinerary Button
    const saveBtn = document.getElementById('btn-save-itinerary');
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        await this.handleSaveItinerary();
      });
    }
  },

  async handleGenerateItinerary() {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in or select a demo account to plan trips.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    const destination = document.getElementById('plan-destination').value;
    const startDate = document.getElementById('plan-start-date').value;
    const endDate = document.getElementById('plan-end-date').value;
    const budget = document.getElementById('plan-budget').value;
    const groupType = document.getElementById('plan-group-type').value;

    // Collect preferences
    const checkedPrefs = Array.from(document.querySelectorAll('input[name="preference"]:checked'))
      .map(cb => cb.value);

    try {
      App.setLoading(true);
      const res = await API.generateItinerary({
        destination,
        startDate,
        endDate,
        budget,
        groupType,
        preferences: checkedPrefs
      });

      this.currentGeneratedItinerary = res.itinerary;
      this.currentSavedItineraryId = res.itinerary.id || null;
      window.TripPlannerController = this;
      window.activeItinerary = res.itinerary;
      try {
        sessionStorage.setItem('tripnext_active_itinerary', JSON.stringify(res.itinerary));
      } catch (e) {}

      this.activeDayIndex = 0;
      this.renderDayWiseItinerary(res.itinerary);

      document.getElementById('itinerary-result-container').style.display = 'block';
      document.getElementById('itinerary-result-container').scrollIntoView({ behavior: 'smooth' });
      App.showToast('Day-wise itinerary generated successfully!', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  renderDayWiseItinerary(itinerary) {
    const days = itinerary.days || [];
    const tabsContainer = document.getElementById('day-tabs-container');
    const contentContainer = document.getElementById('day-activities-timeline');

    if (!tabsContainer || !contentContainer) return;

    // Update Header
    document.getElementById('res-trip-title').textContent = `${itinerary.destination} ${itinerary.duration}-Day Smart Plan`;
    document.getElementById('res-trip-dates').textContent = `${itinerary.startDate} to ${itinerary.endDate} (${itinerary.duration} Days)`;
    document.getElementById('res-trip-budget').textContent = `₹${Number(itinerary.budget).toLocaleString('en-IN')} Total (₹${Number(itinerary.dailyBudget).toLocaleString('en-IN')}/day avg)`;

    // Render Day Tabs
    tabsContainer.innerHTML = '';
    days.forEach((day, idx) => {
      const btn = document.createElement('button');
      btn.className = `day-tab-btn ${idx === this.activeDayIndex ? 'active' : ''}`;
      btn.innerHTML = `<span>Day ${day.day}</span> <small style="display:block;font-size:0.75rem;opacity:0.8;">${day.date}</small>`;
      btn.onclick = () => {
        this.activeDayIndex = idx;
        this.renderDayWiseItinerary(itinerary);
      };
      tabsContainer.appendChild(btn);
    });

    // Render Activities for Active Day
    const activeDay = days[this.activeDayIndex] || days[0];
    if (!activeDay) return;

    let html = `
      <div style="margin-bottom:1rem;display:flex;align-items:center;justify-content:space-between;">
        <h3 style="font-size:1.15rem;color:var(--gray-800);">${activeDay.title}</h3>
        <span class="badge badge-primary">${activeDay.activities.length} Activities Scheduled</span>
      </div>
      <div class="activity-timeline">
    `;

    activeDay.activities.forEach((act, actIdx) => {
      const categoryIcon = {
        Stay: '🏨',
        Food: '🍽️',
        Culture: '🏛️',
        Attraction: '🗼',
        Activity: '⛵',
        Nature: '🌲',
        Shopping: '🛍️'
      }[act.category] || '📍';

      html += `
        <div class="activity-card">
          <div class="activity-time">
            <span>${act.time}</span>
            <span class="badge badge-secondary" style="font-size:0.7rem;">${act.category}</span>
          </div>
          <div class="activity-details">
            <div class="activity-title">
              <span>${categoryIcon} ${act.title}</span>
              <span class="activity-cost">₹${Number(act.cost).toLocaleString('en-IN')}</span>
            </div>
            <p style="margin-bottom:0.5rem;font-size:0.9rem;">${act.desc || act.description || ''}</p>
            <div style="display:flex;align-items:center;gap:0.75rem;font-size:0.8rem;color:var(--gray-500);">
              <span>📍 ${act.location || itinerary.destination}</span>
              ${act.lat && act.lng ? `<a href="#map-section" onclick="MapViewer.focusCoordinates(${act.lat}, ${act.lng}, '${act.title.replace(/'/g, "\\'")}')" style="color:var(--primary);cursor:pointer;font-weight:600;">View on Map ↗</a>` : ''}
            </div>
          </div>
        </div>
      `;
    });

    html += `</div>`;
    contentContainer.innerHTML = html;
  },

  async handleSaveItinerary() {
    if (!this.currentGeneratedItinerary) return;

    try {
      App.setLoading(true);
      const itin = this.currentGeneratedItinerary;
      const res = await API.saveItinerary({
        title: `${itin.destination} Exploration Trip`,
        destination: itin.destination,
        startDate: itin.startDate,
        endDate: itin.endDate,
        budgetLimit: itin.budget,
        preferences: itin.preferences,
        groupType: itin.groupType,
        notes: `Generated smart itinerary for ${itin.destination}.`,
        daysData: itin.days
      });

      App.showToast('Itinerary saved to your dashboard! Budget limits set.', 'success');
      App.navigateTo('itineraries-view');
      this.loadSavedItineraries();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async loadSavedItineraries() {
    if (!API.isAuthenticated()) return;

    try {
      const res = await API.getItineraries();
      const list = res.itineraries || [];
      const container = document.getElementById('saved-itineraries-grid');

      if (!container) return;

      if (list.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: white; border-radius: var(--radius-lg); border: 1px dashed var(--gray-300);">
            <div style="font-size: 3rem; margin-bottom: 1rem;">✈️</div>
            <h3>No Itineraries Saved Yet</h3>
            <p style="margin: 0.5rem 0 1.25rem;">Start by generating your first smart travel plan!</p>
            <button class="btn btn-primary" onclick="App.navigateTo('planner-view')">Plan a Trip Now</button>
          </div>
        `;
        return;
      }

      let html = '';
      list.forEach(item => {
        const spent = item.total_expenses_recorded || 0;
        const budget = item.budget_limit || 1000;
        const pct = Math.min(100, Math.round((spent / budget) * 100));

        html += `
          <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.75rem;">
                <span class="badge badge-primary">${item.destination}</span>
                <span class="badge ${item.status === 'Completed' ? 'badge-secondary' : 'badge-success'}">${item.status}</span>
              </div>
              <h3 style="margin-bottom:0.35rem;font-size:1.15rem;">${item.title}</h3>
              <p style="font-size:0.85rem;margin-bottom:1rem;color:var(--gray-500);">📅 ${item.start_date} to ${item.end_date} (${item.duration_days} Days)</p>
              
              <div style="margin-bottom:1rem;">
                <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:0.25rem;">
                  <span>Spent: <strong>₹${Number(spent).toLocaleString('en-IN')}</strong></span>
                  <span>Budget: <strong>₹${Number(budget).toLocaleString('en-IN')}</strong></span>
                </div>
                <div class="progress-bar-bg" style="height:8px;margin:0;">
                  <div class="progress-bar-fill ${pct >= 100 ? 'danger' : (pct >= 80 ? 'warning' : '')}" style="width:${pct}%"></div>
                </div>
              </div>
            </div>

            <div style="display:flex;gap:0.5rem;margin-top:1rem;border-top:1px solid var(--gray-200);padding-top:1rem;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" style="flex:1;" onclick="TripPlannerController.viewItineraryDetails(${item.id})">View Day Plan</button>
              <button class="btn btn-outline btn-sm" onclick="TripPlannerController.openChecklistModal(${item.id}, '${(item.destination || '').replace(/'/g, "\\'")}')">🎒 Checklist</button>
              <button class="btn btn-outline btn-sm" onclick="ExpenseTrackerController.viewReportForItinerary(${item.id})">Expenses</button>
              <button class="btn btn-danger btn-sm" onclick="TripPlannerController.deleteItinerary(${item.id})">Delete</button>
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    } catch (err) {
      App.showToast('Failed to load itineraries: ' + err.message, 'error');
    }
  },

  async viewItineraryDetails(id) {
    try {
      App.setLoading(true);
      const res = await API.getItinerary(id);
      const itin = res.itinerary;
      this.currentSavedItineraryId = itin.id;
      this.currentGeneratedItinerary = {
        id: itin.id,
        title: itin.title,
        destination: itin.destination,
        duration: itin.duration_days,
        startDate: itin.start_date,
        endDate: itin.end_date,
        budget: itin.budget_limit,
        dailyBudget: Math.round(itin.budget_limit / itin.duration_days),
        days: itin.days_data
      };

      this.activeDayIndex = 0;
      this.renderDayWiseItinerary(this.currentGeneratedItinerary);
      App.navigateTo('planner-view');
      document.getElementById('itinerary-result-container').style.display = 'block';
      document.getElementById('itinerary-result-container').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async deleteItinerary(id) {
    if (!confirm('Are you sure you want to delete this itinerary and all associated expenses?')) return;

    try {
      App.setLoading(true);
      await API.deleteItinerary(id);
      App.showToast('Itinerary deleted.', 'info');
      this.loadSavedItineraries();
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  currentChecklistId: null,
  currentChecklistItems: [],

  async openChecklistModal(itineraryId = null, destName = '') {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in to view packing checklists.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    const id = itineraryId || this.currentSavedItineraryId || (this.currentGeneratedItinerary && this.currentGeneratedItinerary.id);
    const dest = destName || (this.currentGeneratedItinerary && this.currentGeneratedItinerary.destination) || 'Your Trip';

    if (!id) {
      App.showToast('Save or generate an itinerary first to manage its checklist.', 'warning');
      return;
    }

    this.currentChecklistId = id;
    const subEl = document.getElementById('checklist-dest-subtitle');
    if (subEl) subEl.textContent = `Smart Packing & Document Checklist for ${dest}`;

    try {
      App.setLoading(true);
      const res = await API.getChecklist(id);
      this.currentChecklistItems = res.checklist || [];
      this.renderChecklistItems();
      App.openModal('packing-checklist-modal');
    } catch (err) {
      App.showToast('Failed to load checklist: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  renderChecklistItems() {
    const container = document.getElementById('checklist-items-container');
    const progLabel = document.getElementById('checklist-progress-label');
    const progBar = document.getElementById('checklist-progress-bar');
    if (!container) return;

    const total = this.currentChecklistItems.length;
    const packed = this.currentChecklistItems.filter(i => i.packed).length;
    const pct = total > 0 ? Math.round((packed / total) * 100) : 0;

    if (progLabel) progLabel.textContent = `${packed} / ${total} Packed (${pct}%)`;
    if (progBar) progBar.style.width = `${pct}%`;

    container.innerHTML = this.currentChecklistItems.map((item, idx) => `
      <label class="checklist-row ${item.packed ? 'checked' : ''}" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border:1px solid var(--gray-200);border-radius:var(--radius-sm);cursor:pointer;background:var(--gray-50);">
        <div style="display:flex;align-items:center;gap:10px;">
          <input type="checkbox" ${item.packed ? 'checked' : ''} onchange="TripPlannerController.toggleChecklistItem(${idx})" style="width:16px;height:16px;accent-color:var(--primary);">
          <span style="font-size:0.88rem;${item.packed ? 'text-decoration:line-through;color:var(--gray-400);' : 'color:var(--gray-800);font-weight:500;'}">${item.label}</span>
        </div>
        <span class="badge badge-outline" style="font-size:0.7rem;">${item.category || 'Essential'}</span>
      </label>
    `).join('');
  },

  toggleChecklistItem(idx) {
    if (this.currentChecklistItems[idx]) {
      this.currentChecklistItems[idx].packed = !this.currentChecklistItems[idx].packed;
      this.renderChecklistItems();
    }
  },

  addCustomChecklistItem() {
    const input = document.getElementById('checklist-new-item-input');
    if (!input || !input.value.trim()) return;
    this.currentChecklistItems.push({
      id: 'custom-' + Date.now(),
      category: 'Custom',
      label: input.value.trim(),
      packed: false
    });
    input.value = '';
    this.renderChecklistItems();
  },

  async saveChecklistToDB() {
    if (!this.currentChecklistId) return;
    try {
      App.setLoading(true);
      await API.saveChecklist(this.currentChecklistId, this.currentChecklistItems);
      App.closeModal('packing-checklist-modal');
      App.showToast('Packing checklist saved to database!', 'success');
    } catch (err) {
      App.showToast('Failed to save checklist: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  }
};

// Expose controller globally on window
window.TripPlannerController = TripPlannerController;
