const express = require("express");
const { requireAuth } = require("../middleware/requireAuth");
const { createCompletion } = require("../services/groqClient");

const router = express.Router();

router.post("/", requireAuth, async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const history = req.body?.history ?? [];

  if (!message || message.length > 8000) {
    return res.status(400).json({ message: "A message between 1 and 8000 characters is required." });
  }
  if (
    !Array.isArray(history) ||
    history.length > 20 ||
    history.some(entry =>
      !entry ||
      !["user", "assistant"].includes(entry.role) ||
      typeof entry.content !== "string" ||
      entry.content.length > 4000,
    )
  ) {
    return res.status(400).json({ message: "Chat history is invalid or too long." });
  }

  try {
    const reply = await createCompletion([
      { role: "system", content: "You are StudentHub's AI assistant. Be helpful, concise, and honest when uncertain." },
      ...history.map(({ role, content }) => ({ role, content })),
      { role: "user", content: message },
    ]);
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(error.statusCode || 502).json({ message: error.message });
  }
});

module.exports = router;
