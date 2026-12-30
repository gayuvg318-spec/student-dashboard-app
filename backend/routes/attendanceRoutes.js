const express = require("express");
const { requireAuth, requireRole } = require("../middleware/requireAuth");
const {
  getAttendance,
  createAttendance,
  updateAttendance,
  deleteAttendance,
} = require("../controllers/dashboardController");

const router = express.Router();

router.get("/", requireAuth, getAttendance);
router.post("/", requireAuth, requireRole("admin"), createAttendance);
router.put("/:id", requireAuth, requireRole("admin"), updateAttendance);
router.delete("/:id", requireAuth, requireRole("admin"), deleteAttendance);

module.exports = router;
