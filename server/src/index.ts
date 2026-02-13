import express from "express";
import cors from "cors";
import path from "path";

const app = express();
const PORT = parseInt(process.env.PORT || "3001", 10);

// CORS for local dev (Vite runs on 5173)
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
  })
);

app.use(express.json());

// ── Spin endpoint ─────────────────────────────────────────────
// Accepts a list of names, picks a random winner index.
// The client uses this index to align the wheel animation.
app.post("/api/spin", (req, res) => {
  const { names } = req.body as { names?: string[] };

  if (!names || !Array.isArray(names) || names.length === 0) {
    return res.status(400).json({ error: "Provide a non-empty names array." });
  }

  // Cryptographically fair index using Node's built-in crypto
  const crypto = require("crypto");
  const winnerIndex = crypto.randomInt(0, names.length);

  return res.json({ winnerIndex, winner: names[winnerIndex] });
});

// ── Serve built client in production ──────────────────────────
const clientBuildPath = path.join(__dirname, "../../client/dist");
app.use(express.static(clientBuildPath));

// SPA fallback – serve index.html for any non-API route
app.get("*", (_req, res) => {
  res.sendFile(path.join(clientBuildPath, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
