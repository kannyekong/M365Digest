# CloudTweak Academy Newsroom — Database Specification

## Product decisions

- Audience: every authenticated Academy account, including users with no course enrolment or payment.
- Default author: CloudTweak Editorial Team. An optional individual Academy/admin author can be attributed.
- Publishing: drafts, scheduled publication, published and archived states.
- Public Blog remains a separate publication and data model.
- Official Academy announcements continue to use the existing `academy_announcements` and notification delivery infrastructure.

## Scope of the foundation migration

Migration: `supabase/migrations/202612190001_academy_newsroom_foundation.sql`

The migration creates the following Newsroom-owned tables:

| Table | Responsibility |
|---|---|
| `academy_newsroom_categories` | Editorial categories and display ordering |
| `academy_newsroom_articles` | Article, student spotlight, learning resource and opportunity content |
| `academy_newsroom_tags` | Reusable editorial tags |
| `academy_newsroom_article_tags` | Many-to-many article/tag mapping |
| `academy_newsroom_bookmarks` | Per-user saved articles |
| `academy_newsroom_polls` | Poll questions, availability and result visibility |
| `academy_newsroom_poll_options` | Options belonging to a poll |
| `academy_newsroom_poll_votes` | One vote per authenticated user per poll |
| `academy_newsroom_events` | Webinars, workshops and Academy events |

The migration seeds six initial editorial categories: Technology & Innovation, Student Spotlight, Career & Opportunities, Learning Resources, Events & Webinars, and Community.

## Article lifecycle

- `draft`: saved by an administrator and never visible to students.
- `scheduled`: requires `scheduled_at`; not visible until a trusted scheduler publishes it.
- `published`: requires `published_at`; visible to authenticated users when `published_at <= now()`.
- `archived`: hidden from the student feed.

The article `content` field stores Tiptap JSON, not HTML. `excerpt` is the feed summary. `cover_image_url` stores the media URL. `author_label` defaults to CloudTweak Editorial Team; `author_user_id` optionally records an individual attribution.

The `audience_scope` column is constrained to `all` in this first release to encode the confirmed product decision. All authenticated accounts can read published content; anonymous visitors cannot.

## Poll rules

- Only published polls within their start/end window are readable and votable.
- Each authenticated user can submit one vote per poll.
- A composite foreign key ensures the selected option belongs to the selected poll.
- The database unique constraint on `(poll_id, user_id)` prevents duplicate votes even if the client submits more than once.
- Poll result visibility is controlled by `allow_results_before_vote`; the API/UI must enforce this when exposing aggregate results.

## Events

Events support webinar, workshop, live session, community and other types. Draft and scheduled events remain hidden. Published events are visible to authenticated accounts.

## Security model

- Row Level Security is enabled on every Newsroom table.
- Student-facing policies allow authenticated reads only for published and currently visible content.
- Bookmark reads/writes are restricted to `auth.uid()`.
- Poll votes are restricted to the signed-in user and active polls.
- No direct client write policies are provided for editorial content, categories, tags, poll configuration/options or events.
- Admin writes must go through server-side API routes that authenticate the user's Supabase session and apply the existing administrator allowlist before using the service-role client.
- Never expose the service-role key to browser code.

## Scheduling implementation requirement

The schema stores `scheduled_at`, but it does not publish records automatically by itself. A trusted scheduled job must be added before the scheduling UI is enabled. That job should:

1. Run on a short, defined interval.
2. Select only records with status `scheduled` and `scheduled_at <= now()`.
3. Update status to `published`, set `published_at` and preserve the scheduled timestamp for audit/history.
4. Process articles, polls and events idempotently.
5. Trigger existing notification delivery only for content types that explicitly require it.
6. Log failures and retry safely.

Do not present scheduled publishing as operational until that worker is implemented and tested.

## Announcement integration

The existing Academy announcement manager stores official announcements in `academy_announcements` and already handles recipient targeting and in-app/email delivery. The Newsroom should display those records through a read adapter/API. Do not copy announcements into `academy_newsroom_articles` and do not send a second notification for the same announcement.

## Suggested implementation order

1. Apply and verify this migration in Supabase.
2. Build read APIs and student Newsroom feed.
3. Build article detail and bookmark APIs.
4. Build admin article CRUD and Tiptap composer.
5. Add the trusted scheduled publishing worker.
6. Integrate existing announcements and notifications.
7. Add polls, events and engagement UI.
8. Test RLS with anonymous, authenticated non-enrolled, enrolled and admin accounts.
