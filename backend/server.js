const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 3000;

// Middleware: Enable CORS for React & parse incoming JSON bodies
app.use(cors());
app.use(express.json());

// Temporary in-memory student records
let students = [
  { id: 1, name: "Arun", email: "arun@example.com", department: "CSE" },
  { id: 2, name: "Priya", email: "priya@example.com", department: "AI" },
  { id: 3, name: "Kumar", email: "kumar@example.com", department: "IT" }
];

// 4. Home route displaying server status
app.get("/", (req, res) => {
  res.send("Student Backend is Running on Port 3000!");
});

// 5. GET route to retrieve all students
app.get("/students", (req, res) => {
  res.json(students);
});

// 6 & 9. GET route to retrieve a student by ID (returns 404 if not found)
app.get("/students/:id", (req, res) => {
  const studentId = Number(req.params.id);
  const student = students.find((s) => s.id === studentId);

  if (!student) {
    return res.status(404).json({ message: "Student not found" });
  }

  res.json(student);
});

// 7 & 8. POST route to add a new student with validation
app.post("/students", (req, res) => {
  const { name, email, department } = req.body || {};

  if (
    typeof name !== "string" || !name.trim() ||
    typeof email !== "string" || !email.includes("@") ||
    typeof department !== "string" || !department.trim()
  ) {
    return res.status(400).json({
      message: "Valid name, email, and department are required"
    });
  }

  const newStudent = {
    id: students.length ? Math.max(...students.map((s) => s.id)) + 1 : 1,
    name: name.trim(),
    email: email.trim(),
    department: department.trim()
  };

  students.push(newStudent);

  res.status(201).json({
    message: "Student created successfully",
    student: newStudent
  });
});

// 3. Start server on port 3000
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});