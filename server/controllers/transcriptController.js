const pool = require("../config/db");

exports.create = async (req, res, next) => {
  try {
    const { title, content, language, duration } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ message: "Transcript content is required" });
    }

    const result = await pool.query(
      `INSERT INTO transcriptions (title, content, language, duration)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [(title || "Untitled transcription").trim(), content.trim(),
       language || "unknown", Math.max(0, Number(duration) || 0)]
    );
    res.status(201).json({ success: true, transcription: result.rows[0] });
  } catch (err) { next(err); }
};

exports.getAll = async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim();
    const result = await pool.query(
      `SELECT * FROM transcriptions
       WHERE ($1 = '' OR title ILIKE '%' || $1 || '%' OR content ILIKE '%' || $1 || '%')
       ORDER BY created_at DESC`,
      [q]
    );
    res.json({ success: true, transcriptions: result.rows });
  } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT * FROM transcriptions WHERE id = $1", [req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Transcription not found" });
    res.json({ success: true, transcription: result.rows[0] });
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const { title, content } = req.body;
    if (title === undefined && content === undefined) {
      return res.status(400).json({ message: "Provide a title or content to update" });
    }
    const result = await pool.query(
      `UPDATE transcriptions
       SET title = COALESCE($1, title),
           content = COALESCE($2, content),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 RETURNING *`,
      [title === undefined ? null : String(title).trim(),
       content === undefined ? null : String(content).trim(), req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Transcription not found" });
    res.json({ success: true, transcription: result.rows[0] });
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const result = await pool.query(
      "DELETE FROM transcriptions WHERE id = $1 RETURNING id", [req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Transcription not found" });
    res.json({ success: true, message: "Transcription deleted" });
  } catch (err) { next(err); }
};
