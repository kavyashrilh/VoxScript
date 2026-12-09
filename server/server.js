require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const pool = require("./config/db");
const transcriptRoutes = require("./routes/transcriptRoutes");

const app = express();
const uploadDir = path.join(__dirname, "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.json({ success: true, message: "VoxScript API is running" }));
app.get("/api/health", async (_req, res, next) => {
  try {
    await pool.query("SELECT 1");
    res.json({ success: true, database: "connected" });
  } catch (err) { next(err); }
});
app.use("/api/transcriptions", transcriptRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.response?.status || 500).json({
    message: err.response?.data?.detail || err.message || "Internal server error"
  });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`VoxScript API running on port ${port}`));
