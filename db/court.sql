-- Trials that their owners chose to publish. Private context and diaries are never stored here;
-- evidence holds only the diary lines the owner picked and confirmed.
create table if not exists shared_trials (
  id uuid primary key default gen_random_uuid(),
  -- SHA-256 of a random key that only the owner's browser keeps
  owner_hash text not null,
  title text not null check (char_length(title) between 1 and 40),
  price bigint not null check (price between 1 and 9007199254740991),
  category text not null check (category in ('패션', '전자기기', '식비', '취미', '기타')),
  worry text not null check (char_length(worry) between 1 and 200),
  decision text check (decision in ('bought', 'skipped')),
  -- Set by the operator to keep a reported trial visible
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
-- [{ title, excerpt }], at most ten. The check is replaced on every run so that a new limit reaches an existing table.
alter table shared_trials add column if not exists evidence jsonb not null default '[]';
alter table shared_trials drop constraint if exists shared_trials_evidence_check;
alter table shared_trials add constraint shared_trials_evidence_check
  check (jsonb_typeof(evidence) = 'array' and jsonb_array_length(evidence) <= 10 and length(evidence::text) < 8000);
create index if not exists shared_trials_created_at on shared_trials (created_at desc);
create index if not exists shared_trials_owner on shared_trials (owner_hash, created_at desc);

-- One vote per browser. Votes disappear together with their trial.
create table if not exists shared_votes (
  trial_id uuid not null references shared_trials (id) on delete cascade,
  voter_hash text not null,
  vote text not null check (vote in ('buy', 'wait')),
  created_at timestamptz not null default now(),
  primary key (trial_id, voter_hash)
);
create index if not exists shared_votes_created_at on shared_votes (created_at desc);

create table if not exists shared_comments (
  id uuid primary key default gen_random_uuid(),
  trial_id uuid not null references shared_trials (id) on delete cascade,
  author_hash text not null,
  message text not null check (char_length(message) between 1 and 120),
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists shared_comments_trial on shared_comments (trial_id, created_at desc);
create index if not exists shared_comments_author on shared_comments (author_hash, created_at desc);
create index if not exists shared_comments_created_at on shared_comments (created_at desc);

-- A report points at a trial or at a comment, once per browser.
create table if not exists shared_reports (
  trial_id uuid references shared_trials (id) on delete cascade,
  comment_id uuid references shared_comments (id) on delete cascade,
  reporter_hash text not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(trial_id, comment_id) = 1),
  unique (trial_id, reporter_hash),
  unique (comment_id, reporter_hash)
);
create index if not exists shared_reports_reporter on shared_reports (reporter_hash, created_at desc);

-- Everything that three browsers reported and the operator has not cleared.
create or replace view shared_hidden as
  select t.id from shared_trials t
  where not t.reviewed and (select count(*) from shared_reports r where r.trial_id = t.id) >= 3
  union all
  select c.id from shared_comments c
  where not c.reviewed and (select count(*) from shared_reports r where r.comment_id = c.id) >= 3;
