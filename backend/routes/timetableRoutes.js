const express = require("express");
const { requireAuth, requireRole } = require("../middleware/requireAuth");
const { getTimetables, createTimetable, deleteTimetable } = require("../controllers/dashboardController");

const router = express.Router();

router.get("/", requireAuth, getTimetables);
router.post("/", requireAuth, requireRole("admin"), createTimetable);
router.delete("/:id", requireAuth, requireRole("admin"), deleteTimetable);

module.exports = router;
