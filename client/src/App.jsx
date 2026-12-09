import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Square, Save, Search, Trash2, Pencil, FileText, Languages, Clock3, LoaderCircle, Plus, X, Radio } from "lucide-react";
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
  const timerRef = useRef(null);
  const finalRef = useRef("");
  const recordingStartRef = useRef(0);

  async function loadHistory(search = query) {
    try {
      const { data } = await api.get("/transcriptions", { params: { q: search } });
      setItems(data.transcriptions || []);
    } catch (e) { setError(e.response?.data?.message || "Could not load history. Check the backend and database."); }
  }

  useEffect(() => { loadHistory(""); }, []);

  async function transcribeBlob(blob) {
    if (!blob || blob.size < 1000) return;
    const form = new FormData();
    form.append("audio", blob, "recording.webm");
    try {
      setBusy(true);
      const { data } = await api.post("/transcriptions/transcribe", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120000
      });
      if (data.transcription?.trim()) {
        finalRef.current = data.transcription.trim();
        setTranscript(finalRef.current);
        setLanguage(data.language || "");
      }
    } catch (e) {
      setError(e.response?.data?.message || "Speech recognition failed. Try again or check the speech service.");
    } finally { setBusy(false); }
  }

  async function startRecording() {
    setError(""); setNotice(""); setTranscript(""); finalRef.current = ""; chunksRef.current = [];
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone access requires localhost or HTTPS in a supported browser."); return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data?.size) chunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        await transcribeBlob(blob);
        stream.getTracks().forEach(track => track.stop());
        setRecording(false);
      };
      recorder.start(4000);
      recordingStartRef.current = Date.now();
      setRecording(true);
      // Chunk-based interim updates: each accumulated recording is re-transcribed.
      timerRef.current = setInterval(async () => {
        if (recorder.state === "recording" && chunksRef.current.length) {
          const blob = new Blob([...chunksRef.current], { type: recorder.mimeType || "audio/webm" });
          await transcribeBlob(blob);
        }
      }, 7000);
    } catch (e) {
      setError(e.name === "NotAllowedError" ? "Microphone permission was denied." : "Could not start microphone: " + e.message);
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    else setRecording(false);
    clearInterval(timerRef.current);
  }

  async function saveTranscript() {
    if (!transcript.trim()) { setError("Record some speech before saving."); return; }
    try {
      await api.post("/transcriptions", {
        title: title.trim() || "Untitled transcription",
        content: transcript,
        language: language || "unknown",
        duration: Math.round((Date.now() - recordingStartRef.current) / 1000)
      });
      setNotice("Transcription saved successfully.");
      setTranscript(""); setTitle("Untitled transcription"); setLanguage("");
      await loadHistory("");
    } catch (e) { setError(e.response?.data?.message || "Could not save transcription."); }
  }

  async function deleteItem(id) {
    if (!window.confirm("Delete this transcription?")) return;
    try { await api.delete(`/transcriptions/${id}`); setNotice("Transcription deleted."); await loadHistory(); }
    catch (e) { setError(e.response?.data?.message || "Delete failed."); }
  }

  function openEdit(item) {
    setEditing(item.id); setEditTitle(item.title); setEditContent(item.content);
  }

  async function saveEdit(id) {
    try {
      await api.put(`/transcriptions/${id}`, { title: editTitle, content: editContent });
      setEditing(null); setNotice("Changes saved."); await loadHistory();
    } catch (e) { setError(e.response?.data?.message || "Update failed."); }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><AudioLines size={22}/></div><span>voxscript</span></div>
      <div className="side-label">WORKSPACE</div>
      <a className="nav-item active"><FileText size={17}/> Transcriptions</a>
      <div className="side-note"><Radio size={16}/><span>Multilingual speech workspace</span></div>
      <div className="sidebar-bottom"><span className="status-dot"/> Local development mode</div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">YOUR WORKSPACE</div><h1>Transcriptions</h1></div>
        <div className="top-pill"><span className="status-dot"/> Speech workspace</div>
      </header>

      {error && <div className="alert error"><span>{error}</span><button onClick={() => setError("")}><X size={16}/></button></div>}
      {notice && <div className="alert success"><span>{notice}</span><button onClick={() => setNotice("")}><X size={16}/></button></div>}

      <section className="hero-card">
        <div className="hero-copy">
          <div className="eyebrow light">VOICE TO TEXT</div>
          <h2>Ideas sound better<br/>when they're captured.</h2>
          <p>Speak naturally in English, Hindi, or a mix of both. Your words become editable text.</p>
          <div className="language-tags"><span><Languages size={13}/> Multilingual</span><span>English</span><span>हिन्दी</span></div>
        </div>
        <div className="record-panel">
          <div className={`mic-orb ${recording ? "is-recording" : ""}`}><Mic size={30}/></div>
          <div className="record-status">{recording ? "Listening to you…" : busy ? "Processing audio…" : "Ready when you are"}</div>
          <div className="wave">{Array.from({length:25},(_,i)=><i key={i} style={{"--h": `${12 + ((i*17)%30)}px`}}/>)}</div>
          {!recording ? <button className="record-btn" onClick={startRecording} disabled={busy}><Mic size={17}/> Start recording</button> :
            <button className="record-btn stop" onClick={stopRecording}><Square size={15} fill="currentColor"/> Stop recording</button>}
          <small>Allow microphone access when your browser asks.</small>
        </div>
      </section>

      <section className="content-grid">
        <div className="panel live-panel">
          <div className="panel-heading"><div><div className="eyebrow">LIVE EDITOR</div><h3>Transcript preview</h3></div><span className={`live-badge ${recording ? "on" : ""}`}><span/> {recording ? "LIVE" : "PREVIEW"}</span></div>
          <label className="field-label">TRANSCRIPT TITLE</label>
          <input className="title-input" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Give this transcript a title"/>
          <div className="transcript-box">
            {transcript ? <p>{transcript}</p> : <div className="empty-transcript"><AudioLines size={25}/><span>Your transcribed words will appear here.</span><small>Start recording to begin.</small></div>}
          </div>
          <div className="transcript-footer">
            <span>{language ? `Detected: ${language}` : "Language detection appears after transcription"}</span>
            <button className="primary-btn" onClick={saveTranscript} disabled={!transcript.trim() || recording || busy}><Save size={16}/> Save transcript</button>
          </div>
          {busy && <div className="processing"><LoaderCircle size={14} className="spin"/> Processing audio with speech recognition…</div>}
        </div>

        <div className="panel tips-panel">
          <div className="eyebrow">QUICK GUIDE</div><h3>Get a clear transcript</h3>
          <div className="tip"><span className="tip-icon"><Mic size={16}/></span><div><b>Speak naturally</b><small>Use your normal pace and pronunciation.</small></div></div>
          <div className="tip"><span className="tip-icon"><Languages size={16}/></span><div><b>Mix languages</b><small>Try sentences in Hindi and English.</small></div></div>
          <div className="tip"><span className="tip-icon"><Clock3 size={16}/></span><div><b>Allow processing time</b><small>Local CPU transcription may take a little while.</small></div></div>
          <div className="tip-note">This MVP uses chunk-based updates. The final transcript is processed again when you stop recording.</div>
        </div>
      </section>

      <section className="panel history-panel">
        <div className="history-head"><div><div className="eyebrow">YOUR LIBRARY</div><h3>Transcription history <span className="count">{items.length}</span></h3></div>
          <div className="search-box"><Search size={16}/><input value={query} onChange={e=>{setQuery(e.target.value);loadHistory(e.target.value)}} placeholder="Search transcripts"/></div>
        </div>
        {items.length === 0 ? <div className="history-empty"><FileText size={26}/><b>No transcriptions yet</b><span>Your saved recordings will show up here.</span></div> :
          <div className="history-list">{items.map(item=><article className="history-item" key={item.id}>
            <div className="file-icon"><FileText size={19}/></div>
            <div className="history-info">
              {editing === item.id ? <><input className="edit-input" value={editTitle} onChange={e=>setEditTitle(e.target.value)} /><textarea className="edit-area" value={editContent} onChange={e=>setEditContent(e.target.value)}/></> :
                <><b>{item.title}</b><p>{item.content}</p><small>{new Date(item.created_at).toLocaleString()} · {item.language || "Unknown language"}</small></>}
            </div>
            <div className="item-actions">
              {editing === item.id ? <><button title="Save changes" onClick={()=>saveEdit(item.id)}><Save size={16}/></button><button title="Cancel" onClick={()=>setEditing(null)}><X size={16}/></button></> :
                <><button title="Edit" onClick={()=>openEdit(item)}><Pencil size={16}/></button><button title="Delete" onClick={()=>deleteItem(item.id)}><Trash2 size={16}/></button></>}
            </div>
          </article>)}</div>}
      </section>
      <footer>VOXSCRIPT <span>·</span> SPEECH TO TEXT MVP</footer>
    </main>
  </div>;
}
