# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Local authentication setup

Configure `backend/.env` with `JWT_SECRET` (at least 32 bytes), `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, and `GROQ_API_KEY`. Keep these values backend-only;
do not use a `VITE_` prefix or expose any key in browser code.

Create the `public.users` table through Lovable/Supabase with `id`, `name`, `email`,
`password_hash`, and `role` columns; `email` must be unique and `role` must allow
`admin` and `student`. Do not add a hand-written Supabase migration to this repo.
If the users table is unavailable, authentication falls back to in-memory storage;
non-demo registrations in that mode are lost when the backend restarts.

Run the API and frontend in separate terminals:

```sh
npm install --prefix backend
npm --prefix backend start
npm run dev
```

For local development, the backend seeds `admin@student.local` / `Admin@123` and
`student@student.local` / `Student@123`. These known demo credentials are disabled
in production; never enable them on a public deployment.

The authenticated `/api/chat` and `/api/rag` endpoints use Groq. RAG uploads are
kept in backend memory and are removed when the backend restarts.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
