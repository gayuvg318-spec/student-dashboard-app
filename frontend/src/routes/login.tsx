import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/contexts/use-auth';

const authResponseSchema = z.object({
  token: z.string().min(1),
  user: z.object({
    id: z.string(),
    name: z.string().min(1),
    email: z.string().email(),
    role: z.enum(['admin', 'student']),
  }),
});

export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Log in · Student Hub' }] }),
  component: LoginRegisterPage,
});

function LoginRegisterPage() {
  const navigate = useNavigate();
  const { session, ready, acceptSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && session) void navigate({ to: '/' });
  }, [ready, session, navigate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const response = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const result = authResponseSchema.safeParse(response);
      if (!result.success) throw new Error('The server returned an invalid login response.');

      acceptSession(result.data);
      await navigate({ to: '/' });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const isRegister = mode === 'register';
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-7 text-center">
          <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-indigo-50 text-xl font-semibold text-indigo-700">S</span>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{isRegister ? 'Create Account' : 'Log in'}</h1>
          <p className="mt-2 text-sm text-slate-600">Use your account to open the StudentHub dashboard.</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {isRegister && (
            <label className="block text-sm font-medium text-slate-700">
              Name
              <input
                required
                autoComplete="name"
                value={name}
                onChange={event => setName(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
          )}
          <label className="block text-sm font-medium text-slate-700">
            Email
            <input
              required
              type="email"
              autoComplete="email"
              placeholder="e.g. admin@student.local"
              value={email}
              onChange={event => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Password
            <input
              required
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={8}
              placeholder="Your password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={submitting || !ready}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Please wait…' : isRegister ? 'Create Account' : 'Log in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          {isRegister ? 'Already have an account?' : 'No account?'}{' '}
          <button
            type="button"
            className="font-semibold text-indigo-700 hover:underline"
            onClick={() => { setError(''); setMode(isRegister ? 'login' : 'register'); }}
          >
            {isRegister ? 'Log in' : 'Create one'}
          </button>
        </p>

        {import.meta.env.DEV && (
          <aside className="mt-6 rounded-lg bg-slate-50 p-4 text-xs leading-6 text-slate-600">
            <strong className="block text-slate-800">Local demo accounts</strong>
            <span>Admin: admin@student.local / Admin@123</span><br />
            <span>Student: student@student.local / Student@123</span>
          </aside>
        )}
      </section>
    </main>
  );
}
