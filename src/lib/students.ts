import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';

const studentsEndpoint = 'http://localhost:3000/students';

export const newStudentSchema = z.object({
  name: z.string().trim().min(1, 'Please enter a student name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().min(1, 'Please enter an email address.').email('Please enter a valid email address.').max(255),
  department: z.string().trim().min(1, 'Please enter a department.').max(100, 'Use 100 characters or fewer.'),
});

const apiStudentSchema = z.object({
  id: z.number().int(),
  name: z.string().max(100),
  email: z.string().max(255),
  department: z.string().max(100),
});

const createStudentResponseSchema = z.object({
  student: apiStudentSchema,
});

export type Student = {
  id: number;
  name: string;
  email: string;
  department: string;
  source: 'api' | 'local';
};

export type NewStudent = z.infer<typeof newStudentSchema>;

export async function fetchStudents(): Promise<{ students: Student[]; error: string | null }> {
  try {
    const response = await fetch(studentsEndpoint, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Student API unavailable');
    const students = z.array(apiStudentSchema).max(500).parse(await response.json());
    return { students: students.map(student => ({ ...student, source: 'api' })), error: null };
  } catch {
    return { students: [], error: 'We couldn’t load your students. Please check your connection and try again.' };
  }
}

export async function createStudent(student: NewStudent): Promise<Student> {
  const response = await fetch(studentsEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(student),
    signal: AbortSignal.timeout(12000),
  });
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(response.ok
      ? 'The server returned an invalid student record.'
      : 'We couldn’t add this student. Please try again.');
  }

  if (!response.ok) {
    const message = z.object({ message: z.string() }).safeParse(body);
    throw new Error(message.success ? message.data.message : 'We couldn’t add this student. Please try again.');
  }

  const result = createStudentResponseSchema.safeParse(body);
  if (!result.success) throw new Error('The server returned an invalid student record.');

  return { ...result.data.student, source: 'local' };
}

export const studentsQuery = queryOptions({ queryKey: ['students'], queryFn: fetchStudents, staleTime: 300000 });

export function filterStudents(students: Student[], query: string, source: string, sort: string) {
  const q = query.trim().toLowerCase().slice(0, 200);
  return students.filter(s => (source !== 'local' || s.source === 'local') && [s.name, s.email, s.department].some(v => v.toLowerCase().includes(q)))
    .sort((a,b) => sort === 'za' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name));
}

export function removeStudent(students: Student[], id: number) { return students.filter(s => s.id !== id); }
export function initials(name: string) { return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(n => n.charAt(0)).join('').toUpperCase(); }
