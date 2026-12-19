-- CloudTweak Academy Newsroom foundation.
-- Editorial content is private to authenticated Academy accounts.
-- Administrative writes are performed by authenticated, allowlisted server APIs.

create extension if not exists pgcrypto;

create or replace function public.set_academy_newsroom_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.academy_newsroom_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_newsroom_categories_name_length check (char_length(trim(name)) between 2 and 80),
  constraint academy_newsroom_categories_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create table if not exists public.academy_newsroom_articles (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.academy_newsroom_categories(id) on delete set null,
  title text not null,
  slug text not null unique,
  excerpt text,
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  cover_image_url text,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'archived')),
  author_label text not null default 'CloudTweak Editorial Team',
  author_user_id uuid references auth.users(id) on delete set null,
  audience_scope text not null default 'all' check (audience_scope = 'all'),
  is_featured boolean not null default false,
  read_time_minutes integer not null default 1 check (read_time_minutes between 1 and 240),
  scheduled_at timestamptz,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_newsroom_articles_title_length check (char_length(trim(title)) between 3 and 180),
  constraint academy_newsroom_articles_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint academy_newsroom_articles_schedule_required check (status <> 'scheduled' or scheduled_at is not null),
  constraint academy_newsroom_articles_publish_date_required check (status <> 'published' or published_at is not null)
);

create index if not exists academy_newsroom_articles_feed_idx
  on public.academy_newsroom_articles (published_at desc, id)
  where status = 'published' and archived_at is null;
create index if not exists academy_newsroom_articles_category_idx
  on public.academy_newsroom_articles (category_id, published_at desc)
  where status = 'published' and archived_at is null;
create index if not exists academy_newsroom_articles_schedule_idx
  on public.academy_newsroom_articles (scheduled_at)
  where status = 'scheduled';

create table if not exists public.academy_newsroom_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now(),
  constraint academy_newsroom_tags_name_length check (char_length(trim(name)) between 2 and 50),
  constraint academy_newsroom_tags_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create table if not exists public.academy_newsroom_article_tags (
  article_id uuid not null references public.academy_newsroom_articles(id) on delete cascade,
  tag_id uuid not null references public.academy_newsroom_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (article_id, tag_id)
);

create table if not exists public.academy_newsroom_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  article_id uuid not null references public.academy_newsroom_articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, article_id)
);
create index if not exists academy_newsroom_bookmarks_user_idx
  on public.academy_newsroom_bookmarks (user_id, created_at desc);

create table if not exists public.academy_newsroom_polls (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  question text not null,
  description text,
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'closed', 'archived')),
  audience_scope text not null default 'all' check (audience_scope = 'all'),
  allow_results_before_vote boolean not null default false,
  scheduled_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_newsroom_polls_title_length check (char_length(trim(title)) between 3 and 150),
  constraint academy_newsroom_polls_question_length check (char_length(trim(question)) between 5 and 500),
  constraint academy_newsroom_polls_schedule_required check (status <> 'scheduled' or scheduled_at is not null),
  constraint academy_newsroom_polls_date_order check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists public.academy_newsroom_poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.academy_newsroom_polls(id) on delete cascade,
  label text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (poll_id, id),
  constraint academy_newsroom_poll_options_label_length check (char_length(trim(label)) between 1 and 160)
);
create index if not exists academy_newsroom_poll_options_order_idx
  on public.academy_newsroom_poll_options (poll_id, sort_order);

create table if not exists public.academy_newsroom_poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null,
  option_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint academy_newsroom_poll_votes_option_belongs_to_poll
    foreign key (poll_id, option_id)
    references public.academy_newsroom_poll_options(poll_id, id)
    on delete cascade,
  unique (poll_id, user_id)
);
create index if not exists academy_newsroom_poll_votes_poll_idx
  on public.academy_newsroom_poll_votes (poll_id, option_id);

create table if not exists public.academy_newsroom_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  summary text,
  description jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  cover_image_url text,
  event_type text not null default 'webinar'
    check (event_type in ('webinar', 'workshop', 'live_session', 'community', 'other')),
  status text not null default 'draft'
    check (status in ('draft', 'scheduled', 'published', 'cancelled', 'completed')),
  audience_scope text not null default 'all' check (audience_scope = 'all'),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location_label text,
  registration_url text,
  scheduled_at timestamptz,
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academy_newsroom_events_title_length check (char_length(trim(title)) between 3 and 180),
  constraint academy_newsroom_events_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint academy_newsroom_events_date_order check (ends_at is null or ends_at > starts_at),
  constraint academy_newsroom_events_schedule_required check (status <> 'scheduled' or scheduled_at is not null),
  constraint academy_newsroom_events_publish_date_required check (status <> 'published' or published_at is not null)
);
create index if not exists academy_newsroom_events_upcoming_idx
  on public.academy_newsroom_events (starts_at)
  where status = 'published';

-- Keep updated_at consistent for records edited through trusted server APIs.
drop trigger if exists set_academy_newsroom_categories_updated_at on public.academy_newsroom_categories;
create trigger set_academy_newsroom_categories_updated_at before update on public.academy_newsroom_categories
for each row execute function public.set_academy_newsroom_updated_at();

drop trigger if exists set_academy_newsroom_articles_updated_at on public.academy_newsroom_articles;
create trigger set_academy_newsroom_articles_updated_at before update on public.academy_newsroom_articles
for each row execute function public.set_academy_newsroom_updated_at();

drop trigger if exists set_academy_newsroom_polls_updated_at on public.academy_newsroom_polls;
create trigger set_academy_newsroom_polls_updated_at before update on public.academy_newsroom_polls
for each row execute function public.set_academy_newsroom_updated_at();

drop trigger if exists set_academy_newsroom_events_updated_at on public.academy_newsroom_events;
create trigger set_academy_newsroom_events_updated_at before update on public.academy_newsroom_events
for each row execute function public.set_academy_newsroom_updated_at();

-- Enable RLS on every Newsroom table.
alter table public.academy_newsroom_categories enable row level security;
alter table public.academy_newsroom_articles enable row level security;
alter table public.academy_newsroom_tags enable row level security;
alter table public.academy_newsroom_article_tags enable row level security;
alter table public.academy_newsroom_bookmarks enable row level security;
alter table public.academy_newsroom_polls enable row level security;
alter table public.academy_newsroom_poll_options enable row level security;
alter table public.academy_newsroom_poll_votes enable row level security;
alter table public.academy_newsroom_events enable row level security;

-- All authenticated Academy accounts can read active categories and published content.
drop policy if exists "Authenticated users read active newsroom categories" on public.academy_newsroom_categories;
create policy "Authenticated users read active newsroom categories"
  on public.academy_newsroom_categories for select to authenticated
  using (is_active = true);

drop policy if exists "Authenticated users read published newsroom articles" on public.academy_newsroom_articles;
create policy "Authenticated users read published newsroom articles"
  on public.academy_newsroom_articles for select to authenticated
  using (status = 'published' and published_at <= now() and archived_at is null and audience_scope = 'all');

drop policy if exists "Authenticated users read newsroom tags" on public.academy_newsroom_tags;
create policy "Authenticated users read newsroom tags"
  on public.academy_newsroom_tags for select to authenticated
  using (exists (
    select 1 from public.academy_newsroom_article_tags at
    join public.academy_newsroom_articles a on a.id = at.article_id
    where at.tag_id = academy_newsroom_tags.id
      and a.status = 'published' and a.published_at <= now()
      and a.archived_at is null and a.audience_scope = 'all'
  ));

drop policy if exists "Authenticated users read tags on published articles" on public.academy_newsroom_article_tags;
create policy "Authenticated users read tags on published articles"
  on public.academy_newsroom_article_tags for select to authenticated
  using (exists (
    select 1 from public.academy_newsroom_articles a
    where a.id = article_id and a.status = 'published'
      and a.published_at <= now() and a.archived_at is null
      and a.audience_scope = 'all'
  ));

-- Students can only read, create and remove their own bookmarks.
drop policy if exists "Users manage their own newsroom bookmarks" on public.academy_newsroom_bookmarks;
create policy "Users manage their own newsroom bookmarks"
  on public.academy_newsroom_bookmarks for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Polls and options are readable only while the poll is published and within its active window.
drop policy if exists "Authenticated users read active newsroom polls" on public.academy_newsroom_polls;
create policy "Authenticated users read active newsroom polls"
  on public.academy_newsroom_polls for select to authenticated
  using (
    status = 'published' and audience_scope = 'all'
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );

drop policy if exists "Authenticated users read options for active newsroom polls" on public.academy_newsroom_poll_options;
create policy "Authenticated users read options for active newsroom polls"
  on public.academy_newsroom_poll_options for select to authenticated
  using (exists (
    select 1 from public.academy_newsroom_polls p
    where p.id = poll_id and p.status = 'published' and p.audience_scope = 'all'
      and (p.starts_at is null or p.starts_at <= now())
      and (p.ends_at is null or p.ends_at > now())
  ));

drop policy if exists "Users read their own newsroom poll votes" on public.academy_newsroom_poll_votes;
create policy "Users read their own newsroom poll votes"
  on public.academy_newsroom_poll_votes for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users vote once in active newsroom polls" on public.academy_newsroom_poll_votes;
create policy "Users vote once in active newsroom polls"
  on public.academy_newsroom_poll_votes for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.academy_newsroom_polls p
      where p.id = poll_id and p.status = 'published' and p.audience_scope = 'all'
        and (p.starts_at is null or p.starts_at <= now())
        and (p.ends_at is null or p.ends_at > now())
    )
  );

-- Events are visible to all authenticated accounts only after publication.
drop policy if exists "Authenticated users read published newsroom events" on public.academy_newsroom_events;
create policy "Authenticated users read published newsroom events"
  on public.academy_newsroom_events for select to authenticated
  using (status = 'published' and published_at <= now() and audience_scope = 'all');

-- No direct client write policies are granted for editorial content, categories, tags,
-- poll configuration/options, or events. Admin APIs must authenticate and authorize admins
-- before using the service-role key. Service-role access bypasses RLS by design.

-- Seed the initial editorial taxonomy; administrators can manage it later through the CMS.
insert into public.academy_newsroom_categories (name, slug, description, sort_order)
values
  ('Technology & Innovation', 'technology-innovation', 'Microsoft, cloud, AI, cybersecurity and technology insights.', 10),
  ('Student Spotlight', 'student-spotlight', 'Student achievements, experiences and stories.', 20),
  ('Career & Opportunities', 'career-opportunities', 'Career opportunities, certifications and professional development.', 30),
  ('Learning Resources', 'learning-resources', 'Guides, tutorials and recommended learning materials.', 40),
  ('Events & Webinars', 'events-webinars', 'Academy events, webinars and learning sessions.', 50),
  ('Community', 'community', 'Polls and community-focused editorial content.', 60)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    sort_order = excluded.sort_order;

-- Explicit table privileges complement RLS policies for Supabase client roles.
grant select on public.academy_newsroom_categories to authenticated;
grant select on public.academy_newsroom_articles to authenticated;
grant select on public.academy_newsroom_tags to authenticated;
grant select on public.academy_newsroom_article_tags to authenticated;
grant select, insert, delete on public.academy_newsroom_bookmarks to authenticated;
grant select on public.academy_newsroom_polls to authenticated;
grant select on public.academy_newsroom_poll_options to authenticated;
grant select, insert on public.academy_newsroom_poll_votes to authenticated;
grant select on public.academy_newsroom_events to authenticated;
