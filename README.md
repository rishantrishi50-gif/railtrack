# 🚄 TrainPulse — Live Indian Train Tracker

A full-stack web app to track Indian trains in real time, built with **HTML/CSS/JS** (frontend) and **Node.js + Express** (backend). Uses mock data with clear upgrade paths to real APIs.

---

## 📁 Project Structure

```
train-tracker/
├── frontend/
│   ├── index.html      ← Main HTML page
│   ├── style.css       ← All styles (responsive, dark theme)
│   └── app.js          ← All JavaScript logic
│
├── backend/
│   ├── server.js       ← Express API server
│   ├── package.json    ← Node.js dependencies
│   └── data/
│       └── trains.json ← Mock train data (5 trains)
│
└── README.md
```

---

## 🚀 How to Run Locally (Step by Step)

### Prerequisites
- **Node.js** (v16+) → https://nodejs.org
- A code editor (VS Code recommended)
- A browser (Chrome/Firefox)

---

### Step 1 — Start the Backend

```bash
# 1. Open a terminal and go to the backend folder
cd train-tracker/backend

# 2. Install dependencies
npm install

# 3. Start the server
node server.js

# You should see:
# 🚂 Train Tracker API running at http://localhost:3001
```

> **Development tip:** Install `nodemon` for auto-restart on file changes:
> ```bash
> npm install -g nodemon
> nodemon server.js
> ```

---

### Step 2 — Open the Frontend

```bash
# Option A: Just open the file directly in your browser
open frontend/index.html      # macOS
start frontend/index.html     # Windows

# Option B: Use VS Code's Live Server extension
# Right-click index.html → "Open with Live Server"

# Option C: Use Python's built-in server
cd frontend
python3 -m http.server 8080
# Then visit http://localhost:8080
```

> **Important:** The backend must be running BEFORE you open the frontend.

---

### Step 3 — Try It Out

1. Open the frontend in your browser
2. Click a **Popular Train** chip (e.g. "12301 Howrah Rajdhani")
3. Watch the live map, route timeline, and stats update
4. The train position auto-refreshes every **10 seconds**

---

## 🔌 API Endpoints

| Method | Endpoint              | Description                          |
|--------|-----------------------|--------------------------------------|
| GET    | `/trains`             | List all trains (for search)         |
| GET    | `/train/:id`          | Get full details by train number/ID  |
| GET    | `/live-status?trainId=` | Polled live position update        |

### Example Requests

```bash
# Get all trains
curl http://localhost:3001/trains

# Get Howrah Rajdhani details
curl http://localhost:3001/train/12301

# Get live status
curl "http://localhost:3001/live-status?trainId=12301"
```

### Example Response (`/train/12301`)

```json
{
  "success": true,
  "data": {
    "id": "12301",
    "name": "Howrah Rajdhani Express",
    "number": "12301",
    "type": "Rajdhani",
    "from": "Howrah Junction",
    "to": "New Delhi",
    "currentStation": { "name": "Patna Junction", "code": "PNBE", ... },
    "nextStation": { "name": "Mughal Sarai Junction", "code": "MGS", ... },
    "delayMinutes": 12,
    "status": "SLIGHTLY DELAYED",
    "progressPercent": 45,
    "pastStations": [ ... ],
    "route": [ ... ]
  }
}
```

---

## 🌐 Integrate Real APIs (Upgrade Path)

### Option 1: RapidAPI Indian Railways

1. Sign up at https://rapidapi.com
2. Subscribe to "Indian Railways" API
3. Replace in `backend/server.js`:

```javascript
// BEFORE (mock data):
const train = liveTrains.find(t => t.number === id);

// AFTER (real API):
const response = await fetch(
  `https://indian-railway-irctc.p.rapidapi.com/api/trains-between-stations`,
  {
    headers: {
      "X-RapidAPI-Key": "YOUR_API_KEY_HERE",
      "X-RapidAPI-Host": "indian-railway-irctc.p.rapidapi.com"
    }
  }
);
const data = await response.json();
```

### Option 2: NTES (National Train Enquiry System)

- Official site: https://enquiry.indianrail.gov.in
- No public API key needed for basic queries
- Use their unofficial endpoint (research required as it changes):

```javascript
const res = await fetch(
  `https://etrain.info/api/pnr?trainno=${trainNumber}`
);
```

### Option 3: erail.in API

- Sign up at https://erail.in/rail/api
- Free tier available
- Provides live running status, PNR status, train schedule

---

## 📦 Deployment

### Deploy Frontend → GitHub Pages (Free)

```bash
# 1. Create a GitHub repo and push your code
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/train-tracker
git push -u origin main

# 2. In GitHub repo Settings → Pages
#    Source: Deploy from branch → main → /frontend folder
#    Your site will be at: https://YOUR_USERNAME.github.io/train-tracker
```

> **Update `API_BASE` in `app.js`** before deploying:
> ```javascript
> const API_BASE = "https://your-backend.onrender.com"; // Not localhost!
> ```

### Deploy Frontend → Vercel (Recommended)

```bash
# 1. Install Vercel CLI
npm install -g vercel

# 2. Deploy from frontend folder
cd frontend
vercel

# Follow prompts → your site goes live in ~60 seconds
# URL: https://train-tracker-xxx.vercel.app
```

---

### Deploy Backend → Render.com (Free Tier)

1. Push your code to GitHub
2. Go to https://render.com → New → **Web Service**
3. Connect your GitHub repo
4. Set:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Environment:** Node
5. Click **Deploy** — you'll get a URL like `https://train-api-xyz.onrender.com`

### Deploy Backend → Railway.app

```bash
# 1. Install Railway CLI
npm install -g railway

# 2. From backend folder
cd backend
railway login
railway init
railway up

# Your API will be live at a railway.app URL
```

---

## 🔧 Adding More Trains

Edit `backend/data/trains.json` and add a new entry following this format:

```json
{
  "id": "12345",
  "number": "12345",
  "name": "Your Train Name",
  "type": "Express",
  "from": "Origin City",
  "to": "Destination City",
  "currentStopIndex": 0,
  "delayMinutes": 0,
  "progressPercent": 0,
  "lastUpdated": "2026-04-20T00:00:00.000Z",
  "coordinates": { "lat": 28.6448, "lng": 77.2167 },
  "route": [
    {
      "name": "Origin Station",
      "code": "ORG",
      "scheduledArrival": "08:00",
      "scheduledDeparture": "08:00",
      "distanceKm": 0,
      "lat": 28.6448,
      "lng": 77.2167
    }
  ]
}
```

---

## 🐛 Troubleshooting

| Problem | Solution |
|---------|----------|
| "Cannot connect to backend" | Make sure `node server.js` is running in `/backend` |
| Map not loading | Check internet connection (Leaflet loads tiles from web) |
| Train not found | Use exact numbers: 12301, 12951, 22691, 12002, 12259 |
| CORS errors | Backend already has CORS enabled — restart the server |
| Port 3001 in use | Change `const PORT = 3001` in server.js to 3002 and update `API_BASE` in app.js |

---

## 🏗️ Tech Stack

| Layer     | Technology            | Why                              |
|-----------|-----------------------|----------------------------------|
| Frontend  | HTML + CSS + JS       | No build step, beginner-friendly |
| Map       | Leaflet.js            | Free, no API key, open-source    |
| Backend   | Node.js + Express     | Fast, minimal, JavaScript        |
| Data      | JSON file             | Simple, easy to replace          |
| Fonts     | Google Fonts          | Beautiful, free                  |

---

## 🛣️ Roadmap / Next Features

- [ ] PNR status checker
- [ ] Train between stations search
- [ ] SMS/Push notifications for delays
- [ ] Dark/light theme toggle
- [ ] Seat availability
- [ ] Google Maps integration
- [ ] PWA (works offline)

---

## 📄 License

MIT — free to use, modify, and distribute.
