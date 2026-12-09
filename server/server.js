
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

// Allow local development and deployed frontend
const allowedOrigins = [
  "http://localhost:5173",
  "https://voxscript-le3n.onrender.com"
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests without an Origin header (e.g. health checks)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS: " + origin));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "1mb" }));

// API home
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "VoxScript API is running"
  });
});

// Database health check
app.get("/api/health", async (_req, res, next) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      success: true,
      database: "connected"
    });
  } catch (err) {
    next(err);
  }
});

// Transcription routes
app.use("/api/transcriptions", transcriptRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error("SERVER ERROR:", err);

  res.status(err.response?.status || 500).json({
    success: false,
    message:
      err.response?.data?.detail ||
      err.message ||
      "Internal server error"
  });
});

// Start server
const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`VoxScript API running on port ${port}`);
});
