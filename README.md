# Defect Inspector — standalone version

This is a standalone rebuild of the Claude Artifact. It keeps the core workflow (multiple product photos, optional known-good reference photo, defect notes, normal/defective/unsure results, refresh, and local inspection history) and replaces Claude-only `window.claude` calls with a small Node.js backend and Gemini vision API.

## Requirements

- Node.js 20 or newer
- A Gemini API key from Google AI Studio: https://aistudio.google.com/app/apikey

## Setup (Windows)

1. Install Node.js 20+ from https://nodejs.org/ if it is not installed.
2. Extract this ZIP to a folder, for example `Desktop\\defect-inspector-standalone`.
3. Open that folder in File Explorer. Click the address bar, type `cmd`, and press Enter.
4. Run:

   ```bash
   npm install
   ```

5. Make a copy of `.env.example` and name the copy `.env` (make sure it is not `.env.txt`).
6. Open `.env` in Notepad and replace `your_api_key_here` with your Gemini API key. Do not share the key or put it in `public/index.html`.
7. Start the app:

   ```bash
   npm start
   ```

8. Open http://localhost:3000 in Chrome or Edge. Keep the terminal window open while using the app.

## Notes

- The browser sends images to the local backend; the backend sends them to the Gemini API. The API key stays on the server.
- The app stores inspection history (names, classifications, reasons, notes and dates) in the current browser's local storage. It does not save image files in history.
- API usage may incur charges or be subject to free-tier limits, model availability, and Google's terms. Check the current Google AI Studio pricing and quotas before use.
- AI image inspection is not a certified quality-control process. Use a human inspector for critical decisions.
- The server accepts up to 10 product images per inspection, JPG/PNG/WebP, 12 MB each.
