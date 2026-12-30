const supabase = require("../supabaseClient");

function sendDatabaseError(res, error) {
  console.error("Dashboard data request failed:", error);
  return res.status(500).json({ message: "Dashboard data could not be saved or loaded." });
}

function hasDatabase(res) {
  if (supabase) return true;
  res.status(503).json({ message: "The dashboard database is not configured." });
  return false;
}

function validId(id) {
  return (typeof id === "string" && id.trim().length > 0) ||
    (typeof id === "number" && Number.isFinite(id) && id > 0);
}

function readTextFields(body, fields) {
  const record = {};
  for (const [field, maxLength] of Object.entries(fields)) {
    const value = body?.[field];
    if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) return null;
    record[field] = value.trim();
  }
  return record;
}

function validAttendance(body) {
  const fields = readTextFields(body, { student_name: 120, subject: 120 });
  const { attended_classes: attendedClasses, total_classes: totalClasses } = body || {};
  if (
    !fields ||
    !Number.isInteger(attendedClasses) ||
    !Number.isInteger(totalClasses) ||
    attendedClasses < 0 ||
    totalClasses < 1 ||
    attendedClasses > totalClasses
  ) return null;
  return { ...fields, attended_classes: attendedClasses, total_classes: totalClasses };
}

async function listRecords(res, table, orderBy, ascending = true) {
  if (!hasDatabase(res)) return;
  let query = supabase.from(table).select("*");
  if (orderBy) query = query.order(orderBy, { ascending });
  const { data, error } = await query;
  if (error) return sendDatabaseError(res, error);
  return res.status(200).json(data);
}

async function insertRecord(res, table, record) {
  if (!hasDatabase(res)) return;
  const { data, error } = await supabase.from(table).insert(record).select("*").single();
  if (error) return sendDatabaseError(res, error);
  return res.status(201).json(data);
}

async function deleteRecord(req, res, table) {
  if (!hasDatabase(res)) return;
  if (!validId(req.params.id)) return res.status(400).json({ message: "A valid record id is required." });
  const { data, error } = await supabase
    .from(table)
    .delete()
    .eq("id", req.params.id)
    .select("*")
    .single();
  if (error?.code === "PGRST116") return res.status(404).json({ message: "Record not found." });
  if (error) return sendDatabaseError(res, error);
  return res.status(200).json(data);
}

exports.getTimetables = (req, res) => listRecords(res, "timetables", "day");
exports.createTimetable = (req, res) => {
  const record = readTextFields(req.body, { day: 40, time_slot: 80, subject: 120, room: 80 });
  if (!record) return res.status(400).json({ message: "Day, time slot, subject, and room are required." });
  return insertRecord(res, "timetables", record);
};
exports.deleteTimetable = (req, res) => deleteRecord(req, res, "timetables");

exports.getNotes = (req, res) => listRecords(res, "notes", "created_at", false);
exports.createNote = (req, res) => {
  const record = readTextFields(req.body, { title: 160, subject: 120, content: 20000 });
  if (!record) return res.status(400).json({ message: "Title, subject, and content are required." });
  return insertRecord(res, "notes", { ...record, created_at: new Date().toISOString() });
};
exports.deleteNote = (req, res) => deleteRecord(req, res, "notes");

exports.getAttendance = (req, res) => listRecords(res, "attendance", "student_name");
exports.createAttendance = (req, res) => {
  const record = validAttendance(req.body);
  if (!record) {
    return res.status(400).json({
      message: "Provide a student, subject, and valid class counts; attended classes cannot exceed total classes.",
    });
  }
  return insertRecord(res, "attendance", record);
};
exports.updateAttendance = async (req, res) => {
  if (!hasDatabase(res)) return;
  if (!validId(req.params.id)) return res.status(400).json({ message: "A valid record id is required." });
  const record = validAttendance(req.body);
  if (!record) {
    return res.status(400).json({
      message: "Provide a student, subject, and valid class counts; attended classes cannot exceed total classes.",
    });
  }
  const { data, error } = await supabase
    .from("attendance")
    .update(record)
    .eq("id", req.params.id)
    .select("*")
    .single();
  if (error?.code === "PGRST116") return res.status(404).json({ message: "Attendance record not found." });
  if (error) return sendDatabaseError(res, error);
  return res.status(200).json(data);
};
exports.deleteAttendance = (req, res) => deleteRecord(req, res, "attendance");
