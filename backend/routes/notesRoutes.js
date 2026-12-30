const express = require("express");
const { requireAuth, requireRole } = require("../middleware/requireAuth");
const { getNotes, createNote, deleteNote } = require("../controllers/dashboardController");

const router = express.Router();

router.get("/", requireAuth, getNotes);
router.post("/", requireAuth, requireRole("admin", "student"), createNote);
router.delete("/:id", requireAuth, requireRole("admin", "student"), deleteNote);

module.exports = router;
