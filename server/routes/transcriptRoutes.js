const express = require("express");
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const controller = require("../controllers/transcriptController");

const router = express.Router();
const upload = multer({
  dest: path.join(__dirname, "../uploads"),
  limits: { fileSize: 15 * 1024 * 1024 }
});

router.get("/", controller.getAll);
router.get("/:id", controller.getOne);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.delete("/:id", controller.remove);

router.post("/transcribe", upload.single("audio"), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ message: "Audio file is required" });

  try {
    const form = new FormData();
    form.append("file", fs.createReadStream(req.file.path), {
      filename: req.file.originalname || "recording.webm",
      contentType: req.file.mimetype || "audio/webm"
    });

    const response = await axios.post(
      `${process.env.SPEECH_SERVICE_URL}/transcribe`,
      form,
      { headers: form.getHeaders(), maxBodyLength: Infinity, timeout: 120000 }
    );
    res.json(response.data);
  } catch (err) {
    next(err);
  } finally {
    fs.promises.unlink(req.file.path).catch(() => {});
  }
});

module.exports = router;
