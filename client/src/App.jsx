
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Mic,
  Square,
  Save,
  Search,
  Trash2,
  Pencil,
  FileText,
  Languages,
  Clock3,
  LoaderCircle,
  X,
  Radio
} from "lucide-react";
import api from "./api";

export default function App() {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [language, setLanguage] = useState("");
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("Untitled transcription");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const finalRef = useRef("");
  const recordingStartRef = useRef(0);

  // Load saved transcription history
  async function loadHistory(search = query) {
    try {
      const { data } = await api.get("/transcriptions", {
        params: { q: search }
      });

      setItems(data.transcriptions || []);
    } catch (e) {
      console.error("HISTORY ERROR:", e.response?.data || e.message);

      setError(
        e.response?.data?.message ||
        e.response?.data?.detail ||
        "Could not load history. Check the backend and database."
      );
    }
  }

  useEffect(() => {
    loadHistory("");
  }, []);

  // Send recorded audio to Node.js backend
  async function transcribeBlob(blob) {
    if (!blob || blob.size < 1000) {
      setError("Recording is too short. Please record again.");
      return;
    }

    const form = new FormData();

    // Node.js multer expects the field name "audio"
    form.append("audio", blob, "recording.webm");

    try {
      setBusy(true);
      setError("");
      setNotice("");

      const { data } = await api.post(
        "/transcriptions/transcribe",
        form,
        { timeout: 180000 }
      );

      console.log("TRANSCRIPTION RESPONSE:", data);

      if (data.transcription && data.transcription.trim()) {
        const result = data.transcription.trim();

        finalRef.current = result;
        setTranscript(result);

        setLanguage(
          data.language ||
          data.detected_language ||
          "Unknown"
        );

        setNotice("Transcription completed successfully.");
      } else {
        setError(
          "The speech service returned no text. Please try speaking clearly and recording again."
        );
      }
    } catch (e) {
      console.error(
        "TRANSCRIPTION ERROR:",
        e.response?.status,
        e.response?.data || e.message
      );

      setError(
        e.response?.data?.detail ||
        e.response?.data?.message ||
        e.message ||
        "Speech recognition failed. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  // Start microphone recording
  async function startRecording() {
    setError("");
    setNotice("");
    setTranscript("");
    setLanguage("");
    finalRef.current = "";
    chunksRef.current = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Microphone access requires HTTPS or localhost in a supported browser."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus"
      )
        ? "audio/webm;codecs=opus"
        : "";

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );

      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm"
        });

        // Stop microphone tracks
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        setRecording(false);

        // Transcribe the complete recording
        await transcribeBlob(audioBlob);
      };

      // Collect audio data while recording
      recorder.start();

      recordingStartRef.current = Date.now();
      setRecording(true);

    } catch (e) {
      console.error("MICROPHONE ERROR:", e);

      setError(
        e.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access in your browser."
          : "Could not start microphone: " + e.message
      );

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    }
  }

  // Stop recording
  function stopRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    } else {
      setRecording(false);
    }
  }

  // Save transcription to PostgreSQL
  async function saveTranscript() {
    if (!transcript.trim()) {
      setError("Record some speech before saving.");
      return;
    }

    try {
      setError("");

      await api.post("/transcriptions", {
        title: title.trim() || "Untitled transcription",
        content: transcript,
        language: language || "unknown",
        duration: Math.round(
          (Date.now() - recordingStartRef.current) / 1000
        )
      });

      setNotice("Transcription saved successfully.");

      setTranscript("");
      setTitle("Untitled transcription");
      setLanguage("");
      finalRef.current = "";

      await loadHistory("");
      setQuery("");

    } catch (e) {
      console.error("SAVE ERROR:", e.response?.data || e.message);

      setError(
        e.response?.data?.message ||
        e.response?.data?.detail ||
        "Could not save transcription."
      );
    }
  }

  // Delete a saved transcription
  async function deleteItem(id) {
    if (!window.confirm("Delete this transcription?")) {
      return;
    }

    try {
      await api.delete(`/transcriptions/${id}`);

      setNotice("Transcription deleted successfully.");

      await loadHistory();

    } catch (e) {
      console.error("DELETE ERROR:", e.response?.data || e.message);

      setError(
        e.response?.data?.message ||
        "Delete failed."
      );
    }
  }

  // Open an item for editing
  function openEdit(item) {
    setEditing(item.id);
    setEditTitle(item.title);
    setEditContent(item.content);
  }

  // Update a saved transcription
  async function saveEdit(id) {
    try {
      await api.put(`/transcriptions/${id}`, {
        title: editTitle,
        content: editContent
      });

      setEditing(null);
      setNotice("Changes saved successfully.");

      await loadHistory();

    } catch (e) {
      console.error("UPDATE ERROR:", e.response?.data || e.message);

      setError(
        e.response?.data?.message ||
        "Update failed."
      );
    }
  }

  return (
    <div className="app-shell">

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <AudioLines size={22} />
          </div>
          <span>voxscript</span>
        </div>

        <div className="side-label">WORKSPACE</div>

        <a className="nav-item active">
          <FileText size={17} />
          Transcriptions
        </a>

        <div className="side-note">
          <Radio size={16} />
          <span>Multilingual speech workspace</span>
        </div>

        <div className="sidebar-bottom">
          <span className="status-dot" />
          Speech workspace
        </div>
      </aside>

      <main className="main">

        <header className="topbar">
          <div>
            <div className="eyebrow">YOUR WORKSPACE</div>
            <h1>Transcriptions</h1>
          </div>

          <div className="top-pill">
            <span className="status-dot" />
            Speech workspace
          </div>
        </header>

        {error && (
          <div className="alert error">
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}

        {notice && (
          <div className="alert success">
            <span>{notice}</span>
            <button onClick={() => setNotice("")}>
              <X size={16} />
            </button>
          </div>
        )}

        <section className="hero-card">

          <div className="hero-copy">
            <div className="eyebrow light">VOICE TO TEXT</div>

            <h2>
              Ideas sound better
              <br />
              when they're captured.
            </h2>

            <p>
              Speak naturally in English, Hindi, or a mix of both.
              Your words become editable text.
            </p>

            <div className="language-tags">
              <span>
                <Languages size={13} />
                Multilingual
              </span>
              <span>English</span>
              <span>हिन्दी</span>
            </div>
          </div>

          <div className="record-panel">

            <div className={`mic-orb ${recording ? "is-recording" : ""}`}>
              <Mic size={30} />
            </div>

            <div className="record-status">
              {recording
                ? "Listening to you…"
                : busy
                ? "Processing audio…"
                : "Ready when you are"}
            </div>

            <div className="wave">
              {Array.from({ length: 25 }, (_, i) => (
                <i
                  key={i}
                  style={{ "--h": `${12 + ((i * 17) % 30)}px` }}
                />
              ))}
            </div>

            {!recording ? (
              <button
                className="record-btn"
                onClick={startRecording}
                disabled={busy}
              >
                <Mic size={17} />
                Start recording
              </button>
            ) : (
              <button
                className="record-btn stop"
                onClick={stopRecording}
              >
                <Square size={15} fill="currentColor" />
                Stop recording
              </button>
            )}

            <small>
              Allow microphone access when your browser asks.
            </small>

          </div>
        </section>

        <section className="content-grid">

          <div className="panel live-panel">

            <div className="panel-heading">
              <div>
                <div className="eyebrow">LIVE EDITOR</div>
                <h3>Transcript preview</h3>
              </div>

              <span className={`live-badge ${recording ? "on" : ""}`}>
                <span />
                {recording ? "LIVE" : "PREVIEW"}
              </span>
            </div>

            <label className="field-label">
              TRANSCRIPT TITLE
            </label>

            <input
              className="title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give this transcript a title"
            />

            <div className="transcript-box">
              {transcript ? (
                <p>{transcript}</p>
              ) : (
                <div className="empty-transcript">
                  <AudioLines size={25} />
                  <span>Your transcribed words will appear here.</span>
                  <small>
                    Start recording to begin.
                  </small>
                </div>
              )}
            </div>

            <div className="transcript-footer">
              <span>
                {language
                  ? `Detected: ${language}`
                  : "Language detection appears after transcription"}
              </span>

              <button
                className="primary-btn"
                onClick={saveTranscript}
                disabled={!transcript.trim() || recording || busy}
              >
                <Save size={16} />
                Save transcript
              </button>
            </div>

            {busy && (
              <div className="processing">
                <LoaderCircle size={14} className="spin" />
                Processing audio with speech recognition…
              </div>
            )}

          </div>

          <div className="panel tips-panel">

            <div className="eyebrow">QUICK GUIDE</div>
            <h3>Get a clear transcript</h3>

            <div className="tip">
              <span className="tip-icon">
                <Mic size={16} />
              </span>

              <div>
                <b>Speak naturally</b>
                <small>
                  Use your normal pace and pronunciation.
                </small>
              </div>
            </div>

            <div className="tip">
              <span className="tip-icon">
                <Languages size={16} />
              </span>

              <div>
                <b>Mix languages</b>
                <small>
                  Try sentences in Hindi and English.
                </small>
              </div>
            </div>

            <div className="tip">
              <span className="tip-icon">
                <Clock3 size={16} />
              </span>

              <div>
                <b>Allow processing time</b>
                <small>
                  CPU transcription may take a little while.
                </small>
              </div>
            </div>

            <div className="tip-note">
              Your complete recording is transcribed after you press Stop.
            </div>

          </div>
        </section>

        <section className="panel history-panel">

          <div className="history-head">
            <div>
              <div className="eyebrow">YOUR LIBRARY</div>

              <h3>
                Transcription history
                <span className="count">{items.length}</span>
              </h3>
            </div>

            <div className="search-box">
              <Search size={16} />

              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  loadHistory(e.target.value);
                }}
                placeholder="Search transcripts"
              />
            </div>
          </div>

          {items.length === 0 ? (
            <div className="history-empty">
              <FileText size={26} />
              <b>No transcriptions yet</b>
              <span>
                Your saved recordings will show up here.
              </span>
            </div>
          ) : (
            <div className="history-list">

              {items.map((item) => (
                <article className="history-item" key={item.id}>

                  <div className="file-icon">
                    <FileText size={19} />
                  </div>

                  <div className="history-info">

                    {editing === item.id ? (
                      <>
                        <input
                          className="edit-input"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                        />

                        <textarea
                          className="edit-area"
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                        />
                      </>
                    ) : (
                      <>
                        <b>{item.title}</b>

                        <p>{item.content}</p>

                        <small>
                          {new Date(item.created_at).toLocaleString()}
                          {" · "}
                          {item.language || "Unknown language"}
                        </small>
                      </>
                    )}

                  </div>

                  <div className="item-actions">

                    {editing === item.id ? (
                      <>
                        <button
                          title="Save changes"
                          onClick={() => saveEdit(item.id)}
                        >
                          <Save size={16} />
                        </button>

                        <button
                          title="Cancel"
                          onClick={() => setEditing(null)}
                        >
                          <X size={16} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          title="Edit"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          title="Delete"
                          onClick={() => deleteItem(item.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}

                  </div>

                </article>
              ))}

            </div>
          )}

        </section>

        <footer>
          VOXSCRIPT <span>·</span> SPEECH TO TEXT MVP
        </footer>

      </main>
    </div>
  );
}
