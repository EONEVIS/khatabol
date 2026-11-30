# KhataBol — Voice-First Wholesale Fish Auction Bookkeeper

**KhataBol** is a voice-first digital ledger designed for fast-paced wholesale fish auctions (such as Naigaon Fish Market, Sassoon Dock, and Bhaucha Dhakka). Built to capture rapid-fire floor calls without slowing down the auctioneer, it converts spoken lot bids into structured, auditable buyer ledgers in real time.

---

## Key Features

- **Multilingual Floor Support (`English`, `हिंदी`, `मराठी`):** Switch the UI and speech recognition locale seamlessly between English, Hindi, and Marathi, with built-in parsing for Indian English, Hinglish, Hindi, and Marathi numbers (1–100, compound phrases like *dedh sau* / *dhai hazaar*, and Devanagari digits).
- **Per-Lot Voice Capture & Audio Archiving:** Click **Start** to record a single lot call (recommended format: `[Fish Name] [Amount] [Buyer First & Last Name]`, e.g., *"Pomfret 20,000 Sanjay Kapoor"*) and **Stop** to save that entry along with its full spoken transcript and isolated audio playback clip.
- **Interactive 8-Step Walkthrough:** Built-in, localized onboarding guide covering Language Selection, Start Auction, Start/Stop Recording, Live Lot Ledger, Buyers' Totals, Past Auctions, Calendar & Recordings, and Generate Bill.
- **Live Lot Ledger & Inline Editing:** Real-time telemetry KPIs (Session Volume, Lots Recorded, Active Buyers, Auction Timer), column sorting, status badges (`Confirmed`, `Corrected`, `Needs Check`), inline row deletion, and quick-edit fish dropdowns with custom text support.
- **Buyers' Totals & Instant Exports:** Automated per-buyer tallying with expandable lot breakdowns, volume share bars, one-click clipboard summary copy, **Excel (`.XLS`)** export with full UTF-8 Devanagari support, and **PDF Report** print/export.
- **Past Auctions & Date-Wise Calendar Archive:** Stopping an auction archives the complete session independently under **Past Auctions** and **Calendar & Recordings**, allowing date-filtered audits, per-lot audio playback, row edits, and session deletion.
- **Dark & Light Mode UI:** High-contrast obsidian dark mode for low-glare floor use and a crisp light mode toggle.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Speech & Audio:** Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) + `MediaRecorder` API with optional Wispr Flow API integration and offline/browser fallback
- **Deployment:** Docker & Nginx (`Dockerfile` + `docker-compose.yml`)

---

## Quick Start (Docker — Recommended)

Ensure **Docker Desktop** is running, then run from the project root:

```bash
docker compose up --build -d
```

Open **`http://localhost:8080`** in Chrome or Edge.

To stop the container:

```bash
docker compose down
```

---

## Local Development (Without Docker)

```bash
npm install
npm run dev
```

Open the local Vite URL printed in your terminal (typically `http://localhost:5173`).

---

## Recommended Speaking Format

For highest parsing accuracy on the auction floor:

1. Select your preferred language (**English**, **हिंदी**, or **मराठी**) in the top header.
2. Click **Start Auction**.
3. Click **Start**, speak **`[Fish Name] [Amount] [Buyer First & Last Name]`** (for example: *"Pomfret 20,000 Sanjay Kapoor"*), and click **Stop**.