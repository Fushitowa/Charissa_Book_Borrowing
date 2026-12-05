create type public.borrow_request_status as enum (
  'pending',
  'approved',
  'rejected',
  'returned',
  'cancelled'
);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  author text not null,
  genre text not null,
  cover_theme text not null,
  cover_title text not null,
  cover_note text not null,
  total_copies integer not null default 1 check (total_copies >= 0),
  available_copies integer not null default 1
    check (available_copies >= 0 and available_copies <= total_copies),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.borrow_requests (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete restrict,
  borrower_id uuid not null references auth.users (id) on delete cascade,
  status public.borrow_request_status not null default 'pending',
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  due_at date
);

create index borrow_requests_borrower_requested_at_idx
  on public.borrow_requests (borrower_id, requested_at desc);

create unique index borrow_requests_one_active_copy_per_borrower_idx
  on public.borrow_requests (borrower_id, book_id)
  where status in ('pending', 'approved');

alter table public.books enable row level security;
alter table public.borrow_requests enable row level security;

create policy "Books are visible to everyone"
  on public.books for select
  to anon, authenticated
  using (true);

create policy "Borrowers can view their own requests"
  on public.borrow_requests for select
  to authenticated
  using ((select auth.uid()) = borrower_id);

revoke all on public.books from anon, authenticated;
revoke all on public.borrow_requests from anon, authenticated;
grant select on public.books to anon, authenticated;
grant select on public.borrow_requests to authenticated;

create or replace function public.request_book(p_book_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrower_id uuid := auth.uid();
  v_available_copies integer;
  v_request_id uuid;
begin
  if v_borrower_id is null then
    raise exception using errcode = '28000', message = 'Sign in before requesting a book.';
  end if;

  select b.available_copies
    into v_available_copies
    from public.books as b
    where b.id = p_book_id
    for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'This book could not be found.';
  end if;

  if v_available_copies < 1 then
    raise exception using errcode = 'P0001', message = 'This book is currently unavailable.';
  end if;

  if exists (
    select 1
      from public.borrow_requests as br
      where br.borrower_id = v_borrower_id
        and br.book_id = p_book_id
        and br.status in ('pending', 'approved')
  ) then
    raise exception using errcode = '23505', message = 'You already have an active request for this book.';
  end if;

  update public.books
    set available_copies = available_copies - 1,
        updated_at = now()
    where id = p_book_id;

  insert into public.borrow_requests (book_id, borrower_id)
    values (p_book_id, v_borrower_id)
    returning id into v_request_id;

  return v_request_id;
end;
$$;

create or replace function public.cancel_borrow_request(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borrower_id uuid := auth.uid();
  v_book_id uuid;
begin
  if v_borrower_id is null then
    raise exception using errcode = '28000', message = 'Sign in before cancelling a request.';
  end if;

  select br.book_id
    into v_book_id
    from public.borrow_requests as br
    where br.id = p_request_id
      and br.borrower_id = v_borrower_id
      and br.status = 'pending'
    for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'Only your pending requests can be cancelled.';
  end if;

  update public.borrow_requests
    set status = 'cancelled',
        updated_at = now()
    where id = p_request_id;

  update public.books
    set available_copies = least(available_copies + 1, total_copies),
        updated_at = now()
    where id = v_book_id;

  return true;
end;
$$;

revoke all on function public.request_book(uuid) from public, anon;
revoke all on function public.cancel_borrow_request(uuid) from public, anon;
grant execute on function public.request_book(uuid) to authenticated;
grant execute on function public.cancel_borrow_request(uuid) to authenticated;

insert into public.books (
  title,
  author,
  genre,
  cover_theme,
  cover_title,
  cover_note,
  total_copies,
  available_copies
)
values
  ('The Midnight Library', 'Matt Haig', 'Fiction', 'cover-moonlit', 'The Midnight Library', 'A novel', 3, 3),
  ('The Secret Garden', 'Frances Hodgson Burnett', 'Children''s Book', 'cover-garden', 'The Secret Garden', 'A timeless classic', 2, 2),
  ('The Ocean at the End of the Lane', 'Neil Gaiman', 'Fantasy', 'cover-sea', 'The Ocean at the End of the Lane', 'A novel', 2, 2),
  ('The Silent Patient', 'Alex Michaelides', 'Horror', 'cover-amber', 'The Silent Patient', 'A psychological thriller', 2, 2),
  ('The Little Prince', 'Antoine de Saint-Exupéry', 'Children''s Book', 'cover-violet', 'The Little Prince', 'A beloved story', 3, 3),
  ('Educated', 'Tara Westover', 'Non-Fiction', 'cover-sunrise', 'Educated', 'A memoir', 2, 2),
  ('Project Hail Mary', 'Andy Weir', 'Sci-Fi', 'cover-forest', 'Project Hail Mary', 'A novel', 2, 2),
  ('Book Lovers', 'Emily Henry', 'Romance', 'cover-sky', 'Book Lovers', 'A novel', 2, 2),
  ('Six of Crows', 'Leigh Bardugo', 'Fantasy', 'cover-violet', 'Six of Crows', 'A thrilling adventure', 2, 2),
  ('Good Omens', 'Terry Pratchett & Neil Gaiman', 'Fiction', 'cover-amber', 'Good Omens', 'The nice and accurate prophecies', 2, 2),
  ('A Brief History of Time', 'Stephen Hawking', 'Educational', 'cover-moonlit', 'A Brief History of Time', 'From the Big Bang to Black Holes', 2, 2),
  ('Hidden Figures', 'Margot Lee Shetterly', 'History', 'cover-sunrise', 'Hidden Figures', 'The American dream', 2, 2),
  ('The Hunger Games', 'Suzanne Collins', 'Action', 'cover-forest', 'The Hunger Games', 'A novel', 3, 3)
on conflict (title) do nothing;
