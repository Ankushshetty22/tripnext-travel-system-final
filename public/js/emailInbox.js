// TripNext Real-Time Email Delivery & Mailbox Controller
const EmailInboxController = {
  currentEmails: [],
  selectedEmailId: null,

  init() {
    // Form submission listener for compose
    const composeForm = document.getElementById('email-compose-form');
    if (composeForm) {
      composeForm.addEventListener('submit', (e) => this.handleComposeSubmit(e));
    }

    // Form submission listener for sharing itinerary
    const shareForm = document.getElementById('share-itinerary-form');
    if (shareForm) {
      shareForm.addEventListener('submit', (e) => this.handleShareSubmit(e));
    }

    // Listen to authentication changes
    window.addEventListener('auth:login', () => this.refreshBadge());
    window.addEventListener('auth:logout', () => this.resetBadge());

    // Initial check if user is logged in
    if (API.isAuthenticated()) {
      this.refreshBadge();
    }
  },

  async refreshBadge() {
    if (!API.isAuthenticated()) {
      this.resetBadge();
      return;
    }

    try {
      const data = await API.getEmails();
      const count = data.unreadCount || 0;
      const badge = document.getElementById('inbox-badge-count');
      const modalCount = document.getElementById('modal-unread-count');
      
      if (badge) {
        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline-flex' : 'none';
      }
      if (modalCount) {
        modalCount.textContent = count;
      }
      this.currentEmails = data.emails || [];
    } catch (e) {
      console.warn('[Inbox Badge] Could not refresh:', e.message);
    }
  },

  resetBadge() {
    const badge = document.getElementById('inbox-badge-count');
    if (badge) {
      badge.textContent = '0';
      badge.style.display = 'none';
    }
  },

  openInboxModal() {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in to access your TripNext mailbox.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    App.openModal('email-inbox-modal');
    this.switchTab('inbox');
    this.loadInbox();
  },

  switchTab(tabName) {
    const inboxTabBtn = document.getElementById('tab-inbox-view');
    const composeTabBtn = document.getElementById('tab-compose-view');
    const inboxContent = document.getElementById('email-tab-inbox-content');
    const composeContent = document.getElementById('email-tab-compose-content');

    if (tabName === 'compose') {
      inboxTabBtn.classList.remove('active');
      composeTabBtn.classList.add('active');
      inboxContent.style.display = 'none';
      composeContent.style.display = 'block';

      // Pre-fill user email in recipient as convenient option
      const user = API.getUser();
      const recInput = document.getElementById('compose-recipient');
      if (user && recInput && !recInput.value) {
        recInput.value = user.email;
      }
    } else {
      composeTabBtn.classList.remove('active');
      inboxTabBtn.classList.add('active');
      composeContent.style.display = 'none';
      inboxContent.style.display = 'block';
    }
  },

  async loadInbox() {
    const listContainer = document.getElementById('email-list-container');
    if (!listContainer) return;

    listContainer.innerHTML = '<div style="text-align:center;padding:2rem;color:var(--gray-400);">Loading delivered emails...</div>';

    try {
      const data = await API.getEmails();
      this.currentEmails = data.emails || [];

      // Update badge
      const badge = document.getElementById('inbox-badge-count');
      const modalCount = document.getElementById('modal-unread-count');
      const unreadCount = data.unreadCount || 0;
      if (badge) {
        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? 'inline-flex' : 'none';
      }
      if (modalCount) modalCount.textContent = unreadCount;

      if (this.currentEmails.length === 0) {
        listContainer.innerHTML = `
          <div style="text-align:center;padding:3rem 1rem;color:var(--gray-400);">
            <div style="font-size:2rem;margin-bottom:8px;">📭</div>
            <p style="font-weight:600;">Your Inbox is Empty</p>
            <p style="font-size:0.8rem;">Emails sent to your address or system confirmations will appear here.</p>
          </div>
        `;
        return;
      }

      listContainer.innerHTML = this.currentEmails.map(email => {
        const isUnread = email.is_read === 0;
        const dateStr = new Date(email.created_at).toLocaleDateString('en-IN', {
          day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        });

        return `
          <div class="email-card-item ${isUnread ? 'unread' : ''} ${this.selectedEmailId === email.id ? 'active' : ''}" 
               id="email-card-${email.id}"
               onclick="EmailInboxController.viewEmail(${email.id})">
            <div class="email-card-header">
              <span class="email-delivery-tag">✓ Delivered</span>
              <span style="color:var(--gray-400);font-size:0.75rem;">${dateStr}</span>
            </div>
            <div class="email-card-subject">${this.escapeHtml(email.subject)}</div>
            <div style="font-size:0.78rem;color:var(--primary);margin-bottom:3px;">
              From: <strong>${this.escapeHtml(email.sender)}</strong>
            </div>
            <div class="email-card-preview">${this.escapeHtml(email.preview ? email.preview.replace(/<[^>]*>?/gm, '') : '')}</div>
          </div>
        `;
      }).join('');

      // Auto-open first email if none selected
      if (this.currentEmails.length > 0 && !this.selectedEmailId) {
        this.viewEmail(this.currentEmails[0].id);
      }
    } catch (err) {
      listContainer.innerHTML = `<div style="color:var(--danger);padding:1rem;font-size:0.85rem;">Error loading inbox: ${err.message}</div>`;
    }
  },

  async viewEmail(emailId) {
    this.selectedEmailId = emailId;
    const detailContainer = document.getElementById('email-detail-container');
    if (!detailContainer) return;

    // Highlight selected card
    document.querySelectorAll('.email-card-item').forEach(el => el.classList.remove('active'));
    const activeCard = document.getElementById(`email-card-${emailId}`);
    if (activeCard) {
      activeCard.classList.add('active');
      activeCard.classList.remove('unread');
    }

    detailContainer.innerHTML = '<div style="text-align:center;padding:3rem;color:var(--gray-400);">Opening email...</div>';

    try {
      const data = await API.getEmail(emailId);
      const email = data.email;

      const dateFull = new Date(email.created_at).toLocaleString('en-IN', {
        dateStyle: 'full',
        timeStyle: 'medium'
      });

      detailContainer.innerHTML = `
        <div class="email-view-meta">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
            <h3 style="margin:0;font-size:1.15rem;color:var(--gray-900);">${this.escapeHtml(email.subject)}</h3>
            <span class="email-delivery-tag">✓ Successfully Delivered</span>
          </div>

          <div style="font-size:0.85rem;color:var(--gray-600);line-height:1.5;">
            <div><strong>From:</strong> ${this.escapeHtml(email.sender)}</div>
            <div><strong>To:</strong> ${this.escapeHtml(email.recipient)}</div>
            <div><strong>Date:</strong> ${dateFull}</div>
            <div><strong>Type:</strong> <span class="badge badge-info" style="font-size:0.7rem;">${email.email_type || 'Message'}</span></div>
          </div>
        </div>

        <div class="email-view-body">
          ${email.body_html}
        </div>

        <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;">
          <button class="btn btn-outline btn-sm" onclick="EmailInboxController.replyTo('${this.escapeHtml(email.sender)}', '${this.escapeHtml(email.subject)}')">
            ↩ Reply
          </button>
          <button class="btn btn-outline btn-sm" style="color:var(--danger);border-color:var(--danger);" onclick="EmailInboxController.deleteEmail(${email.id})">
            🗑 Delete
          </button>
        </div>
      `;

      // Update badge
      this.refreshBadge();
    } catch (err) {
      detailContainer.innerHTML = `<div style="color:var(--danger);padding:1rem;">Failed to load email: ${err.message}</div>`;
    }
  },

  replyTo(senderEmail, originalSubject) {
    this.switchTab('compose');
    const recInput = document.getElementById('compose-recipient');
    const subjInput = document.getElementById('compose-subject');
    const bodyInput = document.getElementById('compose-body');

    if (recInput) recInput.value = senderEmail;
    if (subjInput) subjInput.value = originalSubject.startsWith('Re:') ? originalSubject : `Re: ${originalSubject}`;
    if (bodyInput) {
      bodyInput.value = `\n\n--- In reply to message from ${senderEmail} ---`;
      bodyInput.focus();
      bodyInput.setSelectionRange(0, 0);
    }
  },

  async deleteEmail(emailId) {
    if (!confirm('Are you sure you want to delete this email from your mailbox?')) return;

    try {
      await API.deleteEmail(emailId);
      App.showToast('Email deleted from mailbox.', 'info');
      this.selectedEmailId = null;
      this.loadInbox();
      this.refreshBadge();
    } catch (err) {
      App.showToast('Failed to delete email: ' + err.message, 'error');
    }
  },

  async handleComposeSubmit(e) {
    e.preventDefault();
    const recipient = document.getElementById('compose-recipient').value.trim();
    const subject = document.getElementById('compose-subject').value.trim();
    const bodyText = document.getElementById('compose-body').value.trim();
    const type = document.getElementById('compose-type').value;

    const btnSubmit = document.getElementById('btn-submit-email');
    const statusMsg = document.getElementById('compose-status-msg');

    if (!recipient || !subject || !bodyText) {
      App.showToast('Please fill all required email fields.', 'warning');
      return;
    }

    try {
      btnSubmit.disabled = true;
      btnSubmit.textContent = '⏳ Dispatching...';
      if (statusMsg) statusMsg.textContent = 'Dispatching message...';

      // Convert newlines to HTML paragraphs/breaks
      const bodyHtml = `
        <div style="font-size:14px;color:#1e293b;line-height:1.6;">
          ${bodyText.replace(/\n/g, '<br>')}
        </div>
      `;

      const result = await API.sendEmail({
        recipient,
        subject,
        bodyHtml,
        emailType: type
      });

      App.showToast(`Email successfully sent and delivered to ${recipient}!`, 'success');
      
      // Reset compose form
      document.getElementById('email-compose-form').reset();
      if (statusMsg) statusMsg.textContent = '';

      // Switch back to inbox and reload
      this.switchTab('inbox');
      await this.loadInbox();
      this.refreshBadge();
    } catch (err) {
      App.showToast('Failed to deliver email: ' + err.message, 'error');
      if (statusMsg) statusMsg.textContent = 'Delivery failed: ' + err.message;
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = '🚀 Send Email';
    }
  },

  openShareModalForCurrent() {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in to email your itinerary.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    // Check active itinerary from all sources
    let activeItin = (typeof TripPlannerController !== 'undefined' && TripPlannerController.currentGeneratedItinerary)
      || (window.TripPlannerController && window.TripPlannerController.currentGeneratedItinerary)
      || window.activeItinerary;
    
    if (!activeItin) {
      try {
        activeItin = JSON.parse(sessionStorage.getItem('tripnext_active_itinerary') || 'null');
      } catch (e) {}
    }

    const titleEl = document.getElementById('res-trip-title');
    const user = API.getUser();

    const itinTitle = (activeItin && (activeItin.title || `${activeItin.destination} Smart Plan`))
      || (titleEl && titleEl.textContent && titleEl.textContent.trim()) 
      || 'Bali 4-Day Smart Plan';

    const itinIdInput = document.getElementById('share-itin-id');
    const titleInput = document.getElementById('share-itin-title');
    const recInput = document.getElementById('share-itin-recipient');

    if (titleInput) titleInput.value = itinTitle;
    if (recInput && user) recInput.value = user.email;

    if (itinIdInput) {
      itinIdInput.value = (activeItin && activeItin.id)
        || (typeof TripPlannerController !== 'undefined' && TripPlannerController.currentSavedItineraryId)
        || '';
    }

    App.openModal('share-itinerary-modal');
  },

  async handleShareSubmit(e) {
    e.preventDefault();
    const itinId = document.getElementById('share-itin-id').value;
    const recipient = document.getElementById('share-itin-recipient').value.trim();
    const note = document.getElementById('share-itin-note').value.trim();

    // Retrieve active itinerary
    let activeItin = (typeof TripPlannerController !== 'undefined' && TripPlannerController.currentGeneratedItinerary)
      || (window.TripPlannerController && window.TripPlannerController.currentGeneratedItinerary)
      || window.activeItinerary;
    
    if (!activeItin) {
      try {
        activeItin = JSON.parse(sessionStorage.getItem('tripnext_active_itinerary') || 'null');
      } catch (e) {}
    }

    if (!activeItin) {
      const titleEl = document.getElementById('res-trip-title');
      const titleText = (titleEl && titleEl.textContent.trim()) || 'Bali 4-Day Smart Plan';
      activeItin = {
        title: titleText,
        destination: titleText.includes('Bali') ? 'Bali' : 'Selected Destination',
        duration: 4,
        budget: 25000,
        days: []
      };
    }

    try {
      App.showSpinner(true);
      const res = await API.shareItineraryEmail({
        itineraryId: itinId ? parseInt(itinId) : null,
        itineraryData: activeItin,
        recipientEmail: recipient,
        personalNote: note
      });

      App.closeModal('share-itinerary-modal');
      App.showToast(`Itinerary emailed and delivered to ${recipient}!`, 'success');
      
      // Update badge and reload emails
      this.refreshBadge();
      this.loadInbox();
    } catch (err) {
      App.showToast('Failed to dispatch itinerary: ' + err.message, 'error');
    } finally {
      App.showSpinner(false);
    }
  },

  loadEmails() {
    return this.loadInbox();
  },

  escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
};

// Initialize controller when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  EmailInboxController.init();
});
