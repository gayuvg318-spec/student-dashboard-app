import { describe, expect, it, vi, afterEach } from 'vitest';
import { newStudentSchema, filterStudents, removeStudent, fetchStudents, createStudent, type Student } from '../lib/students';
const students: Student[] = [
  { id: 1, name: 'Leanne Graham', email: 'leanne@example.com', department: 'CSE', source: 'api' },
  { id: 2, name: 'Zoe Baker', email: 'zoe@example.com', department: 'AI', source: 'local' },
];
afterEach(() => vi.unstubAllGlobals());
describe('Student management', () => {
  it('rejects an empty name or department', () => {
    expect(newStudentSchema.safeParse({ name: '  ', email: 'a@example.com', department: 'CSE' }).success).toBe(false);
    expect(newStudentSchema.safeParse({ name: 'Anna', email: 'a@example.com', department: ' ' }).success).toBe(false);
  });
  it('rejects invalid email', () => expect(newStudentSchema.safeParse({ name: 'Anna', email: 'invalid', department: 'CSE' }).success).toBe(false));
  it('accepts and trims valid student fields', () => expect(newStudentSchema.parse({ name: ' Anna ', email: ' anna@example.com ', department: ' CSE ' })).toEqual({ name: 'Anna', email: 'anna@example.com', department: 'CSE' }));
  it('searches names without case sensitivity', () => expect(filterStudents(students, 'LEANNE', 'all', 'az').map(s=>s.id)).toEqual([1]));
  it('searches email and department', () => { expect(filterStudents(students, 'zoe@', 'all', 'az').map(s=>s.id)).toEqual([2]); expect(filterStudents(students, 'cse', 'all', 'az').map(s=>s.id)).toEqual([1]); });
  it('shows added students only when selected', () => expect(filterStudents(students, '', 'local', 'az').map(s=>s.id)).toEqual([2]));
  it('sorts in descending name order', () => expect(filterStudents(students, '', 'all', 'za').map(s=>s.id)).toEqual([2,1]));
  it('deletes only the selected student', () => expect(removeStudent(students, 1).map(s=>s.id)).toEqual([2]));
  it('returns a clear error when the API fails', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))); expect(await fetchStudents()).toEqual({ students: [], error: expect.stringContaining('try again') }); });
  it('loads students from the local Express API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: 9, name: 'Sam Lee', email: 'sam@example.com', department: 'IT' }],
    }));
    expect(await fetchStudents()).toEqual({
      students: [{ id: 9, name: 'Sam Lee', email: 'sam@example.com', department: 'IT', source: 'api' }],
      error: null,
    });
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/students', expect.any(Object));
  });
  it('posts a student and returns the created backend record', async () => {
    const student = { id: 3, name: 'Alex Morgan', email: 'alex@example.com', department: 'CSE' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'created', student }) }));
    await expect(createStudent({ name: student.name, email: student.email, department: student.department }))
      .resolves.toEqual({ ...student, source: 'local' });
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: student.name, email: student.email, department: student.department }),
      signal: expect.any(AbortSignal),
    });
  });
  it('surfaces the backend error when student creation fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ message: 'Invalid student' }) }));
    await expect(createStudent({ name: 'Alex', email: 'alex@example.com', department: 'CSE' }))
      .rejects.toThrow('Invalid student');
  });
});
