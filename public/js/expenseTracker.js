// Expense Tracking & Budget Limit Controller
// Use Cases: "Track Expenses", "View Expense Report", "Set Budget limit"
const ExpenseTrackerController = {
  currentItineraryId: null,
  categoryChartInstance: null,

  init() {
    this.bindEvents();
  },

  bindEvents() {
    // Itinerary Selector for expenses
    const itinSelect = document.getElementById('expense-itinerary-select');
    if (itinSelect) {
      itinSelect.addEventListener('change', (e) => {
        this.currentItineraryId = parseInt(e.target.value);
        if (this.currentItineraryId) {
          this.loadExpenseReport(this.currentItineraryId);
        }
      });
    }

    // Add Expense Form Submit
    const addExpenseForm = document.getElementById('add-expense-form');
    if (addExpenseForm) {
      addExpenseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleLogExpense();
      });
    }

    // Budget Limit Form Submit
    const budgetForm = document.getElementById('budget-limit-form');
    if (budgetForm) {
      budgetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleUpdateBudgetLimits();
      });
    }

    // Filter transaction search
    const searchInput = document.getElementById('expense-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        this.filterTransactions();
      });
    }
  },

  async initExpenseView() {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in to manage trip expenses.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    const select = document.getElementById('expense-itinerary-select');
    if (!select) return;

    try {
      App.setLoading(true);
      const res = await API.getItineraries();
      const list = res.itineraries || [];

      select.innerHTML = '';
      if (list.length === 0) {
        select.innerHTML = '<option value="">No Itineraries Found</option>';
        document.getElementById('expense-dashboard-content').style.display = 'none';
        document.getElementById('no-expense-state').style.display = 'block';
        return;
      }

      document.getElementById('no-expense-state').style.display = 'none';
      document.getElementById('expense-dashboard-content').style.display = 'block';

      list.forEach(itin => {
        select.innerHTML += `<option value="${itin.id}">${itin.title} (${itin.destination})</option>`;
      });

      if (!this.currentItineraryId || !list.some(i => i.id === this.currentItineraryId)) {
        this.currentItineraryId = list[0].id;
      }
      select.value = this.currentItineraryId;
      await this.loadExpenseReport(this.currentItineraryId);
    } catch (err) {
      App.showToast('Failed to initialize expenses: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async viewReportForItinerary(id) {
    this.currentItineraryId = id;
    App.navigateTo('expenses-view');
    await this.initExpenseView();
  },

  async loadExpenseReport(itineraryId) {
    try {
      App.setLoading(true);
      const res = await API.getExpenseReport(itineraryId);
      this.currentReportData = res;
      this.renderReport(res);
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  renderReport(data) {
    // 1. Budget Limit & Health Alert
    const totalSpent = data.totalSpent || 0;
    const totalLimit = data.totalLimit || 1;
    const pct = data.percentageUsed || 0;
    const health = data.budgetHealth || 'Healthy';

    document.getElementById('exp-total-budget').textContent = `₹${Number(totalLimit).toLocaleString('en-IN')}`;
    document.getElementById('exp-total-spent').textContent = `₹${Number(totalSpent).toLocaleString('en-IN')}`;
    document.getElementById('exp-remaining').textContent = `₹${Number(data.remainingBudget).toLocaleString('en-IN')}`;
    document.getElementById('exp-percent-used').textContent = `${pct}%`;

    const fill = document.getElementById('budget-progress-fill');
    const badge = document.getElementById('budget-health-badge');
    const alertBox = document.getElementById('budget-alert-box');

    fill.style.width = `${Math.min(100, pct)}%`;
    fill.className = 'progress-bar-fill';

    if (health === 'Exceeded') {
      fill.classList.add('danger');
      badge.className = 'badge badge-danger';
      badge.textContent = 'Budget Exceeded!';
      alertBox.style.display = 'flex';
      alertBox.className = 'alert alert-danger';
      alertBox.innerHTML = `⚠️ <strong>Attention:</strong> You have exceeded your trip budget limit by ₹${(totalSpent - totalLimit).toLocaleString('en-IN')}. Consider trimming non-essential shopping or dining!`;
    } else if (health === 'Warning') {
      fill.classList.add('warning');
      badge.className = 'badge badge-warning';
      badge.textContent = `Caution (${pct}%)`;
      alertBox.style.display = 'flex';
      alertBox.className = 'alert alert-warning';
      alertBox.innerHTML = `⚠️ <strong>Approaching Limit:</strong> You have used ${pct}% of your budget (threshold: ${data.alertThreshold}%). Plan remaining days carefully!`;
    } else {
      badge.className = 'badge badge-success';
      badge.textContent = 'Healthy Budget';
      alertBox.style.display = 'none';
    }

    // 2. Render Charts (Donut / Bar)
    this.renderCategoryBreakdown(data.categoryTotals);

    // 3. Render Transactions Table
    this.renderTransactions(data.transactions || []);
  },

  renderCategoryBreakdown(catTotals) {
    const categories = Object.keys(catTotals || {});
    const amounts = categories.map(k => catTotals[k] || 0);

    // Update Category Pill Badges
    const breakdownContainer = document.getElementById('category-breakdown-badges');
    if (breakdownContainer) {
      breakdownContainer.innerHTML = '';
      categories.forEach(c => {
        const amt = catTotals[c] || 0;
        breakdownContainer.innerHTML += `
          <div style="background:var(--gray-50);border:1px solid var(--gray-200);border-radius:var(--radius-md);padding:0.75rem 1rem;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-weight:600;font-size:0.9rem;">${c}</span>
            <strong style="color:var(--primary);">₹${Number(amt).toLocaleString('en-IN')}</strong>
          </div>
        `;
      });
    }

    // Chart.js renderer or pure SVG Donut Fallback
    const chartCanvas = document.getElementById('expense-category-chart');
    if (!chartCanvas) return;

    if (typeof Chart !== 'undefined') {
      try {
        if (this.categoryChartInstance) {
          this.categoryChartInstance.destroy();
        }

        this.categoryChartInstance = new Chart(chartCanvas, {
          type: 'doughnut',
          data: {
            labels: categories,
            datasets: [{
              data: amounts,
              backgroundColor: ['#2563eb', '#0d9488', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6'],
              borderWidth: 2,
              borderColor: '#ffffff'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom' }
            }
          }
        });
        return;
      } catch (e) {
        console.warn('ChartJS error, falling back to SVG:', e);
      }
    }

    // SVG Fallback
    chartCanvas.style.display = 'none';
    const fallbackBox = document.getElementById('chart-fallback-box');
    if (fallbackBox) {
      fallbackBox.style.display = 'block';
    }
  },

  renderTransactions(transactions) {
    this.allTransactions = transactions;
    const tbody = document.getElementById('expense-transactions-tbody');
    if (!tbody) return;

    if (transactions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;">No expense transactions recorded yet.</td></tr>';
      return;
    }

    let html = '';
    transactions.forEach(t => {
      html += `
        <tr>
          <td><strong>${t.expense_date}</strong></td>
          <td>${t.title}</td>
          <td><span class="badge badge-primary">${t.category}</span></td>
          <td><strong style="color:var(--gray-900);">₹${Number(t.amount).toLocaleString('en-IN')}</strong></td>
          <td><small>${t.payment_method || 'Credit Card'}</small></td>
          <td>
            <button class="btn btn-outline btn-sm" style="color:var(--danger);border-color:#fecaca;" onclick="ExpenseTrackerController.deleteExpense(${t.id})">Delete</button>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  },

  filterTransactions() {
    const q = (document.getElementById('expense-search-input').value || '').toLowerCase();
    if (!this.allTransactions) return;

    const filtered = this.allTransactions.filter(t => 
      t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
    );
    this.renderTransactions(filtered);
  },

  openAddExpenseModal() {
    if (!this.currentItineraryId) {
      App.showToast('Select an itinerary first.', 'warning');
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('add-exp-date').value = today;
    document.getElementById('add-expense-form').reset();
    document.getElementById('add-exp-date').value = today;
    App.openModal('add-expense-modal');
  },

  async handleLogExpense() {
    const title = document.getElementById('add-exp-title').value;
    const category = document.getElementById('add-exp-category').value;
    const amount = document.getElementById('add-exp-amount').value;
    const expenseDate = document.getElementById('add-exp-date').value;
    const paymentMethod = document.getElementById('add-exp-payment').value;
    const notes = document.getElementById('add-exp-notes').value;

    try {
      App.setLoading(true);
      await API.addExpense({
        itineraryId: this.currentItineraryId,
        title,
        category,
        amount,
        expenseDate,
        paymentMethod,
        notes
      });

      App.closeModal('add-expense-modal');
      App.showToast('Expense logged successfully!', 'success');
      await this.loadExpenseReport(this.currentItineraryId);
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async deleteExpense(id) {
    if (!confirm('Are you sure you want to remove this expense entry?')) return;

    try {
      App.setLoading(true);
      await API.deleteExpense(id);
      App.showToast('Expense removed.', 'info');
      await this.loadExpenseReport(this.currentItineraryId);
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  openBudgetLimitModal() {
    if (!this.currentReportData) return;
    const d = this.currentReportData;

    document.getElementById('cfg-budget-total').value = d.totalLimit || 1000;
    document.getElementById('cfg-budget-threshold').value = d.alertThreshold || 80;

    const limits = d.categoryLimits || {};
    document.getElementById('cfg-budget-stay').value = limits.Stay || 0;
    document.getElementById('cfg-budget-transport').value = limits.Transport || 0;
    document.getElementById('cfg-budget-food').value = limits.Food || 0;
    document.getElementById('cfg-budget-activities').value = limits.Activities || 0;

    App.openModal('budget-limit-modal');
  },

  async handleUpdateBudgetLimits() {
    const totalLimit = document.getElementById('cfg-budget-total').value;
    const alertThreshold = document.getElementById('cfg-budget-threshold').value;
    const stayLimit = document.getElementById('cfg-budget-stay').value;
    const transportLimit = document.getElementById('cfg-budget-transport').value;
    const foodLimit = document.getElementById('cfg-budget-food').value;
    const activitiesLimit = document.getElementById('cfg-budget-activities').value;

    try {
      App.setLoading(true);
      await API.updateBudgetLimit(this.currentItineraryId, {
        totalLimit,
        alertThreshold,
        stayLimit,
        transportLimit,
        foodLimit,
        activitiesLimit
      });

      App.closeModal('budget-limit-modal');
      App.showToast('Budget limits and alert thresholds updated!', 'success');
      await this.loadExpenseReport(this.currentItineraryId);
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  exportCSV() {
    if (!this.allTransactions || this.allTransactions.length === 0) {
      App.showToast('No transactions to export.', 'warning');
      return;
    }

    const headers = ['Date', 'Title', 'Category', 'Amount', 'Currency', 'Payment Method', 'Notes'];
    const rows = this.allTransactions.map(t => [
      t.expense_date,
      `"${(t.title || '').replace(/"/g, '""')}"`,
      t.category,
      t.amount,
      t.currency,
      t.payment_method,
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `TripNext_Expense_Report_${this.currentItineraryId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    App.showToast('Expense report exported as CSV.', 'success');
  },

  FX_RATES_TO_INR: {
    USD: 84.50,
    EUR: 91.20,
    GBP: 107.40,
    AED: 23.01,
    JPY: 0.56,
    CHF: 96.80,
    IDR: 0.0054
  },

  convertCurrency() {
    const amtInput = document.getElementById('fx-amount-input');
    const curSelect = document.getElementById('fx-currency-select');
    const outEl = document.getElementById('fx-inr-output');
    if (!amtInput || !curSelect || !outEl) return 0;

    const amt = parseFloat(amtInput.value) || 0;
    const rate = this.FX_RATES_TO_INR[curSelect.value] || 84.5;
    const inrVal = Math.round(amt * rate);
    this.lastConvertedInr = inrVal;
    this.lastConvertedSummary = `${amt} ${curSelect.value} @ ₹${rate}`;
    outEl.textContent = `₹${inrVal.toLocaleString('en-IN')}`;
    return inrVal;
  },

  applyConvertedToExpense() {
    if (!this.currentItineraryId) {
      App.showToast('Please select an itinerary first.', 'warning');
      return;
    }
    const inrVal = this.convertCurrency();
    this.openAddExpenseModal();
    const amountField = document.getElementById('add-exp-amount');
    const notesField = document.getElementById('add-exp-notes');
    if (amountField && inrVal > 0) amountField.value = inrVal;
    if (notesField && this.lastConvertedSummary) {
      notesField.value = `Converted from ${this.lastConvertedSummary}`;
    }
  }
};

window.ExpenseTrackerController = ExpenseTrackerController;
