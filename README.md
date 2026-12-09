# VoxScript — multilingual speech-to-text MVP

A starter project with:
- React + Vite frontend
- Express + PostgreSQL backend
- Python FastAPI + Faster-Whisper speech service
- Transcription history with create, read, update and delete

## Prerequisites
- Node.js 20+ and npm
- Python 3.10+
- PostgreSQL database
- A working microphone

## 1. Configure PostgreSQL
Create a database, for example `voxscript`, then run `server/models/schema.sql`.

## 2. Configure backend
Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`.

```powershell
cd server
npm install
npm run dev
```
Backend: http://localhost:5000

## 3. Configure speech service
Open a second terminal:

```powershell
cd speech-service
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

The first run downloads the Whisper `base` model. This may take time and needs internet.
Speech API docs: http://localhost:8001/docs

For Linux/macOS, activate with `source venv/bin/activate`.

## 4. Run frontend
Open a third terminal:

```powershell
cd client
npm install
npm run dev
```
Open the Vite URL shown in the terminal (usually http://localhost:5173).

## How live transcription works in this MVP
The browser records audio in short intervals and sends each interval to FastAPI. Whisper is primarily a batch transcription model, so these are chunk-based updates, not native token-by-token streaming. Short chunks may be less accurate. For a more stable result, record the complete utterance and transcribe it when recording stops.

## Notes
- Browser microphone access requires localhost or HTTPS.
- PostgreSQL must be running and reachable.
- Keep `.env` files out of GitHub.
- This is an educational MVP, not a production-ready service. Add authentication, upload limits, rate limiting, stronger validation, logging and secure deployment settings before production.
