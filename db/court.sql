-- Trials that their owners chose to publish. Private context, evidence and diaries are never stored here.
create table if not exists shared_trials (
  id uuid primary key default gen_random_uuid(),
  -- SHA-256 of a random key that only the owner's browser keeps
  owner_hash text not null,
  title text not null check (char_length(title) between 1 and 40),
  price bigint not null check (price between 1 and 9007199254740991),
  category text not null check (category in ('패션', '전자기기', '식비', '취미', '기타')),
  worry text not null check (char_length(worry) between 1 and 200),
  decision text check (decision in ('bought', 'skipped')),
  created_at timestamptz not null default now()
);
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
