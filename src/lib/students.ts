import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';

export const newStudentSchema = z.object({
  name: z.string().trim().min(1, 'Please enter a student name.').max(100, 'Use 100 characters or fewer.'),
  email: z.string().trim().min(1, 'Please enter an email address.').email('Please enter a valid email address.').max(255),
});
const apiStudentSchema = z.object({
  id: z.number().int(), name: z.string().max(100), email: z.string().max(255),
  username: z.string().max(100), phone: z.string().max(100),
  address: z.object({ city: z.string().max(100) }),
  company: z.object({ name: z.string().max(150) }),
});
export type Student = {
  id: string; name: string; email: string; username: string; phone: string;
  city: string; company: string; source: 'api' | 'local';
};
export async function fetchStudents(): Promise<{ students: Student[]; error: string | null }> {
  try {
    const response = await fetch('https://jsonplaceholder.typicode.com/users', { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Student API unavailable');
    const users = z.array(apiStudentSchema).max(500).parse(await response.json());
    return { students: users.map(u => ({ id: `api-${u.id}`, name: u.name, email: u.email, username: u.username, phone: u.phone, city: u.address.city, company: u.company.name, source: 'api' })), error: null };
  } catch {
    return { students: [], error: 'We couldn’t load your students. Please check your connection and try again.' };
  }
}
export const studentsQuery = queryOptions({ queryKey: ['students'], queryFn: fetchStudents, staleTime: 300000 });
export function filterStudents(students: Student[], query: string, source: string, sort: string) {
  const q = query.trim().toLowerCase().slice(0, 200);
  return students.filter(s => (source !== 'local' || s.source === 'local') && [s.name, s.email, s.username, s.city].some(v => v.toLowerCase().includes(q)))
    .sort((a,b) => sort === 'za' ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name));
}
export function removeStudent(students: Student[], id: string) { return students.filter(s => s.id !== id); }
export function initials(name: string) { return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(n => n.charAt(0)).join('').toUpperCase(); }
