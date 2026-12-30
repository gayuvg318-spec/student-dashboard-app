const express = require("express");
const cors = require("cors");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
require("dotenv").config({ path: path.join(__dirname, ".env") });

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set to at least 32 bytes.");
  }

  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  console.warn("JWT_SECRET is not configured; using a temporary development secret. Tokens will expire when the server restarts.");
}

if (Buffer.byteLength(process.env.JWT_SECRET) < 32) {
  throw new Error("JWT_SECRET must be set to at least 32 bytes.");
}

const authRoutes = require("./routes/authRoutes");
const studentRoutes = require("./routes/studentRoutes");
const timetableRoutes = require("./routes/timetableRoutes");
const notesRoutes = require("./routes/notesRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const chatRoutes = require("./routes/chatRoutes");
const ragRoutes = require("./routes/ragRoutes");
const { initializeAuthStore } = require("./services/authStore");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Student REST API with Supabase is Running!");
});

app.use("/api/auth", authRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/timetables", timetableRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/rag", ragRoutes);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error("Unhandled API error:", error);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

initializeAuthStore()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Authentication initialization failed:", error);
    process.exit(1);
  });
