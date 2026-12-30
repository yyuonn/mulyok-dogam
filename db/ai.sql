-- Counts AI requests per Korean day. Holds no request or answer, only a hashed browser key or 'all'.
create table if not exists ai_usage (
  day date not null,
  who text not null,
  used integer not null check (used > 0),
  primary key (day, who)
);
