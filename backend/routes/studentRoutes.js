const express = require("express");
const router = express.Router();
const {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
} = require("../controllers/studentController");
const { requireAuth, requireRole } = require("../middleware/requireAuth");

router.get("/", requireAuth, requireRole("admin", "student"), getStudents);
router.get("/:id", requireAuth, requireRole("admin", "student"), getStudentById);
router.post("/", requireAuth, requireRole("admin"), createStudent);
router.put("/:id", requireAuth, requireRole("admin"), updateStudent);
router.delete("/:id", requireAuth, requireRole("admin"), deleteStudent);

module.exports = router;
