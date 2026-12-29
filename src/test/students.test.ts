import { describe, expect, it, vi, afterEach } from 'vitest';
import { newStudentSchema, filterStudents, removeStudent, fetchStudents, type Student } from '../lib/students';
const students: Student[] = [
  { id: '1', name: 'Leanne Graham', email: 'leanne@example.com', username: 'Bret', city: 'Gwenborough', phone: '', company: '', source: 'api' },
  { id: '2', name: 'Zoe Baker', email: 'zoe@example.com', username: '', city: 'London', phone: '', company: '', source: 'local' },
];
afterEach(() => vi.unstubAllGlobals());
describe('Student management', () => {
  it('rejects an empty name', () => expect(newStudentSchema.safeParse({ name: '  ', email: 'a@example.com' }).success).toBe(false));
  it('rejects invalid email', () => expect(newStudentSchema.safeParse({ name: 'Anna', email: 'invalid' }).success).toBe(false));
  it('accepts and trims valid student fields', () => expect(newStudentSchema.parse({ name: ' Anna ', email: ' anna@example.com ' })).toEqual({ name: 'Anna', email: 'anna@example.com' }));
  it('searches names without case sensitivity', () => expect(filterStudents(students, 'LEANNE', 'all', 'az').map(s=>s.id)).toEqual(['1']));
  it('searches email and city', () => { expect(filterStudents(students, 'zoe@', 'all', 'az').map(s=>s.id)).toEqual(['2']); expect(filterStudents(students, 'gwenborough', 'all', 'az').map(s=>s.id)).toEqual(['1']); });
  it('shows added students only when selected', () => expect(filterStudents(students, '', 'local', 'az').map(s=>s.id)).toEqual(['2']));
  it('sorts in descending name order', () => expect(filterStudents(students, '', 'all', 'za').map(s=>s.id)).toEqual(['2','1']));
  it('deletes only the selected student', () => expect(removeStudent(students, '1').map(s=>s.id)).toEqual(['2']));
  it('returns a clear error when the API fails', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))); expect(await fetchStudents()).toEqual({ students: [], error: expect.stringContaining('try again') }); });
});
