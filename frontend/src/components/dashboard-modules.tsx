import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ClipboardCheck,
  FileText,
  LoaderCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { z } from "zod";
import {
  attendanceQuery,
  createAttendanceRecord,
  createSavedNote,
  createTimetableEntry,
  deleteAttendanceRecord,
  deleteSavedNote,
  deleteTimetableEntry,
  notesQuery,
  timetablesQuery,
  updateAttendanceRecord,
  type AttendanceRecord,
  type DashboardSection,
  type SavedNote,
  type TimetableEntry,
} from "@/lib/dashboard-data";

const timetableInputSchema = z.object({
  day: z.string().trim().min(1, "Enter a day.").max(40),
  time_slot: z.string().trim().min(1, "Enter a time slot.").max(80),
  subject: z.string().trim().min(1, "Enter a subject.").max(120),
  room: z.string().trim().min(1, "Enter a room.").max(80),
});

const noteInputSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(160),
  subject: z.string().trim().min(1, "Enter a subject.").max(120),
  content: z.string().trim().min(1, "Enter note content.").max(20000),
});

const attendanceInputSchema = z
  .object({
    student_name: z.string().trim().min(1, "Enter a student name.").max(120),
    subject: z.string().trim().min(1, "Enter a subject.").max(120),
    attended_classes: z.coerce.number().int().nonnegative(),
    total_classes: z.coerce.number().int().positive(),
  })
  .refine((value) => value.attended_classes <= value.total_classes, {
    message: "Attended classes cannot exceed total classes.",
    path: ["attended_classes"],
  });

function SectionHeader({
  icon,
  title,
  description,
  count,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  count: number;
}) {
  return (
    <div className="module-heading">
      <span className="module-icon">{icon}</span>
      <div>
        <h2>
          {title} <span>{count}</span>
        </h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function ModuleError({ message }: { message: string }) {
  return (
    <p className="module-error" role="alert">
      <AlertCircle size={16} />
      {message}
    </p>
  );
}

function DashboardModules({ section, isAdmin }: { section: DashboardSection; isAdmin: boolean }) {
  if (section === "timetable") return <TimetableSection isAdmin={isAdmin} />;
  if (section === "notes") return <NotesSection />;
  return <AttendanceSection isAdmin={isAdmin} />;
}

function TimetableSection({ isAdmin }: { isAdmin: boolean }) {
  const { data = [], isPending, isError, error, refetch, isFetching } = useQuery(timetablesQuery);
  const queryClient = useQueryClient();
  const [filterDay, setFilterDay] = useState("all");
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<TimetableEntry["id"] | null>(null);
  const week = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const days = [...new Set(data.map((entry) => entry.day))].sort((a, b) => {
    const position = (day: string) => {
      const index = week.indexOf(day.toLowerCase());
      return index < 0 ? week.length : index;
    };
    return position(a) - position(b) || a.localeCompare(b);
  });
  const groupedEntries = days
    .filter((day) => filterDay === "all" || day === filterDay)
    .map((day) => ({ day, entries: data.filter((entry) => entry.day === day) }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const result = timetableInputSchema.safeParse(values);
    if (!result.success) {
      setFormError(result.error.issues[0]?.message ?? "Check the timetable details and try again.");
      return;
    }
    setSaving(true);
    try {
      await createTimetableEntry(result.data);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: timetablesQuery.queryKey });
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "The timetable entry could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove(entry: TimetableEntry) {
    setActionError("");
    setDeleting(entry.id);
    try {
      await deleteTimetableEntry(entry.id);
      await queryClient.invalidateQueries({ queryKey: timetablesQuery.queryKey });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "The timetable entry could not be deleted.",
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section className="dashboard-module">
      <SectionHeader
        icon={<CalendarDays size={20} />}
        title="Timetable"
        description="Classes organized by day."
        count={data.length}
      />
      {isAdmin && (
        <form className="module-form" onSubmit={submit}>
          <label>
            Day
            <input name="day" placeholder="e.g. Monday" required maxLength={40} />
          </label>
          <label>
            Time slot
            <input name="time_slot" placeholder="e.g. 9:00–10:00" required maxLength={80} />
          </label>
          <label>
            Subject
            <input name="subject" placeholder="e.g. Mathematics" required maxLength={120} />
          </label>
          <label>
            Room
            <input name="room" placeholder="e.g. Room 204" required maxLength={80} />
          </label>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}Add class
          </button>
        </form>
      )}
      {formError && <ModuleError message={formError} />}
      {actionError && <ModuleError message={actionError} />}
      {isPending ? (
        <p className="module-state">Loading timetable…</p>
      ) : isError ? (
        <div className="module-state">
          <ModuleError
            message={error instanceof Error ? error.message : "The timetable could not be loaded."}
          />
          <button className="secondary-button" onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="module-toolbar">
            <label htmlFor="timetable-day-filter">Show day</label>
            <select
              id="timetable-day-filter"
              value={filterDay}
              onChange={(event) => setFilterDay(event.target.value)}
            >
              <option value="all">All days</option>
              {days.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>
          {groupedEntries.length ? (
            <div className="timetable-groups">
              {groupedEntries.map(({ day, entries }) => (
                <section className="timetable-day" key={day}>
                  <h3>{day}</h3>
                  <div className="timetable-list">
                    {entries.map((entry) => (
                      <article className="timetable-entry" key={entry.id}>
                        <time>{entry.time_slot}</time>
                        <strong>{entry.subject}</strong>
                        <span>{entry.room}</span>
                        {isAdmin && (
                          <button
                            className="icon-delete"
                            aria-label={`Delete ${entry.subject} on ${day}`}
                            disabled={deleting === entry.id}
                            onClick={() => void remove(entry)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <p className="module-state">No classes have been added yet.</p>
          )}
        </>
      )}
    </section>
  );
}

function NotesSection() {
  const { data = [], isPending, isError, error, refetch, isFetching } = useQuery(notesQuery);
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<SavedNote["id"] | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const result = noteInputSchema.safeParse(values);
    if (!result.success) {
      setFormError(result.error.issues[0]?.message ?? "Check the note details and try again.");
      return;
    }
    setSaving(true);
    try {
      await createSavedNote(result.data);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: notesQuery.queryKey });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The note could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(note: SavedNote) {
    setActionError("");
    setDeleting(note.id);
    try {
      await deleteSavedNote(note.id);
      await queryClient.invalidateQueries({ queryKey: notesQuery.queryKey });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The note could not be deleted.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section className="dashboard-module">
      <SectionHeader
        icon={<FileText size={20} />}
        title="Saved notes"
        description="Keep useful class notes together."
        count={data.length}
      />
      <form className="module-form note-form" onSubmit={submit}>
        <label>
          Title
          <input name="title" placeholder="Note title" required maxLength={160} />
        </label>
        <label>
          Subject
          <input name="subject" placeholder="Subject" required maxLength={120} />
        </label>
        <label className="wide-field">
          Content
          <textarea
            name="content"
            placeholder="Write your note…"
            required
            maxLength={20000}
            rows={3}
          />
        </label>
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}Save note
        </button>
      </form>
      {formError && <ModuleError message={formError} />}
      {actionError && <ModuleError message={actionError} />}
      {isPending ? (
        <p className="module-state">Loading notes…</p>
      ) : isError ? (
        <div className="module-state">
          <ModuleError
            message={error instanceof Error ? error.message : "Saved notes could not be loaded."}
          />
          <button className="secondary-button" onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </button>
        </div>
      ) : data.length ? (
        <div className="notes-grid">
          {data.map((note) => (
            <article className="saved-note-card" key={note.id}>
              <div className="saved-note-top">
                <span>{note.subject}</span>
                <button
                  className="icon-delete"
                  aria-label={`Delete note ${note.title}`}
                  disabled={deleting === note.id}
                  onClick={() => void remove(note)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <h3>{note.title}</h3>
              <p>{note.content}</p>
              <time dateTime={note.created_at}>
                {new Date(note.created_at).toLocaleDateString()}
              </time>
            </article>
          ))}
        </div>
      ) : (
        <p className="module-state">No notes saved yet. Add one above.</p>
      )}
    </section>
  );
}

function AttendanceSection({ isAdmin }: { isAdmin: boolean }) {
  const { data = [], isPending, isError, error, refetch, isFetching } = useQuery(attendanceQuery);
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<AttendanceRecord["id"] | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const result = attendanceInputSchema.safeParse(values);
    if (!result.success) {
      setFormError(
        result.error.issues[0]?.message ?? "Check the attendance details and try again.",
      );
      return;
    }
    setSaving(true);
    try {
      await createAttendanceRecord(result.data);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: attendanceQuery.queryKey });
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "The attendance record could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function update(record: AttendanceRecord, attendedClasses: number) {
    setActionError("");
    setBusyId(record.id);
    try {
      await updateAttendanceRecord({ ...record, attended_classes: attendedClasses });
      await queryClient.invalidateQueries({ queryKey: attendanceQuery.queryKey });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "The attendance record could not be updated.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remove(record: AttendanceRecord) {
    setActionError("");
    setBusyId(record.id);
    try {
      await deleteAttendanceRecord(record.id);
      await queryClient.invalidateQueries({ queryKey: attendanceQuery.queryKey });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "The attendance record could not be deleted.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="dashboard-module">
      <SectionHeader
        icon={<ClipboardCheck size={20} />}
        title="Attendance tracker"
        description="Monitor class participation at a glance."
        count={data.length}
      />
      {isAdmin && (
        <form className="module-form" onSubmit={submit}>
          <label>
            Student name
            <input name="student_name" placeholder="Student name" required maxLength={120} />
          </label>
          <label>
            Subject
            <input name="subject" placeholder="Subject" required maxLength={120} />
          </label>
          <label>
            Attended classes
            <input
              name="attended_classes"
              type="number"
              min={0}
              step={1}
              placeholder="0"
              required
            />
          </label>
          <label>
            Total classes
            <input name="total_classes" type="number" min={1} step={1} placeholder="1" required />
          </label>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}Add record
          </button>
        </form>
      )}
      {formError && <ModuleError message={formError} />}
      {actionError && <ModuleError message={actionError} />}
      {isPending ? (
        <p className="module-state">Loading attendance…</p>
      ) : isError ? (
        <div className="module-state">
          <ModuleError
            message={error instanceof Error ? error.message : "Attendance could not be loaded."}
          />
          <button className="secondary-button" onClick={() => void refetch()} disabled={isFetching}>
            Try again
          </button>
        </div>
      ) : data.length ? (
        <div className="attendance-list">
          {data.map((record) => {
            const percentage = Math.round((record.attended_classes / record.total_classes) * 100);
            const lowAttendance = percentage < 75;
            return (
              <article
                className={`attendance-record ${lowAttendance ? "low-attendance" : ""}`}
                key={record.id}
              >
                <div className="attendance-student">
                  <strong>{record.student_name}</strong>
                  <span>{record.subject}</span>
                </div>
                <div className="attendance-progress">
                  <div className="attendance-progress-track">
                    <span style={{ width: `${percentage}%` }} />
                  </div>
                  <span>
                    {record.attended_classes} / {record.total_classes} classes
                  </span>
                </div>
                <strong className={`attendance-badge ${lowAttendance ? "warning" : ""}`}>
                  {percentage}%
                </strong>
                {isAdmin && (
                  <div className="attendance-actions">
                    <button
                      className="secondary-button"
                      disabled={
                        busyId === record.id || record.attended_classes >= record.total_classes
                      }
                      onClick={() => void update(record, record.attended_classes + 1)}
                    >
                      <Check size={15} />
                      +1 Attended
                    </button>
                    <button
                      className="icon-delete"
                      aria-label={`Delete attendance for ${record.student_name}, ${record.subject}`}
                      disabled={busyId === record.id}
                      onClick={() => void remove(record)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
                {lowAttendance && <p className="attendance-warning">Low attendance — below 75%.</p>}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="module-state">No attendance records have been added yet.</p>
      )}
    </section>
  );
}

export { DashboardModules };
