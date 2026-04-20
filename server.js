/**
 * ============================================================
 * TRAIN TRACKER - Backend Server
 * ============================================================
 * This is the main Express server that powers the Train Tracker API.
 * It provides endpoints to:
 *   - Get train details by ID
 *   - Get live status (simulated real-time updates)
 *   - List all available trains
 *
 * HOW TO RUN:
 *   1. cd backend
 *   2. npm install
 *   3. node server.js
 *   Server starts at http://localhost:3001
 * ============================================================
 */

// ── Imports ──────────────────────────────────────────────────
const express = require("express");
const cors = require("cors");
const trainData = require("./data/trains.json"); // Mock data

const app = express();
const PORT = 3001;

// ── Middleware ────────────────────────────────────────────────
app.use(cors()); // Allow frontend (different port) to call this API
app.use(express.json()); // Parse incoming JSON request bodies

// ── Simulation State ──────────────────────────────────────────
// We keep a mutable copy of train data so we can simulate movement
let liveTrains = JSON.parse(JSON.stringify(trainData)); // Deep clone

/**
 * Simulate train movement every 10 seconds.
 * In a real app, this would be replaced by fetching from
 * NTES API or RapidAPI's Indian Railways endpoint.
 */
setInterval(() => {
  liveTrains.forEach((train) => {
    const now = new Date();
    const totalStops = train.route.length;

    // Move the train forward by incrementing currentStopIndex occasionally
    if (Math.random() > 0.7 && train.currentStopIndex < totalStops - 1) {
      train.currentStopIndex += 1;
      train.lastUpdated = now.toISOString();
      // Randomly add or reduce delay
      train.delayMinutes = Math.max(0, train.delayMinutes + Math.floor(Math.random() * 5 - 2));
    }

    // Update progress percentage between current and next station
    train.progressPercent = Math.min(100, (train.progressPercent || 0) + Math.floor(Math.random() * 8));
    if (train.progressPercent >= 100) train.progressPercent = 0;
  });
}, 10000);

// ── Helper ────────────────────────────────────────────────────
/**
 * Build a rich response object for a train.
 * Adds computed fields like currentStation, nextStation, status.
 */
function buildTrainResponse(train) {
  const idx = train.currentStopIndex;
  const route = train.route;

  const currentStation = route[idx];
  const nextStation = route[idx + 1] || null;
  const pastStations = route.slice(0, idx); // History of visited stations

  // Determine overall status
  let status = "ON TIME";
  if (train.delayMinutes > 0 && train.delayMinutes <= 15) status = "SLIGHTLY DELAYED";
  else if (train.delayMinutes > 15 && train.delayMinutes <= 60) status = "DELAYED";
  else if (train.delayMinutes > 60) status = "SEVERELY DELAYED";

  return {
    id: train.id,
    name: train.name,
    number: train.number,
    type: train.type,
    from: train.from,
    to: train.to,
    currentStation,
    nextStation,
    pastStations,
    delayMinutes: train.delayMinutes,
    status,
    progressPercent: train.progressPercent,
    lastUpdated: train.lastUpdated,
    route: train.route,
    coordinates: train.coordinates,
  };
}

// ── Routes ────────────────────────────────────────────────────

/**
 * GET /trains
 * Returns a list of all available trains (without full route details).
 * Used by the frontend to populate search suggestions.
 */
app.get("/trains", (req, res) => {
  const summary = liveTrains.map((t) => ({
    id: t.id,
    name: t.name,
    number: t.number,
    from: t.from,
    to: t.to,
    type: t.type,
  }));
  res.json({ success: true, data: summary });
});

/**
 * GET /train/:id
 * Returns full details for a single train by its ID or train number.
 *
 * Example: GET /train/12301  or  GET /train/rajdhani-express
 *
 * HOW TO REPLACE WITH REAL API:
 *   Replace the mock lookup below with a fetch() call to:
 *   https://indianrailways.info/api/traininfo.php?trainno=12301
 *   or RapidAPI: https://rapidapi.com/search/indian%20railways
 */
app.get("/train/:id", (req, res) => {
  const { id } = req.params;

  // Search by train number or by ID (case-insensitive)
  const train = liveTrains.find(
    (t) =>
      t.id === id ||
      t.number === id ||
      t.name.toLowerCase().includes(id.toLowerCase())
  );

  if (!train) {
    // 404 with helpful error message
    return res.status(404).json({
      success: false,
      error: `Train "${id}" not found. Try: 12301, 12951, 22691, or search by name.`,
    });
  }

  res.json({ success: true, data: buildTrainResponse(train) });
});

/**
 * GET /live-status?trainId=12301
 * Returns the real-time simulated position of a train.
 * Designed for polling — the frontend calls this every few seconds.
 *
 * HOW TO REPLACE WITH REAL API:
 *   POST to https://api.railwayapi.com/v2/live-station/
 *   with your API key and train number.
 */
app.get("/live-status", (req, res) => {
  const { trainId } = req.query;

  if (!trainId) {
    return res.status(400).json({
      success: false,
      error: "Please provide ?trainId=<number> in the query string.",
    });
  }

  const train = liveTrains.find(
    (t) => t.id === trainId || t.number === trainId
  );

  if (!train) {
    return res.status(404).json({
      success: false,
      error: `Train "${trainId}" not found.`,
    });
  }

  res.json({ success: true, data: buildTrainResponse(train) });
});

// ── 404 Handler ───────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Route not found." });
});

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚂 Train Tracker API running at http://localhost:${PORT}`);
  console.log(`   Endpoints:`);
  console.log(`   GET /trains          → List all trains`);
  console.log(`   GET /train/:id       → Get train by number or name`);
  console.log(`   GET /live-status     → Polled live updates\n`);
});
