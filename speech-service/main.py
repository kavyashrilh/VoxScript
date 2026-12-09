
from fastapi import FastAPI, UploadFile, File, HTTPException
from faster_whisper import WhisperModel
import tempfile
import os

app = FastAPI(title="VoxScript Speech Service")

# Load model once at startup
model = WhisperModel(
    "small",
    device="cpu",
    compute_type="int8"
)


@app.get("/")
def health():
    return {
        "success": True,
        "message": "VoxScript speech service is running"
    }


@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):

    if not file.content_type or not file.content_type.startswith("audio/"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid audio file"
        )

    suffix = os.path.splitext(
        file.filename or "recording.webm"
    )[1] or ".webm"

    temp_path = None

    try:
        data = await file.read()

        if not data:
            raise HTTPException(
                status_code=400,
                detail="Audio file is empty"
            )

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp:
            temp.write(data)
            temp_path = temp.name

        segments, info = model.transcribe(
            temp_path,
            task="transcribe",
            beam_size=5,
            vad_filter=True
        )

        transcript = " ".join(
            segment.text.strip()
            for segment in segments
        ).strip()

        return {
            "success": True,
            "transcription": transcript,
            "detected_language": info.language,
            "language_probability": info.language_probability,
            "task": "transcribe"
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {str(exc)}"
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
