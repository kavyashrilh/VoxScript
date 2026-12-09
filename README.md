# VoxScript – Multilingual Speech-to-Text Application

VoxScript is a web-based speech-to-text application that converts recorded audio into text using Faster-Whisper. It supports multilingual speech recognition and provides a workspace to manage saved transcriptions.

## Live Demo

**Application:** https://voxscript-le3n.onrender.com

**GitHub Repository:** https://github.com/kavyashrilh/VoxScript

## Features

- Record audio using the browser microphone.
- Convert recorded speech into text using Faster-Whisper.
- Multilingual speech recognition.
- Automatic language detection.
- Save transcriptions to PostgreSQL.
- View transcription history.
- Search saved transcriptions.
- Edit existing transcriptions.
- Delete transcriptions.
- Responsive web interface.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Speech Service | Python, FastAPI |
| Speech Recognition | Faster-Whisper |
| HTTP Client | Axios |
| Deployment | Render |

## Architecture

The application uses three main services:

1. **Frontend:** React records audio through the browser microphone and communicates with the backend.
2. **Backend:** Express receives audio uploads, forwards them to the Python speech service, and manages transcription CRUD operations.
3. **Speech Service:** FastAPI uses Faster-Whisper to recognize speech and return the transcription.

PostgreSQL stores the saved transcription records.

## Transcription Workflow

1. The user starts recording through the browser.
2. The browser captures audio.
3. When the user stops recording, the audio is uploaded to the Express backend.
4. Express forwards the audio to the FastAPI speech service.
5. Faster-Whisper processes the audio and detects the language.
6. The transcription is returned to the frontend.
7. The user can save and manage the transcription.

**Note:** This MVP performs transcription after recording stops. It does not provide native token-by-token live streaming.

## Local Setup

### Prerequisites

- Node.js 20 or later
- npm
- Python 3.10 or later
- PostgreSQL
- A working microphone

### 1. Clone the repository

```bash
git clone https://github.com/kavyashrilh/VoxScript.git
cd VoxScript
```

### 2. Configure the database

Create a PostgreSQL database and execute:

`server/models/schema.sql`

### 3. Configure the backend

Create `server/.env` using `server/.env.example`.

Configure:

```env
DATABASE_URL=your_postgresql_connection_string
SPEECH_SERVICE_URL=http://localhost:8001
CLIENT_ORIGIN=http://localhost:5173
```

Install dependencies and start the backend:

```bash
cd server
npm install
npm run dev
```

Backend URL: http://localhost:5000

### 4. Configure the speech service

Open another terminal:

```bash
cd speech-service
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

The first run downloads the Whisper model and may take some time.

API documentation: http://localhost:8001/docs

For Linux/macOS, activate the environment using:

```bash
source venv/bin/activate
```

### 5. Run the frontend

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL displayed in the terminal, usually:

http://localhost:5173

## Environment Variables

Configure the following variables in the appropriate service environments:

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection |
| SPEECH_SERVICE_URL | FastAPI service URL |
| CLIENT_ORIGIN | Allowed frontend origin |
| VITE_API_URL | Backend API URL used by Vite |

Never commit actual credentials, passwords, or secret environment values.

## Limitations

- Transcription happens after recording stops.
- Recognition accuracy can vary depending on audio quality, accents, and background noise.
- Multilingual and code-switched speech recognition may not always be perfect.
- The free hosting tier may have cold starts and processing delays.

## Future Improvements

- True real-time streaming transcription.
- Improved multilingual and code-switching accuracy.
- User authentication.
- Export transcriptions as TXT or PDF.
- Improved error handling and monitoring.

## Author

Developed as a speech-to-text application project.
