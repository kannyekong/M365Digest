import type { APIRoute } from "astro";
import { createClient } from "@supabase/supabase-js";

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

// Authenticate the bearer token and verify the configured admin email allowlist before using service-role access.
async function getAdmin(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return { error: "Authentication is required.", status: 401 as const };
  const url = import.meta.env.SUPABASE_URL;
  const key = import.meta.env.SUPABASE_SERVICE_ROLE_KEY;
  const allowed = (import.meta.env.ADMIN_EMAILS ?? "").split(",").map((item: string) => item.trim().toLowerCase()).filter(Boolean);
  if (!url || !key || !allowed.length) return { error: "Newsroom administration is not configured.", status: 500 as const };
  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user?.email) return { error: "Your admin session is invalid.", status: 401 as const };
  if (!allowed.includes(user.email.toLowerCase())) return { error: "You are not authorized to manage the Newsroom.", status: 403 as const };
  return { client, user, error: null };
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 180);
}

// Return the editorial categories and latest articles to an authenticated administrator.
export const GET: APIRoute = async ({ request }) => {
  const admin = await getAdmin(request);
  if (admin.error || !admin.client) return respond({ success: false, message: admin.error }, admin.status);
  const [articles, categories] = await Promise.all([
    admin.client.from("academy_newsroom_articles").select("id,title,slug,excerpt,content,cover_image_url,status,author_label,is_featured,read_time_minutes,category_id,scheduled_at,published_at,created_at,updated_at").order("updated_at", { ascending: false }).limit(200),
    admin.client.from("academy_newsroom_categories").select("id,name,slug,is_active,sort_order").order("sort_order"),
  ]);
  if (articles.error || categories.error) {
    console.error("Newsroom admin query failed:", articles.error ?? categories.error);
    return respond({ success: false, message: "Newsroom content could not be loaded. Verify the Newsroom migration." }, 500);
  }
  return respond({ success: true, articles: articles.data ?? [], categories: categories.data ?? [] });
};

// Create a new editorial draft. Publishing is a separate explicit action.
export const POST: APIRoute = async ({ request }) => {
  const admin = await getAdmin(request);
  if (admin.error || !admin.client) return respond({ success: false, message: admin.error }, admin.status);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return respond({ success: false, message: "Invalid JSON request." }, 400); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const excerpt = typeof body.excerpt === "string" ? body.excerpt.trim() : "";
  const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : title);
  if (title.length < 3 || title.length > 180 || !slug) return respond({ success: false, message: "Enter a title between 3 and 180 characters." }, 400);
  const content = body.content && typeof body.content === "object" ? body.content : { type: "doc", content: [] };
  const record = {
    title, slug, excerpt: excerpt || null, content,
    category_id: typeof body.category_id === "string" && body.category_id ? body.category_id : null,
    cover_image_url: typeof body.cover_image_url === "string" && body.cover_image_url ? body.cover_image_url : null,
    author_label: typeof body.author_label === "string" && body.author_label.trim() ? body.author_label.trim().slice(0, 120) : "CloudTweak Editorial Team",
    is_featured: body.is_featured === true,
    read_time_minutes: Math.max(1, Math.min(240, Number(body.read_time_minutes) || 1)),
    status: "draft", audience_scope: "all", created_by: admin.user.id, updated_by: admin.user.id,
  };
  const { data, error } = await admin.client.from("academy_newsroom_articles").insert(record).select("*").single();
  if (error) {
    console.error("Newsroom draft creation failed:", error);
    return respond({ success: false, message: error.code === "23505" ? "That article URL is already in use. Change the slug." : "The draft could not be saved." }, 500);
  }
  return respond({ success: true, article: data }, 201);
};

// Update an existing article, including explicit publish, return-to-draft and archive actions.
export const PATCH: APIRoute = async ({ request }) => {
  const admin = await getAdmin(request);
  if (admin.error || !admin.client) return respond({ success: false, message: admin.error }, admin.status);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return respond({ success: false, message: "Invalid JSON request." }, 400); }
  if (typeof body.id !== "string") return respond({ success: false, message: "An article ID is required." }, 400);
  const updates: Record<string, unknown> = { updated_by: admin.user.id };
  if (typeof body.title === "string") {
    const title = body.title.trim();
    if (title.length < 3 || title.length > 180) return respond({ success: false, message: "Article title must be between 3 and 180 characters." }, 400);
    updates.title = title;
  }
  if (typeof body.slug === "string") updates.slug = slugify(body.slug);
  if (typeof body.excerpt === "string") updates.excerpt = body.excerpt.trim() || null;
  if (body.content && typeof body.content === "object") updates.content = body.content;
  if (body.category_id === null || typeof body.category_id === "string") updates.category_id = body.category_id || null;
  if (body.cover_image_url === null || typeof body.cover_image_url === "string") updates.cover_image_url = body.cover_image_url || null;
  if (typeof body.author_label === "string") updates.author_label = body.author_label.trim().slice(0, 120) || "CloudTweak Editorial Team";
  if (typeof body.is_featured === "boolean") updates.is_featured = body.is_featured;
  if (body.read_time_minutes !== undefined) updates.read_time_minutes = Math.max(1, Math.min(240, Number(body.read_time_minutes) || 1));
  if (body.action === "publish") { updates.status = "published"; updates.published_at = new Date().toISOString(); updates.archived_at = null; }
  if (body.action === "draft") { updates.status = "draft"; updates.published_at = null; updates.archived_at = null; }
  if (body.action === "archive") { updates.status = "archived"; updates.archived_at = new Date().toISOString(); }
  const { data, error } = await admin.client.from("academy_newsroom_articles").update(updates).eq("id", body.id).select("*").maybeSingle();
  if (error) {
    console.error("Newsroom article update failed:", error);
    return respond({ success: false, message: error.code === "23505" ? "That article URL is already in use." : "The article could not be updated." }, 500);
  }
  if (!data) return respond({ success: false, message: "Article not found." }, 404);
  return respond({ success: true, article: data });
};

// Permanently delete an article after an explicit confirmation in the admin interface.
export const DELETE: APIRoute = async ({ request }) => {
  const admin = await getAdmin(request);
  if (admin.error || !admin.client) return respond({ success: false, message: admin.error }, admin.status);
  let body: { id?: string };
  try { body = await request.json(); } catch { return respond({ success: false, message: "Invalid JSON request." }, 400); }
  if (!body.id) return respond({ success: false, message: "An article ID is required." }, 400);
  const { error } = await admin.client.from("academy_newsroom_articles").delete().eq("id", body.id);
  if (error) { console.error("Newsroom article deletion failed:", error); return respond({ success: false, message: "The article could not be deleted." }, 500); }
  return respond({ success: true });
};
