# Charissa Library

The borrower-facing React and TypeScript app uses Supabase for its public book catalog, sign-in, and borrow requests.

## Set up Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/migrations/20261205000000_create_library_schema.sql`](./supabase/migrations/20261205000000_create_library_schema.sql) once in the new project. It creates the catalog and borrow-request tables, enables row-level security, and seeds the sample books.
3. In the project root, copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and publishable/anon key from **Project Settings → API**. Never put a `service_role` key in a browser app.
4. Ensure Email/Password sign-in is enabled in **Authentication → Providers**. If email confirmation is on, borrowers must confirm their email before signing in.
5. Run `npm run dev` and create a borrower account from the page.

Books are readable without an account. Borrowers must sign in to create requests and can only view their own requests. A pending request reserves one copy and can be cancelled by its borrower. Staff approval, rejection, and return workflows are not part of this borrower-only page yet.
