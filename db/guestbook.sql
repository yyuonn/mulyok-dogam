-- The only table in the external database. Trials and diaries stay in each browser.
create table if not exists guestbook (
  id integer generated always as identity primary key,
  message text not null check (char_length(message) between 1 and 100),
  created_at timestamptz not null default now()
);
create index if not exists guestbook_created_at on guestbook (created_at desc);
