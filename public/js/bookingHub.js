// Service & Flight Bookings Hub Controller - TripNext
// Features: Dedicated Hotel & Resort Booking Sections, Live Flight Search & Listings,
// Interactive Payment Gateway Integration, Advance Deposit, and Tax Invoices.

const BookingHubController = {
  currentServiceToBook: null,
  currentFlightToBook: null,
  currentPaymentMethod: 'UPI',
  currentPayOption: 'advance',
  cachedServices: [],
  cachedFlights: [],
  currentFilterType: 'All',
  activeMainTab: 'stays', // 'stays', 'flights', 'my-bookings'

  init() {
    this.bindEvents();
    this.initFlightFilters();
  },

  switchMainSection(tabName) {
    this.activeMainTab = tabName;
    const tabStays = document.getElementById('hub-tab-stays');
    const tabFlights = document.getElementById('hub-tab-flights');
    const tabBookings = document.getElementById('hub-tab-bookings');

    const paneStays = document.getElementById('hub-pane-stays');
    const paneFlights = document.getElementById('hub-pane-flights');
    const paneBookings = document.getElementById('hub-pane-bookings');

    [tabStays, tabFlights, tabBookings].forEach(t => t?.classList.remove('active'));
    [paneStays, paneFlights, paneBookings].forEach(p => { if (p) p.style.display = 'none'; });

    if (tabName === 'stays') {
      tabStays?.classList.add('active');
      if (paneStays) paneStays.style.display = 'block';
      this.loadServices(this.currentFilterType);
    } else if (tabName === 'flights') {
      tabFlights?.classList.add('active');
      if (paneFlights) paneFlights.style.display = 'block';
      this.searchFlights();
    } else if (tabName === 'bookings') {
      tabBookings?.classList.add('active');
      if (paneBookings) paneBookings.style.display = 'block';
      this.loadMyBookings();
    }
  },

  switchPaymentMethod(method) {
    this.currentPaymentMethod = method;
    ['upi', 'card', 'cash'].forEach(m => {
      const tab = document.getElementById(`paytab-${m}`);
      const pane = document.getElementById(`payment-pane-${m}`);
      if (tab) tab.classList.remove('active');
      if (pane) pane.style.display = 'none';
    });

    const activeTab = document.getElementById(`paytab-${method.toLowerCase()}`);
    const activePane = document.getElementById(`payment-pane-${method.toLowerCase()}`);
    if (activeTab) activeTab.classList.add('active');
    if (activePane) activePane.style.display = 'block';

    this.recalculateModalTotal();
  },

  updatePaymentOption(option) {
    this.currentPayOption = option;
    this.recalculateModalTotal();
  },

  filterByType(type) {
    this.currentFilterType = type;
    const filterTabs = document.querySelectorAll('.service-filter-btn');
    filterTabs.forEach(b => {
      if (b.dataset.type === type) b.classList.add('active');
      else b.classList.remove('active');
    });

    const searchInput = document.getElementById('services-search-input');
    if (searchInput) searchInput.value = '';

    // If switching to Transport / Flights from here
    if (type === 'Transport') {
      this.switchMainSection('flights');
      return;
    }

    this.switchMainSection('stays');
    this.loadServices(type);

    const gridEl = document.getElementById('services-list-grid');
    if (gridEl) {
      gridEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  },

  handleSearchInput(query) {
    if (!query || !query.trim()) {
      this.renderServices(this.cachedServices);
      return;
    }
    const q = query.toLowerCase().trim();
    const filtered = this.cachedServices.filter(s => {
      const title = (s.title || '').toLowerCase();
      const prov = (s.provider_name || '').toLowerCase();
      const desc = (s.description || '').toLowerCase();
      const badge = (s.badge || '').toLowerCase();
      const dest = (s.destination_name || '').toLowerCase();
      const type = (s.service_type || '').toLowerCase();
      const detailsStr = JSON.stringify(s.details || {}).toLowerCase();

      return title.includes(q) || prov.includes(q) || desc.includes(q) ||
             badge.includes(q) || dest.includes(q) || type.includes(q) ||
             detailsStr.includes(q);
    });

    this.renderServices(filtered);
  },

  initFlightFilters() {
    const flightDateInput = document.getElementById('flight-search-date');
    if (flightDateInput && !flightDateInput.value) {
      // Default flight search date to 18 days from today (eligible for early cancellation refund)
      const futureDate = new Date(Date.now() + 18 * 86400000).toISOString().split('T')[0];
      flightDateInput.value = futureDate;
    }
  },

  bindEvents() {
    // Service Type Filter Buttons
    const filterTabs = document.querySelectorAll('.service-filter-btn');
    filterTabs.forEach(btn => {
      btn.addEventListener('click', (e) => {
        filterTabs.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const type = e.currentTarget.dataset.type;
        this.currentFilterType = type;
        const searchInput = document.getElementById('services-search-input');
        if (searchInput) searchInput.value = '';

        if (type === 'Transport') {
          this.switchMainSection('flights');
        } else {
          this.loadServices(type);
        }
      });
    });

    // Destination filter for Stays
    const destFilter = document.getElementById('services-dest-filter');
    if (destFilter) {
      destFilter.addEventListener('change', () => {
        const activeTab = document.querySelector('.service-filter-btn.active');
        const type = activeTab ? activeTab.dataset.type : 'All';
        this.loadServices(type);
      });
    }

    // Booking Form Submit for Hotels/Resorts
    const bookForm = document.getElementById('service-booking-form');
    if (bookForm) {
      bookForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleConfirmBooking();
      });
    }

    // Flight Booking Form Submit
    const flightBookForm = document.getElementById('flight-booking-form');
    if (flightBookForm) {
      flightBookForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleConfirmFlightBooking();
      });
    }
  },

  async loadServices(type = 'All') {
    const dest = document.getElementById('services-dest-filter')?.value || '';
    try {
      App.setLoading(true);
      const res = await API.getServices(dest, type);
      this.cachedServices = res.services || [];
      this.renderServices(this.cachedServices);
    } catch (err) {
      App.showToast('Failed to load services: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  renderServices(services) {
    const container = document.getElementById('services-list-grid');
    if (!container) return;

    if (services.length === 0) {
      container.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:3rem 1rem;background:var(--gray-50);border-radius:var(--radius-lg);border:1px dashed var(--gray-300);">
          <span style="font-size:2rem;display:block;margin-bottom:0.5rem;">🔍</span>
          <h3 style="margin-bottom:0.25rem;">No accommodations or services found</h3>
          <p style="color:var(--gray-500);font-size:0.9rem;">Try selecting "All Destinations" or switching between Hotels and Resorts.</p>
          <button class="btn btn-outline btn-sm" style="margin-top:0.75rem;" onclick="BookingHubController.filterByType('All')">Show All Services</button>
        </div>
      `;
      return;
    }

    let html = '';
    services.forEach(s => {
      const isResort = s.service_type === 'Resort';
      const isHotel = s.service_type === 'Hotel';
      const isStay = isResort || isHotel || s.service_type === 'Stay';

      let typeBadge = '';
      let btnLabel = 'Book Now';

      if (isResort) {
        typeBadge = `<span class="badge badge-resort">🏝️ Luxury Resort</span>`;
        btnLabel = '🏝️ Book Resort';
      } else if (isHotel) {
        typeBadge = `<span class="badge badge-hotel">🏨 Premium Hotel</span>`;
        btnLabel = '🏨 Book Hotel';
      } else if (s.service_type === 'Transport') {
        typeBadge = `<span class="badge badge-primary">🚆 Transit & Cab</span>`;
        btnLabel = 'Reserve Transit';
      } else {
        typeBadge = `<span class="badge badge-primary">🎟️ Activity Pass</span>`;
        btnLabel = 'Book Experience';
      }

      const badge = s.badge ? `<span class="badge badge-warning">${s.badge}</span>` : '';
      const details = s.details || {};
      const advanceEstimate = Math.round(s.price * 0.30);

      let amenitiesHtml = '';
      if (details.amenities && Array.isArray(details.amenities)) {
        amenitiesHtml = `<div style="display:flex;flex-wrap:wrap;gap:4px;margin:0.5rem 0;">` +
          details.amenities.map(a => `<span class="amenity-chip">${a}</span>`).join('') +
          `</div>`;
      } else if (details.room) {
        amenitiesHtml = `<div style="margin:0.4rem 0;"><span class="amenity-chip">🛌 ${details.room}</span></div>`;
      }

      html += `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;border-top:${isResort ? '3px solid #10b981' : isHotel ? '3px solid #2563eb' : '1px solid var(--gray-200)'};">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:4px;">
              ${typeBadge}
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:0.8rem;font-weight:700;color:#f59e0b;">⭐ ${s.rating.toFixed(1)}</span>
                ${badge}
              </div>
            </div>

            <h3 style="font-size:1.15rem;margin-bottom:0.35rem;line-height:1.3;">${s.title}</h3>
            <p style="font-size:0.85rem;color:var(--gray-500);margin-bottom:0.4rem;">
              Provider: <strong>${s.provider_name}</strong> ${s.destination_name ? `• 📍 ${s.destination_name}` : ''}
            </p>
            <p style="font-size:0.88rem;color:var(--gray-600);line-height:1.4;margin-bottom:0.5rem;">${s.description || ''}</p>
            
            ${amenitiesHtml}
          </div>

          <div style="border-top:1px solid var(--gray-200);padding-top:1rem;margin-top:0.75rem;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <span style="font-size:0.75rem;color:var(--gray-500);display:block;">${isStay ? 'Per Night' : 'Per Unit / Person'}</span>
              <strong style="font-size:1.25rem;color:var(--primary);">₹${Number(s.price).toLocaleString('en-IN')}</strong>
              <small style="font-size:0.72rem;color:var(--success);display:block;font-weight:600;">30% Advance: ₹${advanceEstimate.toLocaleString('en-IN')}</small>
            </div>
            <button class="btn btn-primary" onclick="BookingHubController.openBookingModal(${JSON.stringify(s).replace(/"/g, '&quot;')})">
              ${btnLabel}
            </button>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  },

  // -------------------------------------------------------------
  // FLIGHT LISTINGS & SEARCH ENGINE
  // -------------------------------------------------------------
  async searchFlights() {
    const origin = document.getElementById('flight-search-origin')?.value || '';
    const destination = document.getElementById('flight-search-dest')?.value || '';
    const cabinClass = document.getElementById('flight-search-cabin')?.value || 'All';
    const stops = document.getElementById('flight-search-stops')?.value || 'All';
    const sortBy = document.getElementById('flight-search-sort')?.value || 'price_asc';

    const params = {};
    if (origin && origin !== 'All') params.origin = origin;
    if (destination && destination !== 'All') params.destination = destination;
    if (cabinClass && cabinClass !== 'All') params.cabinClass = cabinClass;
    if (stops && stops !== 'All') params.stops = stops;
    if (sortBy) params.sortBy = sortBy;

    const grid = document.getElementById('flights-list-grid');
    if (grid) {
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:2rem;">Searching scheduled flights with live real-time API...</p>';
    }

    try {
      App.setLoading(true);
      const res = await API.getFlights(params);
      this.cachedFlights = res.flights || [];
      this.renderFlights(this.cachedFlights);
    } catch (err) {
      App.showToast('Failed to retrieve flights: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  renderFlights(flights) {
    const grid = document.getElementById('flights-list-grid');
    const countBadge = document.getElementById('flights-count-badge');
    if (countBadge) countBadge.textContent = `${flights.length} Scheduled Flights Available`;

    if (!grid) return;

    if (flights.length === 0) {
      grid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:3rem 1rem;background:var(--gray-50);border-radius:var(--radius-lg);border:1px dashed var(--gray-300);">
          <span style="font-size:2.5rem;display:block;margin-bottom:0.5rem;">✈️</span>
          <h3 style="margin-bottom:0.25rem;">No flights found for selected route</h3>
          <p style="color:var(--gray-500);font-size:0.9rem;">Try selecting "All Origins" or "All Destinations" to view the complete schedule.</p>
          <button class="btn btn-outline btn-sm" style="margin-top:0.75rem;" onclick="document.getElementById('flight-search-origin').value='All';document.getElementById('flight-search-dest').value='All';BookingHubController.searchFlights();">Reset Route Filters</button>
        </div>
      `;
      return;
    }

    let html = '';
    flights.forEach(f => {
      const isNonStop = f.stops === 0;
      const stopText = isNonStop ? '<span style="color:#10b981;font-weight:700;">Direct / Non-stop</span>' : '<span style="color:#f59e0b;font-weight:700;">1 Stop Transit</span>';
      const badgeHtml = f.badge ? `<span class="badge badge-warning">${f.badge}</span>` : '';

      // Airline code pill color
      let airlineColor = '#2563eb';
      if (f.airline === 'IndiGo') airlineColor = '#002f6c';
      else if (f.airline === 'Air India') airlineColor = '#b91c1c';
      else if (f.airline === 'Vistara') airlineColor = '#581c87';
      else if (f.airline === 'Emirates') airlineColor = '#dc2626';
      else if (f.airline === 'Air France') airlineColor = '#1d4ed8';
      else if (f.airline === 'All Nippon Airways') airlineColor = '#0284c7';
      else if (f.airline === 'Swiss International Air Lines') airlineColor = '#e11d48';

      html += `
        <div class="flight-card">
          <!-- Header: Airline, Flight No, Aircraft -->
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="background:${airlineColor};color:white;font-weight:800;font-size:0.85rem;padding:6px 12px;border-radius:6px;letter-spacing:1px;">
                ${f.airline_code}
              </div>
              <div>
                <strong style="font-size:1.05rem;color:var(--gray-800);">${f.airline}</strong>
                <span style="font-size:0.8rem;color:var(--gray-500);display:block;">Flight ${f.flight_number} • ${f.aircraft || 'Commercial Jet'}</span>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:0.8rem;font-weight:700;color:#f59e0b;">⭐ ${f.rating ? f.rating.toFixed(1) : '4.8'}</span>
              ${badgeHtml}
            </div>
          </div>

          <!-- Route Diagram: Dep Time & City -> Duration -> Arr Time & City -->
          <div class="flight-route-diagram">
            <div style="text-align:left;">
              <div style="font-size:1.35rem;font-weight:800;color:var(--gray-900);line-height:1.1;">${f.departure_time}</div>
              <strong style="font-size:1.1rem;color:var(--primary);">${f.origin_code}</strong>
              <div style="font-size:0.8rem;color:var(--gray-500);">${f.origin_city}</div>
            </div>

            <div class="flight-duration-center">
              <span style="font-size:0.8rem;color:var(--gray-500);">${f.duration}</span>
              <div class="flight-line">
                <span class="flight-plane-icon">✈</span>
              </div>
              <small style="font-size:0.75rem;">${stopText}</small>
            </div>

            <div style="text-align:right;">
              <div style="font-size:1.35rem;font-weight:800;color:var(--gray-900);line-height:1.1;">${f.arrival_time}</div>
              <strong style="font-size:1.1rem;color:var(--primary);">${f.dest_code}</strong>
              <div style="font-size:0.8rem;color:var(--gray-500);">${f.dest_city}</div>
            </div>
          </div>

          <!-- Amenities & Perks -->
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin:0.75rem 0;padding:0.5rem 0;border-top:1px dashed var(--gray-200);border-bottom:1px dashed var(--gray-200);">
            <span class="amenity-chip">🧳 ${f.baggage || '15 kg check-in'}</span>
            <span class="amenity-chip">💺 ${f.cabin_class || 'Economy'}</span>
            <span class="amenity-chip">${f.refundable ? '✅ Refundable Ticket' : 'Non-refundable'}</span>
          </div>

          <!-- Bottom: Price & Book Button -->
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.5rem;">
            <div>
              <span style="font-size:0.75rem;color:var(--gray-500);display:block;">All-Inclusive Fare (GST Incl.)</span>
              <strong style="font-size:1.35rem;color:var(--primary);">₹${Number(f.price).toLocaleString('en-IN')}</strong>
            </div>
            <button class="btn btn-primary" onclick="BookingHubController.openFlightModal(${JSON.stringify(f).replace(/"/g, '&quot;')})">
              ✈️ Book Flight ➜
            </button>
          </div>
        </div>
      `;
    });

    grid.innerHTML = html;
  },

  openFlightModal(flight) {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in or register before booking flights.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    this.currentFlightToBook = flight;
    const user = API.getUser();

    document.getElementById('modal-flight-airline').textContent = `${flight.airline} (${flight.flight_number})`;
    document.getElementById('modal-flight-route').textContent = `${flight.origin_city} (${flight.origin_code}) ➔ ${flight.dest_city} (${flight.dest_code})`;
    document.getElementById('modal-flight-timing').textContent = `${flight.departure_time} - ${flight.arrival_time} (${flight.duration}, ${flight.stops === 0 ? 'Non-stop' : '1 Stop'})`;
    document.getElementById('modal-flight-fare').textContent = `₹${Number(flight.price).toLocaleString('en-IN')}`;
    
    // Set default travel date from search date or 18 days ahead
    const searchDate = document.getElementById('flight-search-date')?.value || new Date(Date.now() + 18 * 86400000).toISOString().split('T')[0];
    document.getElementById('modal-flight-date').value = searchDate;
    
    document.getElementById('modal-flight-pax-name').value = user?.name || '';
    document.getElementById('modal-flight-pax-phone').value = user?.phone || '+91 98765 43210';
    document.getElementById('modal-flight-passengers').value = '1';

    // Populate user's active itineraries for linking
    const itinSelect = document.getElementById('modal-flight-itinerary-select');
    if (itinSelect) {
      itinSelect.innerHTML = '<option value="">-- Standalone (No Itinerary Linked) --</option>';
      API.getItineraries().then(res => {
        (res.itineraries || []).forEach(it => {
          itinSelect.innerHTML += `<option value="${it.id}">${it.title} (${it.destination})</option>`;
        });
      }).catch(() => {});
    }

    this.recalculateFlightModalTotal();
    App.openModal('flight-booking-modal');
  },

  recalculateFlightModalTotal() {
    if (!this.currentFlightToBook) return;
    const pax = parseInt(document.getElementById('modal-flight-passengers').value) || 1;
    const total = this.currentFlightToBook.price * pax;
    const totalEl = document.getElementById('modal-flight-total-fare');
    if (totalEl) totalEl.textContent = `₹${total.toLocaleString('en-IN')}`;
  },

  async handleConfirmFlightBooking() {
    if (!this.currentFlightToBook) return;

    const f = this.currentFlightToBook;
    const paxCount = parseInt(document.getElementById('modal-flight-passengers').value) || 1;
    const travelDate = document.getElementById('modal-flight-date').value;
    const paxName = document.getElementById('modal-flight-pax-name').value.trim() || 'Passenger';
    const paxPhone = document.getElementById('modal-flight-pax-phone').value.trim();
    const itineraryId = document.getElementById('modal-flight-itinerary-select')?.value || null;
    const seatPref = document.getElementById('modal-flight-seat-pref')?.value || 'Window';

    const totalPrice = f.price * paxCount;

    try {
      App.setLoading(true);
      // 1. Create booking in DB
      const res = await API.bookService({
        serviceId: null,
        itineraryId: itineraryId,
        serviceType: 'Flight',
        providerName: f.airline,
        serviceTitle: `${f.flight_number} ${f.airline}: ${f.origin_code} to ${f.dest_code} (${f.cabin_class})`,
        checkInDate: travelDate,
        checkOutDate: travelDate,
        guestCount: paxCount,
        totalPrice: totalPrice,
        currency: 'INR',
        guestName: paxName,
        advancePaid: totalPrice, // flights require 100% full fare
        balanceDue: 0,
        notes: `Seats: ${paxCount} | Pref: ${seatPref} | Dep: ${f.departure_time} | Arr: ${f.arrival_time} | Phone: ${paxPhone}`
      });

      App.closeModal('flight-booking-modal');

      // 2. Seamlessly open the TripNext Payment Gateway for this flight booking!
      PaymentGateway.openCheckout({
        id: res.bookingId,
        bookingRef: res.bookingRef,
        serviceTitle: `${f.airline} ${f.flight_number} (${f.origin_code} ➔ ${f.dest_code})`,
        providerName: f.airline,
        serviceType: 'Flight',
        checkInDate: travelDate,
        checkOutDate: travelDate,
        totalPrice: totalPrice,
        amount: totalPrice
      });

    } catch (err) {
      App.showToast('Failed to initiate flight booking: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  // -------------------------------------------------------------
  // HOTEL & RESORT BOOKING MODAL & GATEWAY INTEGRATION
  // -------------------------------------------------------------
  async openBookingModal(service) {
    if (!API.isAuthenticated()) {
      App.showToast('Please log in to book services.', 'warning');
      App.openModal('auth-modal');
      return;
    }

    this.currentServiceToBook = service;
    document.getElementById('modal-book-title').textContent = service.title;
    document.getElementById('modal-book-provider').textContent = service.provider_name;
    document.getElementById('modal-book-price-unit').textContent = `₹${Number(service.price).toLocaleString('en-IN')}`;
    
    const typeLabel = service.service_type === 'Resort' ? '🏝️ Luxury Resort' :
                      service.service_type === 'Hotel' ? '🏨 Premium Hotel' : service.service_type;
    document.getElementById('modal-book-type').textContent = typeLabel;

    const checkInDefault = new Date(Date.now() + 18 * 86400000).toISOString().split('T')[0];
    const checkOutDefault = new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0];
    
    document.getElementById('modal-book-date').value = checkInDefault;
    const checkoutEl = document.getElementById('modal-book-checkout');
    if (checkoutEl) checkoutEl.value = checkOutDefault;
    
    document.getElementById('modal-book-guests').value = '1';
    const nightsEl = document.getElementById('modal-book-nights');
    if (nightsEl) nightsEl.value = '2';

    const itinSelect = document.getElementById('modal-book-itinerary-select');
    if (itinSelect) {
      itinSelect.innerHTML = '<option value="">-- Standalone (No Itinerary Linked) --</option>';
      try {
        const itinRes = await API.getItineraries();
        (itinRes.itineraries || []).forEach(it => {
          itinSelect.innerHTML += `<option value="${it.id}">${it.title} (${it.destination})</option>`;
        });
      } catch (e) {}
    }

    this.recalculateModalTotal();
    App.openModal('booking-modal');
  },

  handleCheckOutChange() {
    const checkInVal = document.getElementById('modal-book-date')?.value;
    const checkOutVal = document.getElementById('modal-book-checkout')?.value;
    const nightsEl = document.getElementById('modal-book-nights');

    if (checkInVal && checkOutVal && nightsEl) {
      const d1 = new Date(checkInVal);
      const d2 = new Date(checkOutVal);
      const diffMs = d2 - d1;
      if (diffMs > 0) {
        const diffDays = Math.max(1, Math.round(diffMs / 86400000));
        nightsEl.value = diffDays;
      }
    }
    this.recalculateModalTotal();
  },

  recalculateModalTotal() {
    if (!this.currentServiceToBook) return;
    const guests = parseInt(document.getElementById('modal-book-guests').value) || 1;
    const nightsEl = document.getElementById('modal-book-nights');
    const nights = nightsEl ? (parseInt(nightsEl.value) || 1) : 1;

    const basePrice = this.currentServiceToBook.price;
    const total = basePrice * guests * nights;
    const advance = Math.round(total * 0.30);
    const balance = total - advance;

    const totalEl = document.getElementById('modal-book-total');
    const advanceEl = document.getElementById('modal-book-advance');
    const balanceHint = document.getElementById('modal-book-balance-hint');
    const paySubmitBtn = document.getElementById('btn-confirm-booking-pay');

    if (totalEl) totalEl.textContent = `₹${total.toLocaleString('en-IN')}`;
    if (advanceEl) advanceEl.textContent = `₹${advance.toLocaleString('en-IN')}`;
    if (balanceHint) balanceHint.textContent = `Pay 30% advance now, balance ₹${balance.toLocaleString('en-IN')} at check-in.`;

    const payable = this.currentPayOption === 'advance' ? advance : total;
    if (paySubmitBtn) {
      if (this.currentPaymentMethod === 'Cash') {
        paySubmitBtn.textContent = '💵 Confirm with Pay at Property';
      } else {
        paySubmitBtn.textContent = `💳 Proceed to Payment Gateway (₹${payable.toLocaleString('en-IN')}) ➜`;
      }
    }
  },

  async handleConfirmBooking() {
    if (!this.currentServiceToBook) return;

    const s = this.currentServiceToBook;
    const checkInDate = document.getElementById('modal-book-date').value;
    const checkOutDate = document.getElementById('modal-book-checkout')?.value || null;
    const guestCount = parseInt(document.getElementById('modal-book-guests').value) || 1;
    const nightsEl = document.getElementById('modal-book-nights');
    const nights = nightsEl ? (parseInt(nightsEl.value) || 1) : 1;

    const itineraryId = document.getElementById('modal-book-itinerary-select').value;
    const notes = document.getElementById('modal-book-notes').value;
    const totalPrice = s.price * guestCount * nights;
    const advanceAmount = Math.round(totalPrice * 0.30);
    const advancePaid = this.currentPayOption === 'advance' ? advanceAmount : totalPrice;
    const balanceDue = totalPrice - advancePaid;

    try {
      App.setLoading(true);
      const res = await API.bookService({
        serviceId: s.id,
        itineraryId: itineraryId || null,
        serviceType: s.service_type,
        providerName: s.provider_name,
        serviceTitle: s.title,
        checkInDate,
        checkOutDate,
        guestCount,
        totalPrice,
        currency: 'INR',
        paymentMethod: this.currentPaymentMethod,
        advancePaid,
        balanceDue,
        notes: notes ? `${notes} (Duration: ${nights} Night(s))` : `Duration: ${nights} Night(s)`
      });

      App.closeModal('booking-modal');

      if (this.currentPaymentMethod === 'Cash') {
        App.showToast(`Booking Confirmed! Pay at property upon arrival.`, 'success');
        await this.showVoucherModal(res.bookingRef);
      } else {
        // Open Payment Gateway directly!
        PaymentGateway.openCheckout({
          id: res.bookingId,
          bookingRef: res.bookingRef,
          serviceTitle: s.title,
          providerName: s.provider_name,
          serviceType: s.service_type,
          checkInDate,
          checkOutDate,
          totalPrice,
          amount: advancePaid
        });
      }
    } catch (err) {
      App.showToast(err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async showVoucherModal(bookingRef) {
    try {
      const res = await API.getBookingVoucher(bookingRef);
      const b = res.booking;
      const details = b.details || {};
      this.currentVoucherRef = b.booking_ref;

      const advancePaid = details.advancePaid !== undefined ? details.advancePaid : b.total_price;
      const balanceDue = details.balanceDue !== undefined ? details.balanceDue : 0;
      const paymentMethod = details.paymentMethod || 'UPI / Online';

      document.getElementById('voucher-ref').textContent = b.booking_ref;
      document.getElementById('voucher-title').textContent = b.service_title;
      document.getElementById('voucher-provider').textContent = b.provider_name;
      document.getElementById('voucher-date').textContent = b.check_in_date;
      document.getElementById('voucher-guest-name').textContent = b.user_name || 'Valued Guest';
      document.getElementById('voucher-guest-count').textContent = `${b.guest_count} Person(s)`;
      document.getElementById('voucher-total').textContent = `₹${Number(b.total_price).toLocaleString('en-IN')}`;
      
      const statusBadge = document.getElementById('voucher-status');
      const confirmedBanner = document.getElementById('voucher-confirmed-banner');
      const cancelledBanner = document.getElementById('voucher-cancelled-banner');
      const cancelSummary = document.getElementById('voucher-cancel-summary');
      const cancelBtn = document.getElementById('voucher-cancel-btn');

      if (b.status === 'Cancelled') {
        if (statusBadge) {
          statusBadge.className = 'badge badge-danger';
          statusBadge.textContent = 'Cancelled & Refunded';
        }
        if (confirmedBanner) confirmedBanner.style.display = 'none';
        if (cancelledBanner) cancelledBanner.style.display = 'block';
        if (cancelSummary) {
          cancelSummary.textContent = `Refund Ref: ${details.refundRef || 'N/A'} | Refunded: ₹${Number(details.refundAmount || 0).toLocaleString('en-IN')} (${details.refundPercent || 0}%)`;
        }
        if (cancelBtn) cancelBtn.style.display = 'none';
      } else {
        if (statusBadge) {
          statusBadge.className = 'badge badge-success';
          statusBadge.textContent = `${b.status} ✓`;
        }
        if (confirmedBanner) confirmedBanner.style.display = 'block';
        if (cancelledBanner) cancelledBanner.style.display = 'none';
        if (cancelBtn) cancelBtn.style.display = 'inline-flex';
      }

      const advEl = document.getElementById('voucher-advance-paid');
      const balEl = document.getElementById('voucher-balance-due');

      if (advEl) advEl.textContent = `₹${Number(advancePaid).toLocaleString('en-IN')} (via ${paymentMethod} ✓)`;
      if (balEl) balEl.textContent = `₹${Number(balanceDue).toLocaleString('en-IN')} INR`;

      App.openModal('voucher-modal');
    } catch (err) {
      App.showToast('Failed to load voucher: ' + err.message, 'error');
    }
  },

  openCancelModalFromVoucher() {
    if (!this.currentVoucherRef) return;
    App.closeModal('voucher-modal');
    this.openCancelModal(this.currentVoucherRef);
  },

  openCancelModalFromInvoice() {
    const ref = (window.PaymentGateway && PaymentGateway.lastBookingRef) || this.currentVoucherRef;
    if (!ref) return;
    App.closeModal('receipt-invoice-modal');
    this.openCancelModal(ref);
  },

  async openCancelModal(bookingRef) {
    this.currentCancelRef = bookingRef;
    this.currentCancelSimulateDays = null;

    document.querySelectorAll('.cancel-sim-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.days === '');
    });

    await this.refreshCancelPreview(null);
    App.openModal('cancel-booking-modal');
  },

  async refreshCancelPreview(simulateDays = null, clickedBtn = null) {
    if (!this.currentCancelRef) return;
    this.currentCancelSimulateDays = simulateDays;

    if (clickedBtn) {
      document.querySelectorAll('.cancel-sim-btn').forEach(b => b.classList.remove('active'));
      clickedBtn.classList.add('active');
    }

    try {
      const res = await API.getCancellationPreview(this.currentCancelRef, simulateDays);
      const p = res.preview;
      if (!p) return;

      document.getElementById('cancel-service-type').textContent = p.serviceType;
      document.getElementById('cancel-service-title').textContent = p.serviceTitle;
      document.getElementById('cancel-travel-date').textContent = p.checkInDate;
      document.getElementById('cancel-days-badge').textContent = `${p.daysBeforeTravel} Day(s) Notice`;
      document.getElementById('cancel-booking-ref').textContent = p.bookingRef;
      document.getElementById('cancel-policy-title').textContent = `${p.policyLabel} (Refund Schedule)`;

      const tbody = document.getElementById('cancel-policy-tiers-tbody');
      if (tbody && Array.isArray(p.tiers)) {
        tbody.innerHTML = p.tiers.map(t => {
          const isActive = p.activeTier && t.id === p.activeTier.id;
          return `
            <tr style="${isActive ? 'background:rgba(37,99,235,0.12);font-weight:700;outline:2px solid var(--primary);' : ''}">
              <td>${isActive ? '👉 ' : ''}${t.label}</td>
              <td><span class="badge ${t.refundPercent >= 80 ? 'badge-success' : t.refundPercent >= 40 ? 'badge-warning' : 'badge-danger'}">${t.refundPercent}% Refund</span></td>
              <td><small>${t.badge}</small></td>
            </tr>
          `;
        }).join('');
      }

      document.getElementById('cancel-pay-method').textContent = p.paymentMethod;
      document.getElementById('cancel-amount-paid').textContent = `₹${Number(p.amountPaid).toLocaleString('en-IN')}`;
      document.getElementById('cancel-fee-pct').textContent = `${100 - p.refundPercent}%`;
      document.getElementById('cancel-fee-amount').textContent = `-₹${Number(p.cancellationFee).toLocaleString('en-IN')}`;
      document.getElementById('cancel-refund-pct').textContent = `${p.refundPercent}%`;
      document.getElementById('cancel-refund-amount').textContent = `₹${Number(p.refundAmount).toLocaleString('en-IN')}`;

      const confirmBtn = document.getElementById('btn-confirm-cancel-booking');
      if (confirmBtn) {
        if (p.alreadyCancelled) {
          confirmBtn.disabled = true;
          confirmBtn.textContent = 'Already Cancelled';
        } else {
          confirmBtn.disabled = false;
          confirmBtn.textContent = p.refundAmount > 0
            ? `Confirm Cancellation & Refund ₹${Number(p.refundAmount).toLocaleString('en-IN')}`
            : 'Confirm Cancellation (No Refund Window)';
        }
      }
    } catch (err) {
      App.showToast('Failed to calculate cancellation refund: ' + err.message, 'error');
    }
  },

  async confirmCancelBooking() {
    if (!this.currentCancelRef) return;
    const reason = document.getElementById('cancel-reason-select')?.value || 'Change in travel plans';

    try {
      App.setLoading(true);
      const res = await API.cancelBooking(this.currentCancelRef, reason, this.currentCancelSimulateDays);
      App.closeModal('cancel-booking-modal');
      App.showToast(res.message || 'Booking cancelled & refund processed!', 'success');

      await this.loadMyBookings();
      if (window.EmailInboxController) {
        EmailInboxController.refreshBadge();
      }
      if (window.ExpenseTrackerController && App.currentView === 'expenses-view') {
        ExpenseTrackerController.initExpenseView();
      }
      if (App.currentView === 'bookings-view') {
        this.switchMainSection('bookings');
      }
    } catch (err) {
      App.showToast('Cancellation failed: ' + err.message, 'error');
    } finally {
      App.setLoading(false);
    }
  },

  async loadMyBookings() {
    if (!API.isAuthenticated()) return;

    try {
      const res = await API.getBookings();
      const bookings = res.bookings || [];
      const container = document.getElementById('my-bookings-list');

      if (!container) return;

      if (bookings.length === 0) {
        container.innerHTML = '<p style="text-align:center;padding:2rem;">No bookings found yet. Browse Hotels, Resorts, or Flights above to reserve your next trip.</p>';
        await this.loadPaymentHistory();
        return;
      }

      let html = '';
      bookings.forEach(b => {
        const isCancelled = b.status === 'Cancelled';
        const isFlight = b.service_type === 'Flight';
        const typeBadge = b.service_type === 'Resort' ? '<span class="badge badge-resort">🏝️ Resort</span>' :
                          b.service_type === 'Hotel' ? '<span class="badge badge-hotel">🏨 Hotel</span>' :
                          isFlight ? '<span class="badge badge-primary">✈️ Flight</span>' :
                          `<span class="badge badge-primary">${b.service_type}</span>`;

        const details = b.details || {};
        const isPaid = details.paymentStatus === 'Fully Paid' || details.paymentStatus === 'Paid';
        const statusBadge = isCancelled
          ? `<span class="badge badge-danger">🚫 Cancelled • Refund ₹${Number(details.refundAmount || 0).toLocaleString('en-IN')} (${details.refundPercent || 0}%)</span>`
          : isPaid
            ? `<span class="badge badge-success">✓ Fully Paid</span>`
            : details.paymentStatus === 'Advance Paid (Balance Due at Check-in)'
              ? `<span class="badge badge-warning">⚡ Advance Paid (Bal Due)</span>`
              : `<span class="badge badge-outline">⏳ Payment Pending</span>`;

        const policyHint = !isCancelled
          ? `<span class="amenity-chip" style="font-size:0.72rem;">🛡️ ${isFlight ? '90% Refund >=15d Prior' : 'Free Cancel >=15d Prior'}</span>`
          : (details.refundRef ? `<small style="font-family:monospace;color:var(--success);font-weight:700;">Refund ID: ${details.refundRef}</small>` : '');

        const balanceDue = details.balanceDue || 0;

        let payNowBtn = '';
        if (!isCancelled && (balanceDue > 0 || !isPaid)) {
          payNowBtn = `
            <button class="btn btn-primary btn-sm" onclick="PaymentGateway.openCheckout({
              id: ${b.id},
              bookingRef: '${b.booking_ref}',
              serviceTitle: '${b.service_title.replace(/'/g, "\\'")}',
              providerName: '${b.provider_name.replace(/'/g, "\\'")}',
              serviceType: '${b.service_type}',
              checkInDate: '${b.check_in_date}',
              checkOutDate: '${b.check_out_date || ''}',
              totalPrice: ${b.total_price},
              amount: ${balanceDue > 0 ? balanceDue : b.total_price}
            })">
              💳 Pay Now (Gateway)
            </button>
          `;
        }

        const cancelBtn = !isCancelled
          ? `<button class="btn btn-danger btn-sm" onclick="BookingHubController.openCancelModal('${b.booking_ref}')">🚫 Cancel & Refund</button>`
          : '';

        html += `
          <div class="card" style="margin-bottom:1rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;${isCancelled ? 'opacity:0.82;border-left:4px solid var(--danger);' : ''}">
            <div>
              <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.25rem;flex-wrap:wrap;">
                ${typeBadge}
                <strong style="color:var(--gray-800);">${b.booking_ref}</strong>
                ${statusBadge}
                ${policyHint}
                ${details.transactionId ? `<small style="font-family:monospace;color:var(--primary);font-size:0.75rem;">${details.transactionId}</small>` : ''}
              </div>
              <h4 style="font-size:1.05rem;margin-bottom:0.25rem;${isCancelled ? 'text-decoration:line-through;color:var(--gray-500);' : ''}">${b.service_title}</h4>
              <p style="font-size:0.85rem;color:var(--gray-500);margin-bottom:0;">
                📅 Travel Date: ${b.check_in_date} ${b.check_out_date && b.check_out_date !== b.check_in_date ? `to ${b.check_out_date}` : ''} |
                Guests/Pax: ${b.guest_count} | Provider: ${b.provider_name}
              </p>
              ${isCancelled && details.cancellationReason ? `<small style="color:var(--danger);display:block;margin-top:4px;">Reason: ${details.cancellationReason} (${details.appliedPolicyTier || 'Tier Policy'})</small>` : ''}
            </div>
            <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
              <span style="font-size:1.25rem;font-weight:700;color:var(--primary);display:block;">₹${Number(b.total_price).toLocaleString('en-IN')}</span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                ${payNowBtn}
                ${cancelBtn}
                <button class="btn btn-outline btn-sm" onclick="BookingHubController.showVoucherModal('${b.booking_ref}')">View Voucher 🎫</button>
              </div>
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
      await this.loadPaymentHistory();
    } catch (err) {
      App.showToast('Failed to load bookings: ' + err.message, 'error');
    }
  },

  async loadPaymentHistory() {
    if (!API.isAuthenticated()) return;
    const tbody = document.getElementById('payment-history-tbody');
    const countBadge = document.getElementById('payment-ledger-count');
    if (!tbody) return;

    try {
      const res = await API.getPaymentHistory();
      const payments = res.payments || [];
      if (countBadge) countBadge.textContent = `${payments.length} Transaction${payments.length === 1 ? '' : 's'}`;

      if (payments.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:1.25rem;color:var(--gray-500);">No payment transactions recorded yet.</td></tr>';
        return;
      }

      tbody.innerHTML = payments.map(p => {
        const pd = p.payment_details || {};
        const isRefunded = p.payment_status.includes('Refund') || p.payment_status === 'Cancelled';
        const statusCls = isRefunded ? 'badge-danger' : 'badge-success';
        const refundNote = pd.refundRef ? `<div style="font-size:0.72rem;color:var(--success);margin-top:2px;">${pd.refundRef}: ₹${Number(pd.refundAmount || 0).toLocaleString('en-IN')}</div>` : '';

        return `
          <tr>
            <td><code style="font-weight:700;color:var(--primary);">${p.transaction_id}</code></td>
            <td><strong>${p.booking_ref}</strong></td>
            <td>
              <div style="font-weight:600;font-size:0.85rem;">${p.service_title}</div>
              <small style="color:var(--gray-500);">${p.service_type}</small>
            </td>
            <td><span class="badge badge-outline">${p.payment_method}</span></td>
            <td><strong style="color:var(--gray-900);">₹${Number(p.amount).toLocaleString('en-IN')}</strong></td>
            <td>
              <span class="badge ${statusCls}">${p.payment_status}</span>
              ${refundNote}
            </td>
            <td>
              <button class="btn btn-outline btn-sm" onclick="BookingHubController.viewPaymentReceipt('${p.transaction_id}')">🧾 Receipt</button>
            </td>
          </tr>
        `;
      }).join('');
    } catch (e) {
      console.warn('Payment ledger load skipped:', e.message);
    }
  },

  async viewPaymentReceipt(txnId) {
    try {
      const res = await API.getPaymentReceipt(txnId);
      if (res.receipt && window.PaymentGateway) {
        const r = res.receipt;
        PaymentGateway.lastReceipt = {
          transactionId: r.transaction_id,
          bookingRef: r.booking_ref,
          serviceTitle: r.service_title,
          providerName: r.provider_name,
          serviceType: r.service_type,
          amount: r.amount,
          balanceDue: r.balance_amount || 0,
          paymentMethod: r.payment_method,
          timestamp: r.created_at
        };
        PaymentGateway.lastTxnId = r.transaction_id;
        PaymentGateway.lastBookingRef = r.booking_ref;
        PaymentGateway.renderInvoiceReceipt(PaymentGateway.lastReceipt, r.transaction_id);
      }
    } catch (err) {
      App.showToast('Failed to load receipt: ' + err.message, 'error');
    }
  }
};

window.BookingHubController = BookingHubController;
