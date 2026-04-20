/**
 * ============================================================
 * TRAIN PULSE — Frontend Application (app.js)
 * ============================================================
 *
 * This file handles:
 *  1. Search bar logic (input, suggestions, chip buttons)
 *  2. API calls to the backend (fetch train data)
 *  3. Rendering the train result card, stats, and timeline
 *  4. Leaflet.js map with route polyline and markers
 *  5. Real-time polling (auto-refresh every 10 seconds)
 *  6. Error handling and loading states
 *
 * HOW TO SWITCH TO REAL API:
 *   Change API_BASE below to point to your hosted backend.
 *   Replace mock endpoints with real NTES/RapidAPI calls in backend/server.js.
 * ============================================================
 */

// ── Configuration ─────────────────────────────────────────────
// Change this to your deployed backend URL when hosting
// Example: "https://train-tracker-api.onrender.com"
const API_BASE = "http://localhost:3001";

// How often to refresh live status (milliseconds)
const POLL_INTERVAL = 10000; // 10 seconds

// ── State ──────────────────────────────────────────────────────
let currentTrainId = null;   // ID of currently tracked train
let pollingTimer   = null;   // setInterval handle for live refresh
let leafletMap     = null;   // Leaflet map instance
let allTrains      = [];     // List of all trains (for search suggestions)
let trainMarker    = null;   // Moving train marker on map
let routePolyline  = null;   // Route line on map

// ── DOM References ─────────────────────────────────────────────
// We grab these once and reuse throughout the file
const searchInput   = document.getElementById("searchInput");
const searchBtn     = document.getElementById("searchBtn");
const suggestionsEl = document.getElementById("suggestions");
const loader        = document.getElementById("loader");
const errorBox      = document.getElementById("errorBox");
const errorMsg      = document.getElementById("errorMsg");
const resultPanel   = document.getElementById("resultPanel");

// ── Initialise ─────────────────────────────────────────────────
/**
 * Entry point — runs when page loads.
 * Fetches the list of trains so we can power search suggestions.
 */
async function init() {
  await loadAllTrains();
  setupEventListeners();
}

// ── Load Train List ────────────────────────────────────────────
/**
 * Fetches all trains from backend for autocomplete suggestions.
 * If backend is offline, gracefully handles the error.
 */
async function loadAllTrains() {
  try {
    const res  = await fetch(`${API_BASE}/trains`);
    const json = await res.json();
    if (json.success) allTrains = json.data;
  } catch (err) {
    // Backend might not be running — that's okay for now
    console.warn("Could not load train list:", err.message);
  }
}

// ── Event Listeners ────────────────────────────────────────────
function setupEventListeners() {

  // Search button click
  searchBtn.addEventListener("click", () => {
    const q = searchInput.value.trim();
    if (q) trackTrain(q);
  });

  // Enter key in search input
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const q = searchInput.value.trim();
      if (q) trackTrain(q);
      hideSuggestions();
    }
  });

  // Typing → show suggestions
  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    if (q.length < 2) { hideSuggestions(); return; }
    showSuggestions(q);
  });

  // Click away closes suggestions
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-bar") && !e.target.closest(".suggestions")) {
      hideSuggestions();
    }
  });

  // Quick chip buttons (pre-set popular trains)
  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      trackTrain(chip.dataset.id);
    });
  });
}

// ── Suggestions Logic ──────────────────────────────────────────
function showSuggestions(query) {
  // Filter trains that match the search query
  const matches = allTrains.filter(
    (t) =>
      t.number.includes(query) ||
      t.name.toLowerCase().includes(query) ||
      t.from.toLowerCase().includes(query) ||
      t.to.toLowerCase().includes(query)
  ).slice(0, 5); // Max 5 suggestions

  if (matches.length === 0) { hideSuggestions(); return; }

  // Build HTML for each suggestion
  suggestionsEl.innerHTML = matches
    .map(
      (t) => `
      <div class="suggestion-item" data-id="${t.number}">
        <span class="suggestion-name">${t.name}</span>
        <span class="suggestion-num">${t.number}</span>
      </div>`
    )
    .join("");

  // Click on a suggestion → track that train
  suggestionsEl.querySelectorAll(".suggestion-item").forEach((item) => {
    item.addEventListener("click", () => {
      searchInput.value = item.dataset.id;
      trackTrain(item.dataset.id);
      hideSuggestions();
    });
  });

  suggestionsEl.classList.remove("hidden");
}

function hideSuggestions() {
  suggestionsEl.classList.add("hidden");
}

// ── Track Train (Main Flow) ────────────────────────────────────
/**
 * Main function: called when user searches for a train.
 * 1. Shows loader
 * 2. Fetches data from backend
 * 3. Renders the result
 * 4. Starts polling for live updates
 */
async function trackTrain(id) {
  // Stop any existing polling
  stopPolling();
  currentTrainId = id;

  showLoader();
  hideError();
  hideResult();

  try {
    const data = await fetchTrain(id);
    hideLoader();
    renderTrain(data);
    showResult();
    // Start live polling
    startPolling(id);
  } catch (err) {
    hideLoader();
    showError(err.message);
  }
}

// ── API Calls ──────────────────────────────────────────────────
/**
 * Fetch train info from backend by ID or number.
 * Throws an error with a human-readable message if something goes wrong.
 */
async function fetchTrain(id) {
  let res;
  try {
    res = await fetch(`${API_BASE}/train/${encodeURIComponent(id)}`);
  } catch (networkErr) {
    throw new Error(
      "Cannot connect to the backend. Make sure the server is running on port 3001."
    );
  }

  const json = await res.json();

  if (!json.success) {
    throw new Error(json.error || "Train not found.");
  }

  return json.data;
}

/**
 * Fetch ONLY the live-status update (used by polling).
 * Returns null on failure so polling can silently retry.
 */
async function fetchLiveStatus(id) {
  try {
    const res  = await fetch(`${API_BASE}/live-status?trainId=${encodeURIComponent(id)}`);
    const json = await res.json();
    return json.success ? json.data : null;
  } catch {
    return null; // Network blip — silently ignore
  }
}

// ── Polling ────────────────────────────────────────────────────
function startPolling(id) {
  pollingTimer = setInterval(async () => {
    const data = await fetchLiveStatus(id);
    if (data) {
      renderTrain(data);
      flashLivePill();
    }
  }, POLL_INTERVAL);
}

function stopPolling() {
  if (pollingTimer) { clearInterval(pollingTimer); pollingTimer = null; }
}

/** Briefly animates the "live" indicator when data refreshes */
function flashLivePill() {
  const pill = document.querySelector(".live-pill");
  if (!pill) return;
  pill.style.background = "rgba(16,185,129,0.2)";
  setTimeout(() => { pill.style.background = ""; }, 600);
}

// ── Rendering ──────────────────────────────────────────────────
/**
 * Master render function.
 * Takes the train data object and updates ALL parts of the UI.
 */
function renderTrain(train) {
  renderHeader(train);
  renderStats(train);
  renderTimeline(train);
  renderHistory(train);
  renderMap(train);
}

// ── Render: Header Card ────────────────────────────────────────
function renderHeader(train) {
  document.getElementById("trainType").textContent    = train.type || "Express";
  document.getElementById("trainName").textContent    = train.name;
  document.getElementById("trainNumber").textContent  = `Train No. ${train.number}`;
  document.getElementById("fromStation").textContent  = train.from;
  document.getElementById("toStation").textContent    = train.to;

  // Status badge
  const badge = document.getElementById("statusBadge");
  badge.textContent = train.status;
  badge.className   = "status-badge";
  if (train.status === "ON TIME")          badge.classList.add("on-time");
  else if (train.status.includes("SEVERELY")) badge.classList.add("severe");
  else badge.classList.add("delayed");

  // Route progress bar
  const pct = Math.min(train.progressPercent || 0, 100);
  const bar = document.getElementById("routeProgress");
  bar.style.width = `${pct}%`;

  // Train emoji position on the track
  const emoji = document.querySelector(".route-train-emoji");
  if (emoji) emoji.style.left = `${pct}%`;
}

// ── Render: Stats Cards ────────────────────────────────────────
function renderStats(train) {
  // Current station
  const cs = train.currentStation;
  document.getElementById("currentStation").textContent = cs ? cs.name : "—";
  document.getElementById("currentCode").textContent    = cs ? `[${cs.code}]` : "";

  // Next station
  const ns = train.nextStation;
  document.getElementById("nextStation").textContent = ns ? ns.name : "Destination";
  document.getElementById("nextCode").textContent    = ns ? `[${ns.code}] Dep: ${ns.scheduledDeparture}` : "Final stop";

  // Delay
  const delay = train.delayMinutes;
  const delayEl = document.getElementById("delayValue");
  if (delay === 0) {
    delayEl.textContent = "On Time";
    delayEl.style.color = "var(--green)";
  } else {
    delayEl.textContent = `+${delay} min`;
    delayEl.style.color = delay > 30 ? "var(--red)" : "var(--orange)";
  }
  document.getElementById("delayNote").textContent = delay === 0 ? "Running on schedule" : "Behind schedule";

  // Last updated
  const d = new Date(train.lastUpdated);
  document.getElementById("lastUpdated").textContent = d.toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  });
}

// ── Render: Route Timeline ─────────────────────────────────────
function renderTimeline(train) {
  const container = document.getElementById("routeTimeline");
  const idx       = train.currentStopIndex;

  container.innerHTML = train.route
    .map((stop, i) => {
      // Determine stop state
      let cls = "timeline-stop";
      let tag = "";
      if (i < idx)       { cls += " visited"; }
      else if (i === idx) {
        cls += " current";
        tag = `<span class="stop-tag current-tag">● Here</span>`;
      } else if (i === idx + 1) {
        cls += " upcoming";
        tag = `<span class="stop-tag next-tag">→ Next</span>`;
      } else {
        cls += " upcoming";
      }

      // Distance info
      const dist = stop.distanceKm > 0 ? `${stop.distanceKm} km` : "Origin";

      return `
        <div class="${cls}">
          <div class="stop-main">
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span class="stop-name">${stop.name}</span>
              <span class="stop-code">${stop.code}</span>
              ${tag}
            </div>
            <span class="stop-dist">${dist}</span>
          </div>
          <div class="stop-times">
            <span>Arr: ${stop.scheduledArrival}</span>
            <span>Dep: ${stop.scheduledDeparture}</span>
          </div>
        </div>`;
    })
    .join("");
}

// ── Render: Past Stations History ─────────────────────────────
function renderHistory(train) {
  const container = document.getElementById("pastStations");

  if (!train.pastStations || train.pastStations.length === 0) {
    container.innerHTML = `<span class="no-history">Train hasn't departed yet, or no history available.</span>`;
    return;
  }

  container.innerHTML = train.pastStations
    .map(
      (s) =>
        `<div class="history-chip">
           <span class="hchip-check">✓</span>
           ${s.name} <span style="color:var(--slate); font-size:0.7rem">${s.code}</span>
         </div>`
    )
    .join("");
}

// ── Render: Leaflet Map ────────────────────────────────────────
/**
 * Draws the route on a map using Leaflet.js (free, no API key needed).
 * Shows: dotted route line, station markers, current position marker.
 *
 * HOW TO UPGRADE:
 *   Replace L.tileLayer URL with Google Maps or Mapbox for prettier tiles.
 *   Add real GPS coordinates from NTES for accurate train position.
 */
function renderMap(train) {
  const route = train.route;
  if (!route || route.length === 0) return;

  // Lat/lng array for the polyline
  const latlngs = route.map((s) => [s.lat, s.lng]);
  const currentStop = route[train.currentStopIndex];

  // ── Initialize map (only once) ──
  if (!leafletMap) {
    leafletMap = L.map("map", { zoomControl: true, scrollWheelZoom: false });

    // OpenStreetMap tiles — completely free, no API key
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(leafletMap);
  }

  // Remove old layers before re-drawing
  if (routePolyline) leafletMap.removeLayer(routePolyline);
  if (trainMarker)   leafletMap.removeLayer(trainMarker);

  // ── Draw route polyline ──
  routePolyline = L.polyline(latlngs, {
    color: "#f59e0b",
    weight: 3,
    opacity: 0.75,
    dashArray: "8 4",
  }).addTo(leafletMap);

  // ── Station dot markers ──
  route.forEach((stop, i) => {
    const isDone    = i < train.currentStopIndex;
    const isCurrent = i === train.currentStopIndex;

    const color = isCurrent ? "#f59e0b" : isDone ? "#10b981" : "#64748b";

    const icon = L.divIcon({
      className: "",
      html: `<div style="
        width:${isCurrent ? 14 : 10}px;
        height:${isCurrent ? 14 : 10}px;
        background:${color};
        border-radius:50%;
        border:2px solid #0d1b2a;
        ${isCurrent ? "box-shadow:0 0 0 4px rgba(245,158,11,0.3);" : ""}
      "></div>`,
      iconAnchor: [isCurrent ? 7 : 5, isCurrent ? 7 : 5],
    });

    L.marker([stop.lat, stop.lng], { icon })
      .addTo(leafletMap)
      .bindPopup(
        `<b>${stop.name}</b><br/>
         Code: ${stop.code}<br/>
         Arr: ${stop.scheduledArrival} | Dep: ${stop.scheduledDeparture}<br/>
         ${stop.distanceKm} km from origin`
      );
  });

  // ── Moving train marker ──
  const trainIcon = L.divIcon({
    className: "",
    html: `<div style="font-size:1.6rem; filter:drop-shadow(0 0 6px #f59e0b);">🚂</div>`,
    iconAnchor: [12, 12],
  });

  trainMarker = L.marker([currentStop.lat, currentStop.lng], { icon: trainIcon })
    .addTo(leafletMap)
    .bindPopup(`<b>${train.name}</b><br/>Currently at: ${currentStop.name}`)
    .openPopup();

  // ── Fit map to route ──
  leafletMap.fitBounds(routePolyline.getBounds(), { padding: [30, 30] });
}

// ── UI State Helpers ───────────────────────────────────────────
function showLoader()  { loader.classList.remove("hidden"); }
function hideLoader()  { loader.classList.add("hidden"); }
function showResult()  { resultPanel.classList.remove("hidden"); }
function hideResult()  { resultPanel.classList.add("hidden"); }

function showError(msg) {
  errorMsg.textContent = msg;
  errorBox.classList.remove("hidden");
}

function hideError() {
  errorBox.classList.add("hidden");
}

// ── Boot ───────────────────────────────────────────────────────
// Start the app once the page has loaded
document.addEventListener("DOMContentLoaded", init);
