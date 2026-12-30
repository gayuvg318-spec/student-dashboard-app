import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/lib/api";

const recordIdSchema = z.union([z.number().int(), z.string().min(1)]);

const timetableSchema = z.object({
  id: recordIdSchema,
  day: z.string(),
  time_slot: z.string(),
  subject: z.string(),
  room: z.string(),
});

const noteSchema = z.object({
  id: recordIdSchema,
  title: z.string(),
  subject: z.string(),
  content: z.string(),
  created_at: z.string(),
});

const attendanceSchema = z.object({
  id: recordIdSchema,
  student_name: z.string(),
  subject: z.string(),
  attended_classes: z.number().int().nonnegative(),
  total_classes: z.number().int().positive(),
});

export type TimetableEntry = z.infer<typeof timetableSchema>;
export type SavedNote = z.infer<typeof noteSchema>;
export type AttendanceRecord = z.infer<typeof attendanceSchema>;
export type DashboardSection = "students" | "timetable" | "notes" | "attendance";

export const timetablesQuery = queryOptions({
  queryKey: ["timetables"],
  queryFn: async () => z.array(timetableSchema).parse(await apiRequest("/timetables")),
});

export const notesQuery = queryOptions({
  queryKey: ["notes"],
  queryFn: async () => z.array(noteSchema).parse(await apiRequest("/notes")),
});

export const attendanceQuery = queryOptions({
  queryKey: ["attendance"],
  queryFn: async () => z.array(attendanceSchema).parse(await apiRequest("/attendance")),
});

export async function createTimetableEntry(
  entry: Omit<TimetableEntry, "id">,
): Promise<TimetableEntry> {
  return timetableSchema.parse(
    await apiRequest("/timetables", {
      method: "POST",
      body: JSON.stringify(entry),
    }),
  );
}

export async function deleteTimetableEntry(id: TimetableEntry["id"]): Promise<void> {
  await apiRequest(`/timetables/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function createSavedNote(
  note: Pick<SavedNote, "title" | "subject" | "content">,
): Promise<SavedNote> {
  return noteSchema.parse(
    await apiRequest("/notes", {
      method: "POST",
      body: JSON.stringify(note),
    }),
  );
}

export async function deleteSavedNote(id: SavedNote["id"]): Promise<void> {
  await apiRequest(`/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function createAttendanceRecord(
  record: Omit<AttendanceRecord, "id">,
): Promise<AttendanceRecord> {
  return attendanceSchema.parse(
    await apiRequest("/attendance", {
      method: "POST",
      body: JSON.stringify(record),
    }),
  );
}

export async function updateAttendanceRecord(record: AttendanceRecord): Promise<AttendanceRecord> {
  return attendanceSchema.parse(
    await apiRequest(`/attendance/${encodeURIComponent(record.id)}`, {
      method: "PUT",
      body: JSON.stringify({
        student_name: record.student_name,
        subject: record.subject,
        attended_classes: record.attended_classes,
        total_classes: record.total_classes,
      }),
    }),
  );
}

export async function deleteAttendanceRecord(id: AttendanceRecord["id"]): Promise<void> {
  await apiRequest(`/attendance/${encodeURIComponent(id)}`, { method: "DELETE" });
}
