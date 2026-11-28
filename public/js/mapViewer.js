// Map & Recommendations Viewer Controller
// Supports Leaflet interactive map with offline SVG fallback
const MapViewer = {
  mapInstance: null,
  markersLayer: null,
  routePolyline: null,
  currentDestination: 'Goa',

  init() {
    this.bindEvents();
  },

  bindEvents() {
    const destSelector = document.getElementById('map-destination-select');
    if (destSelector) {
      destSelector.addEventListener('change', (e) => {
        this.currentDestination = e.target.value;
        this.loadDestinationMapAndRecs(this.currentDestination);
      });
    }

    const recCategoryFilter = document.getElementById('rec-category-filter');
    if (recCategoryFilter) {
      recCategoryFilter.addEventListener('change', () => {
        this.filterRecommendations();
      });
    }
  },

  async loadDestinationMapAndRecs(destName = 'Paris') {
    this.currentDestination = destName;
    const destSelect = document.getElementById('map-destination-select');
    if (destSelect && destSelect.value !== destName) {
      destSelect.value = destName;
    }

    try {
      App.setLoading(true);
      const [routeData, recsData] = await Promise.all([
        API.getMapRoutes(destName).catch(() => null),
        API.getRecommendations(destName).catch(() => ({ recommendations: [] }))
      ]);

      this.renderMap(routeData, destName);
      this.allRecommendations = recsData.recommendations || [];
      this.renderRecommendations(this.allRecommendations);
    } catch (err) {
      console.error('Error loading map and recs:', err);
    } finally {
      App.setLoading(false);
    }
  },

  renderMap(routeData, destName) {
    const mapContainer = document.getElementById('map-container');
    if (!mapContainer) return;

    // Check if Leaflet (L) is available
    if (typeof L !== 'undefined' && routeData && routeData.destination) {
      try {
        if (!this.mapInstance) {
          this.mapInstance = L.map('map-container').setView(routeData.destination.center, routeData.destination.zoom || 13);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
          }).addTo(this.mapInstance);

          this.markersLayer = L.layerGroup().addTo(this.mapInstance);
        } else {
          this.markersLayer.clearLayers();
          if (this.routePolyline) {
            this.mapInstance.removeLayer(this.routePolyline);
          }
          this.mapInstance.setView(routeData.destination.center, routeData.destination.zoom || 13);
        }

        const waypoints = routeData.waypoints || [];
        const latLngs = [];

        waypoints.forEach((wp, i) => {
          if (wp.lat && wp.lng) {
            const marker = L.marker([wp.lat, wp.lng]).addTo(this.markersLayer);
            marker.bindPopup(`
              <div style="font-family:sans-serif;max-width:220px;">
                <strong style="color:#2563eb;font-size:1rem;">#${i + 1} ${wp.title}</strong>
                <p style="margin:4px 0;font-size:0.85rem;color:#4b5563;">${wp.description || ''}</p>
                <div style="font-size:0.8rem;color:#059669;font-weight:bold;">
                  Category: ${wp.category} | Est: ₹${Number(wp.estimated_cost).toLocaleString('en-IN')}
                </div>
              </div>
            `);
            latLngs.push([wp.lat, wp.lng]);
          }
        });

        // Draw connecting route polyline
        if (latLngs.length > 1) {
          this.routePolyline = L.polyline(latLngs, {
            color: '#2563eb',
            weight: 4,
            opacity: 0.8,
            dashArray: '8, 8'
          }).addTo(this.mapInstance);

          this.mapInstance.fitBounds(this.routePolyline.getBounds(), { padding: [40, 40] });
        }

        // Fix Leaflet sizing on container visibility
        setTimeout(() => {
          if (this.mapInstance) this.mapInstance.invalidateSize();
        }, 200);

        return;
      } catch (leafletErr) {
        console.warn('Leaflet render failed, falling back to SVG renderer:', leafletErr);
      }
    }

    // Offline / Fallback SVG Map Renderer
    this.renderSvgFallbackMap(routeData, destName);
  },

  renderSvgFallbackMap(routeData, destName) {
    const mapContainer = document.getElementById('map-container');
    if (!mapContainer) return;

    const waypoints = (routeData && routeData.waypoints) || [
      { title: 'Historic Central Landmark', category: 'Culture', estimated_cost: 20 },
      { title: 'Grand Observation Tower', category: 'Attraction', estimated_cost: 30 },
      { title: 'Artisan Food Square', category: 'Dining', estimated_cost: 25 },
      { title: 'Waterfront Promenade', category: 'Activity', estimated_cost: 15 }
    ];

    let svgPoints = '';
    let polylineCoords = [];
    const width = 800;
    const height = 450;

    waypoints.forEach((wp, idx) => {
      const x = 120 + (idx * 160) % (width - 240);
      const y = 80 + ((idx * 110) % (height - 160));
      polylineCoords.push(`${x},${y}`);

      svgPoints += `
        <g transform="translate(${x}, ${y})" style="cursor:pointer;" onclick="App.showToast('${wp.title}: Est ₹${wp.estimated_cost}', 'info')">
          <circle r="16" fill="#2563eb" stroke="#ffffff" stroke-width="3" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.2))" />
          <text text-anchor="middle" dy="5" fill="#ffffff" font-size="12" font-weight="bold">${idx + 1}</text>
          <rect x="-80" y="24" width="160" height="26" rx="6" fill="#1e293b" opacity="0.9" />
          <text text-anchor="middle" y="41" fill="#ffffff" font-size="11" font-weight="600">${wp.title.substring(0, 20)}</text>
        </g>
      `;
    });

    mapContainer.innerHTML = `
      <div style="position:relative;width:100%;height:100%;background:#f1f5f9;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center;">
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:100%;">
          <!-- Grid lines -->
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" stroke-width="1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
          
          <!-- Route Line -->
          <polyline points="${polylineCoords.join(' ')}" fill="none" stroke="#2563eb" stroke-width="4" stroke-dasharray="6,6" opacity="0.7"/>

          <!-- Points -->
          ${svgPoints}
        </svg>

        <div style="position:absolute;top:15px;left:15px;background:rgba(255,255,255,0.95);backdrop-filter:blur(6px);padding:8px 14px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.1);font-size:0.85rem;">
          <strong style="color:#1e293b;">🗺️ ${destName} Route & Landmarks</strong>
          <span style="display:block;font-size:0.75rem;color:#64748b;">${waypoints.length} stops linked along the journey</span>
        </div>
      </div>
    `;
  },

  focusCoordinates(lat, lng, title) {
    App.navigateTo('map-view');
    if (this.mapInstance) {
      this.mapInstance.setView([lat, lng], 15);
      App.showToast(`Centered map on: ${title}`, 'info');
    }
  },

  renderRecommendations(recs) {
    const container = document.getElementById('recommendations-grid');
    if (!container) return;

    if (!recs || recs.length === 0) {
      container.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:2rem;">No recommendations found for this destination.</p>';
      return;
    }

    let html = '';
    recs.forEach(r => {
      const catBadge = {
        Attraction: 'badge-primary',
        Culture: 'badge-secondary',
        Dining: 'badge-warning',
        Activity: 'badge-success',
        Nature: 'badge-secondary',
        Tip: 'badge-primary'
      }[r.category] || 'badge-primary';

      html += `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
              <span class="badge ${catBadge}">${r.category}</span>
              <span style="font-size:0.85rem;color:var(--accent);font-weight:700;">★ ${r.rating || 4.8}</span>
            </div>
            <h4 style="margin-bottom:0.4rem;font-size:1.1rem;">${r.title}</h4>
            <p style="font-size:0.88rem;color:var(--gray-600);margin-bottom:0.75rem;">${r.description || ''}</p>
          </div>

          <div style="border-top:1px solid var(--gray-200);padding-top:0.75rem;margin-top:0.5rem;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <span style="font-size:0.75rem;color:var(--gray-500);display:block;">Est. Cost</span>
              <strong style="color:var(--success);font-size:0.95rem;">${r.estimated_cost > 0 ? '₹' + Number(r.estimated_cost).toLocaleString('en-IN') : 'Free'}</strong>
            </div>
            ${r.lat && r.lng ? `<button class="btn btn-outline btn-sm" onclick="MapViewer.focusCoordinates(${r.lat}, ${r.lng}, '${r.title.replace(/'/g, "\\'")}')">View on Map</button>` : ''}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  },

  filterRecommendations() {
    const cat = document.getElementById('rec-category-filter').value;
    if (!this.allRecommendations) return;

    if (cat === 'All') {
      this.renderRecommendations(this.allRecommendations);
    } else {
      const filtered = this.allRecommendations.filter(r => r.category === cat);
      this.renderRecommendations(filtered);
    }
  }
};
