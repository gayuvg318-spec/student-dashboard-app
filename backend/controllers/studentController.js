const supabase = require("../supabaseClient");

exports.getStudents = async (req, res) => {
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .order("id", { ascending: true });

  if (error) return res.status(500).json({ message: error.message });
  res.status(200).json(data);
};

exports.getStudentById = async (req, res) => {
  const id = Number(req.params.id);
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return res.status(404).json({ message: "Student not found" });
  }
  res.status(200).json(data);
};

exports.createStudent = async (req, res) => {
  const { name, email, department, year } = req.body || {};

  if (!name?.trim() || !email?.includes("@") || !department?.trim() || !year) {
    return res.status(400).json({
      message: "Valid name, email, department, and year are required",
    });
  }

  const { data, error } = await supabase
    .from("students")
    .insert([{
      name: name.trim(),
      email: email.trim(),
      department: department.trim(),
      year: Number(year),
    }])
    .select()
    .single();

  if (error) return res.status(400).json({ message: error.message });
  res.status(201).json({ message: "Student created successfully", student: data });
};

exports.updateStudent = async (req, res) => {
  const id = Number(req.params.id);
  const { name, email, department, year } = req.body || {};

  if (!name?.trim() || !email?.includes("@") || !department?.trim() || !year) {
    return res.status(400).json({
      message: "Valid name, email, department, and year are required",
    });
  }

  const { data, error } = await supabase
    .from("students")
    .update({
      name: name.trim(),
      email: email.trim(),
      department: department.trim(),
      year: Number(year),
    })
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return res.status(404).json({ message: "Student not found" });
  }
  res.status(200).json({ message: "Student updated successfully", student: data });
};

exports.deleteStudent = async (req, res) => {
  const id = Number(req.params.id);
  const { data, error } = await supabase
    .from("students")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return res.status(404).json({ message: "Student not found" });
  }
  res.status(200).json({ message: "Student deleted successfully" });
};
