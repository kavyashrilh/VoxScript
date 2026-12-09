
const express = require("express");
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

const controller = require("../controllers/transcriptController");

const router = express.Router();

const uploadDirectory = path.join(__dirname, "../uploads");

fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
  dest: uploadDirectory,
  limits: {
    fileSize: 15 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype.startsWith("audio/") ||
      file.mimetype === "application/octet-stream"
    ) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported audio file type."));
    }
  }
});

// Get all transcriptions
router.get("/", controller.getAll);

// Get one transcription
router.get("/:id", controller.getOne);

// Create transcription
router.post("/", controller.create);

// Update transcription
router.put("/:id", controller.update);

// Delete transcription
router.delete("/:id", controller.remove);

// Speech-to-text
router.post(
  "/transcribe",
  upload.single("audio"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Audio file is required."
      });
    }

    try {
      const speechServiceUrl = process.env.SPEECH_SERVICE_URL;

      if (!speechServiceUrl) {
        return res.status(500).json({
          success: false,
          message: "Speech service URL is not configured."
        });
      }

      console.log("Sending audio to speech service...");

      const form = new FormData();

      form.append("file", fs.createReadStream(req.file.path), {
        filename: req.file.originalname || "recording.webm",
        contentType: req.file.mimetype || "audio/webm"
      });

      const response = await axios.post(
        `${speechServiceUrl.replace(/\/$/, "")}/transcribe`,
        form,
        {
          headers: form.getHeaders(),
          maxBodyLength: Infinity,
          maxContentLength: Infinity,
          timeout: 600000
        }
      );

      console.log("Transcription completed successfully.");

      return res.status(200).json({
        success: true,
        transcription: response.data.transcription || "",
        language:
          response.data.language ||
          response.data.detected_language ||
          "unknown",
        language_probability:
          response.data.language_probability ?? null
      });

    } catch (err) {
      console.error("SPEECH SERVICE ERROR:", {
        message: err.message,
        code: err.code,
        status: err.response?.status,
        response: err.response?.data
      });

      let statusCode = 500;
      let errorMessage = "Speech transcription failed.";

      if (err.code === "ECONNABORTED") {
        statusCode = 504;
        errorMessage = "Speech transcription timed out. Please try a shorter recording.";
      } else if (err.response) {
        statusCode = err.response.status || 500;
        errorMessage =
          err.response.data?.detail ||
          err.response.data?.message ||
          err.message;
      } else {
        errorMessage = err.message || errorMessage;
      }

      return res.status(statusCode).json({
        success: false,
        message: errorMessage
      });

    } finally {
      if (req.file?.path) {
        try {
          await fs.promises.unlink(req.file.path);
        } catch (cleanupError) {
          console.error("Temporary audio cleanup failed:", cleanupError.message);
        }
      }
    }
  }
);

module.exports = router;
