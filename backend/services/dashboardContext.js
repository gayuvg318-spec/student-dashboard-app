const supabase = require("../supabaseClient");

async function fetchDashboardSummary() {
  if (!supabase) {
    throw Object.assign(new Error("The dashboard database is not configured."), { statusCode: 503 });
  }

  const tables = ["students", "timetables", "notes", "attendance"];
  const results = await Promise.all(tables.map(table => supabase.from(table).select("*")));
  const failed = results.find(result => result.error);
  if (failed) {
    console.error("Dashboard context lookup failed:", failed.error);
    throw Object.assign(new Error("Dashboard data is currently unavailable."), { statusCode: 503 });
  }

  const [students, timetables, notes, attendance] = results.map(result => result.data || []);
  const attendanceWithPercentages = attendance.map(record => ({
    ...record,
    attendance_percentage: record.total_classes > 0
      ? Math.round((record.attended_classes / record.total_classes) * 100)
      : null,
  }));

  return JSON.stringify({
    students,
    timetables,
    saved_notes: notes,
    attendance: attendanceWithPercentages,
  });
}

module.exports = { fetchDashboardSummary };
