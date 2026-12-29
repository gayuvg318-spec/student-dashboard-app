import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';

const studentsEndpoint = 'http://localhost:3000/api/students';
const studentFieldsSchema = z.object({
  name: z.string().trim().min(1, 'Please enter a student name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().min(1, 'Please enter an email address.').email('Please enter a valid email address.').max(255),
  department: z.string().trim().min(1, 'Please enter a department.').max(100, 'Use 100 characters or fewer.'),
});
export const newStudentSchema = studentFieldsSchema.extend({
  year: z.coerce.number().int('Enter a whole-number year.').min(1, 'Year must be between 1 and 4.').max(4, 'Year must be between 1 and 4.'),
});
export const updateStudentSchema = studentFieldsSchema.extend({
  year: z.coerce.number().int('Enter a whole-number year.').min(1, 'Year must be a positive whole number.'),
});

const apiStudentSchema = z.object({
  id: z.number().int(),
  name: z.string().max(100),
  email: z.string().max(255),
  department: z.string().max(100),
  year: z.number().int().min(1),
});

const studentResponseSchema = z.object({
  student: apiStudentSchema,
});

export type Student = {
  id: number;
  name: string;
  email: string;
  department: string;
  year: number;
  source: 'api' | 'local';
};

export type NewStudent = z.infer<typeof newStudentSchema>;
export type StudentInput = z.infer<typeof updateStudentSchema>;

async function readApiResponse(response: Response): Promise<unknown> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(response.ok
      ? 'The server returned an invalid response.'
      : 'The student request failed. Please try again.');
  }

  if (!response.ok) {
    const message = z.object({ message: z.string() }).safeParse(body);
    throw new Error(message.success ? message.data.message : 'The student request failed. Please try again.');
  }

  return body;
}

async function saveStudent(method: 'POST' | 'PUT', student: StudentInput, id?: number): Promise<Student> {
  const response = await fetch(id === undefined ? studentsEndpoint : `${studentsEndpoint}/${id}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(student),
    signal: AbortSignal.timeout(12000),
  });
  const result = studentResponseSchema.safeParse(await readApiResponse(response));
  if (!result.success) throw new Error('The server returned an invalid student record.');

  return { ...result.data.student, source: method === 'POST' ? 'local' : 'api' };
}

export async function fetchStudents(): Promise<{ students: Student[]; error: string | null }> {
  try {
    const response = await fetch(studentsEndpoint, { signal: AbortSignal.timeout(12000) });
    const students = z.array(apiStudentSchema).max(500).parse(await readApiResponse(response));
    return { students: students.map(student => ({ ...student, source: 'api' })), error: null };
  } catch {
    return { students: [], error: 'We couldn’t load your students. Please check your connection and try again.' };
  }
}

export function createStudent(student: StudentInput): Promise<Student> {
  return saveStudent('POST', student);
}

export function updateStudent(id: number, student: StudentInput): Promise<Student> {
  return saveStudent('PUT', student, id);
}

export async function deleteStudent(id: number): Promise<void> {
  const response = await fetch(`${studentsEndpoint}/${id}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(12000),
  });
  await readApiResponse(response);
}

export const studentsQuery = queryOptions({ queryKey: ['students'], queryFn: fetchStudents, staleTime: 300000 });

export function filterStudents(students: Student[], query: string, source: string, sort: string) {
  const q = query.trim().toLowerCase().slice(0, 200);
  return students.filter(s => (source !== 'local' || s.source === 'local') && [s.name, s.email, s.department].some(v => v.toLowerCase().includes(q)))
    .sort((a,b) => sort === 'za' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name));
}

export function initials(name: string) { return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(n => n.charAt(0)).join('').toUpperCase(); }
