
from fastapi import FastAPI, UploadFile, File, HTTPException
from faster_whisper import WhisperModel
import tempfile
import os
import traceback

app = FastAPI(title="VoxScript Speech Service")

# Load Whisper model once at startup
model = WhisperModel(
    "base",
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

    temp_path = None

    try:
        # Validate uploaded file
        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="No audio filename provided"
            )

        if not file.content_type or not (
            file.content_type.startswith("audio/")
            or file.content_type == "application/octet-stream"
        ):
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported audio content type: {file.content_type}"
            )

        # Read uploaded audio
        data = await file.read()

        if not data:
            raise HTTPException(
                status_code=400,
                detail="Audio file is empty"
            )

        # Determine file extension
        suffix = os.path.splitext(file.filename)[1] or ".webm"

        # Save audio temporarily
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp:
            temp.write(data)
            temp_path = temp.name

        # Run Whisper transcription
        segments, info = model.transcribe(
            temp_path,
            task="transcribe",
            beam_size=1,
            vad_filter=True
        )

        # Consume transcription segments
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
        print("SPEECH TRANSCRIPTION ERROR:")
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {str(exc)}"
        )

    finally:
        # Remove temporary audio file
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)

        await file.close()
