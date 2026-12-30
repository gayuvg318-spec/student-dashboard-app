import { describe, expect, it, vi, afterEach } from 'vitest';
import { newStudentSchema, updateStudentSchema, filterStudents, fetchStudents, createStudent, updateStudent, deleteStudent, type Student } from '../lib/students';

const students: Student[] = [
  { id: 1, name: 'Leanne Graham', email: 'leanne@example.com', department: 'CSE', year: 2, source: 'api' },
  { id: 2, name: 'Zoe Baker', email: 'zoe@example.com', department: 'AI', year: 4, source: 'local' },
];
const newStudent = { name: 'Alex Morgan', email: 'alex@example.com', department: 'CSE', year: 1 };

afterEach(() => vi.unstubAllGlobals());

describe('Student management', () => {
  it('validates student fields and the supported year range', () => {
    expect(newStudentSchema.safeParse({ ...newStudent, name: '  ' }).success).toBe(false);
    expect(newStudentSchema.safeParse({ ...newStudent, email: 'invalid' }).success).toBe(false);
    expect(newStudentSchema.safeParse({ ...newStudent, year: 0 }).success).toBe(false);
    expect(newStudentSchema.safeParse({ ...newStudent, year: 5 }).success).toBe(false);
    expect(newStudentSchema.safeParse({ ...newStudent, year: 2.5 }).success).toBe(false);
    expect(updateStudentSchema.safeParse({ ...newStudent, year: 2024 }).success).toBe(true);
    expect(newStudentSchema.parse({ ...newStudent, name: ' Alex Morgan ', year: '3' })).toEqual({
      ...newStudent, name: 'Alex Morgan', year: 3,
    });
  });

  it('searches by name, email, and department without case sensitivity', () => {
    expect(filterStudents(students, 'LEANNE', 'all', 'az').map(s => s.id)).toEqual([1]);
    expect(filterStudents(students, 'zoe@', 'all', 'az').map(s => s.id)).toEqual([2]);
    expect(filterStudents(students, 'cse', 'all', 'az').map(s => s.id)).toEqual([1]);
  });

  it('shows session-added students only when selected and sorts by name', () => {
    expect(filterStudents(students, '', 'local', 'az').map(s => s.id)).toEqual([2]);
    expect(filterStudents(students, '', 'all', 'za').map(s => s.id)).toEqual([2, 1]);
  });

  it('loads students with year from the local Express API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { id: 9, name: 'Sam Lee', email: 'sam@example.com', department: 'IT', year: 3 },
        { id: 10, name: 'Taylor Reed', email: 'taylor@example.com', department: 'Math', year: 2024 },
      ],
    }));
    expect(await fetchStudents()).toEqual({
      students: [
        { id: 9, name: 'Sam Lee', email: 'sam@example.com', department: 'IT', year: 3, source: 'api' },
        { id: 10, name: 'Taylor Reed', email: 'taylor@example.com', department: 'Math', year: 2024, source: 'api' },
      ],
      error: null,
    });
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/api/students', expect.any(Object));
  });

  it('returns a clear error when loading students fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchStudents()).toEqual({ students: [], error: expect.stringContaining('try again') });
  });

  it('posts a student and returns the created backend record', async () => {
    const student = { id: 3, ...newStudent };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'created', student }) }));
    await expect(createStudent(newStudent)).resolves.toEqual({ ...student, source: 'local' });
    expect(fetch).toHaveBeenCalledTimes(1);
    const call = vi.mocked(fetch).mock.calls[0];
    expect(call).toBeDefined();
    if (!call) throw new Error('Expected the API request to be made.');
    const [url, options] = call;
    expect(url).toBe('http://localhost:3000/api/students');
    expect(options?.method).toBe('POST');
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(options?.headers).get('Authorization')).toBeNull();
    expect(options?.body).toBe(JSON.stringify(newStudent));
  });

  it('updates a student using PUT and the selected id', async () => {
    const student = { id: 7, ...newStudent, year: 4 };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'updated', student }) }));
    await expect(updateStudent(7, { ...newStudent, year: 4 })).resolves.toEqual({ ...student, source: 'api' });
    const call = vi.mocked(fetch).mock.calls[0];
    expect(call).toBeDefined();
    if (!call) throw new Error('Expected the API request to be made.');
    const [url, options] = call;
    expect(url).toBe('http://localhost:3000/api/students/7');
    expect(options?.method).toBe('PUT');
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json');
    expect(options?.body).toBe(JSON.stringify({ ...newStudent, year: 4 }));
  });

  it('deletes the selected student by id', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'deleted' }) }));
    await expect(deleteStudent(8)).resolves.toBeUndefined();
    const call = vi.mocked(fetch).mock.calls[0];
    expect(call).toBeDefined();
    if (!call) throw new Error('Expected the API request to be made.');
    const [url, options] = call;
    expect(url).toBe('http://localhost:3000/api/students/8');
    expect(options?.method).toBe('DELETE');
  });

  it('surfaces backend errors from create, update, and delete requests', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ message: 'Student not found' }) }));
    await expect(createStudent(newStudent)).rejects.toThrow('Student not found');
    await expect(updateStudent(8, newStudent)).rejects.toThrow('Student not found');
    await expect(deleteStudent(8)).rejects.toThrow('Student not found');
  });
});
