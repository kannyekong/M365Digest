import { useCallback, useEffect, useState } from "react";
import { Archive, FilePlus2, LoaderCircle, Newspaper, Pencil, Send, Star, Trash2 } from "lucide-react";
import { supabase } from "../../../lib/supabase/client";

type Category = { id: string; name: string; is_active: boolean };
type Article = { id: string; title: string; slug: string; excerpt: string | null; content: unknown; cover_image_url: string | null; status: string; author_label: string; is_featured: boolean; read_time_minutes: number; category_id: string | null; published_at: string | null; updated_at: string };
type FormState = { id: string; title: string; slug: string; excerpt: string; body: string; category_id: string; cover_image_url: string; author_label: string; read_time_minutes: string; is_featured: boolean };

const emptyForm: FormState = { id: "", title: "", slug: "", excerpt: "", body: "", category_id: "", cover_image_url: "", author_label: "CloudTweak Editorial Team", read_time_minutes: "3", is_featured: false };

// Convert plain editor paragraphs into the Tiptap JSON document shape used by Academy articles.
function toTiptapDocument(value: string) {
  return { type: "doc", content: value.split(/\n\s*\n/).map((paragraph) => ({ type: "paragraph", content: [{ type: "text", text: paragraph.trim() }] })).filter((paragraph) => paragraph.content[0].text) };
}

// Extract paragraph text from a stored Tiptap document for editing in the simple newsroom composer.
function fromTiptapDocument(value: unknown): string {
  const doc = value as { content?: Array<{ content?: Array<{ text?: string }> }> };
  return (doc.content ?? []).map((node) => (node.content ?? []).map((part) => part.text ?? "").join("")).filter(Boolean).join("\n\n");
}

export default function NewsroomAdmin() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [showEditor, setShowEditor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Send admin requests with the active Supabase access token; the API independently checks the admin allowlist.
  const request = useCallback(async (method = "GET", body?: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Your admin session has expired. Sign in again.");
    const response = await fetch("/api/admin/academy/newsroom", { method, headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message ?? "Newsroom request failed.");
    return result;
  }, []);

  // Load editorial content and active categories from the protected admin API.
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await request();
      setArticles(result.articles ?? []);
      setCategories(result.categories ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load Newsroom."); }
    finally { setLoading(false); }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  // Populate the composer with an existing article or a clean new draft.
  function editArticle(article?: Article) {
    if (!article) { setForm(emptyForm); setShowEditor(true); return; }
    setForm({ id: article.id, title: article.title, slug: article.slug, excerpt: article.excerpt ?? "", body: fromTiptapDocument(article.content), category_id: article.category_id ?? "", cover_image_url: article.cover_image_url ?? "", author_label: article.author_label, read_time_minutes: String(article.read_time_minutes), is_featured: article.is_featured });
    setShowEditor(true);
  }

  // Save a new draft or update an existing article without publishing it implicitly.
  async function saveDraft(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const payload = { title: form.title, slug: form.slug, excerpt: form.excerpt, content: toTiptapDocument(form.body), category_id: form.category_id || null, cover_image_url: form.cover_image_url || null, author_label: form.author_label, read_time_minutes: Number(form.read_time_minutes), is_featured: form.is_featured };
    try {
      await request(form.id ? "PATCH" : "POST", form.id ? { id: form.id, ...payload } : payload);
      setNotice("Draft saved successfully."); setShowEditor(false); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "The draft could not be saved."); }
    finally { setSaving(false); }
  }

  // Publish, return to draft, or archive a selected article.
  async function changeStatus(article: Article, action: "publish" | "draft" | "archive") {
    setBusyId(article.id); setError(""); setNotice("");
    try { await request("PATCH", { id: article.id, action }); setNotice(`“${article.title}” updated.`); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "The article could not be updated."); }
    finally { setBusyId(""); }
  }

  // Permanently remove an article only after browser confirmation.
  async function deleteArticle(article: Article) {
    if (!window.confirm(`Permanently delete “${article.title}”? This cannot be undone.`)) return;
    setBusyId(article.id); setError(""); setNotice("");
    try { await request("DELETE", { id: article.id }); setNotice("Article deleted."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "The article could not be deleted."); }
    finally { setBusyId(""); }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-sm font-semibold text-slate-900 dark:text-white">Editorial workspace</p><p className="mt-1 text-xs text-slate-500">Manage stories shown to all authenticated Academy learners.</p></div>
        <button type="button" onClick={() => editArticle()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white"><FilePlus2 size={16} /> New article</button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</div>}

      {showEditor && <form onSubmit={saveDraft} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-slate-900 dark:text-white">{form.id ? "Edit article" : "Create article"}</h2><button type="button" onClick={() => setShowEditor(false)} className="text-sm text-slate-500">Close</button></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Article title<input required minLength={3} maxLength={180} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700" /></label>
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">URL slug<input value={form.slug} onChange={e => setForm(v => ({ ...v, slug: e.target.value }))} placeholder="Generated from title if blank" className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700" /></label>
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Category<select value={form.category_id} onChange={e => setForm(v => ({ ...v, category_id: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="">Uncategorised</option>{categories.filter(c => c.is_active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Author label<input value={form.author_label} onChange={e => setForm(v => ({ ...v, author_label: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700" /></label>
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300 md:col-span-2">Short summary<textarea rows={2} value={form.excerpt} onChange={e => setForm(v => ({ ...v, excerpt: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700" /></label>
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300 md:col-span-2">Cover image URL<input type="url" value={form.cover_image_url} onChange={e => setForm(v => ({ ...v, cover_image_url: e.target.value }))} placeholder="https://..." className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700" /></label>
          <label className="space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Estimated reading time (minutes)<input type="number" min={1} max={240} value={form.read_time_minutes} onChange={e => setForm(v => ({ ...v, read_time_minutes: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 text-sm dark:border-slate-700" /></label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-600 dark:text-slate-300"><input type="checkbox" checked={form.is_featured} onChange={e => setForm(v => ({ ...v, is_featured: e.target.checked }))} /> Feature this article</label>
        </div>
        <label className="block space-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Article body<textarea required rows={12} value={form.body} onChange={e => setForm(v => ({ ...v, body: e.target.value }))} placeholder="Write your article. Separate paragraphs with a blank line." className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-3 text-sm leading-6 dark:border-slate-700" /></label>
        <p className="text-xs text-slate-500">Saving creates or updates a draft. Use Publish from the article list when it is ready. Scheduled publishing is not enabled yet.</p>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setShowEditor(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700">Cancel</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving && <LoaderCircle size={15} className="animate-spin" />}Save draft</button></div>
      </form>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800"><div><h2 className="font-bold text-slate-900 dark:text-white">Articles</h2><p className="mt-1 text-xs text-slate-500">{articles.length} article records</p></div><button type="button" onClick={() => void load()} className="text-xs font-semibold text-primary">Refresh</button></div>
        {loading ? <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" />Loading Newsroom...</div> : articles.length === 0 ? <div className="p-12 text-center"><Newspaper size={32} className="mx-auto text-slate-300" /><p className="mt-3 font-semibold text-slate-800 dark:text-white">No articles yet</p><p className="mt-1 text-sm text-slate-500">Create your first Newsroom story.</p></div> : <div className="divide-y divide-slate-100 dark:divide-slate-800">{articles.map(article => <div key={article.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900 dark:text-white">{article.title}</h3><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${article.status === "published" ? "bg-emerald-50 text-emerald-700" : article.status === "archived" ? "bg-slate-100 text-slate-500" : "bg-amber-50 text-amber-700"}`}>{article.status}</span>{article.is_featured && <Star size={14} className="fill-amber-400 text-amber-500" />}</div><p className="mt-1 truncate text-xs text-slate-500">{article.excerpt || article.slug} · Updated {new Date(article.updated_at).toLocaleDateString()}</p></div><div className="flex flex-wrap items-center gap-2">{busyId === article.id && <LoaderCircle size={16} className="animate-spin text-slate-400" />}<button type="button" disabled={!!busyId} onClick={() => editArticle(article)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><Pencil size={13} />Edit</button>{article.status !== "published" && <button type="button" disabled={!!busyId} onClick={() => void changeStatus(article, "publish")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"><Send size={13} />Publish</button>}{article.status === "published" && <button type="button" disabled={!!busyId} onClick={() => void changeStatus(article, "draft")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">Unpublish</button>}{article.status !== "archived" && <button type="button" disabled={!!busyId} onClick={() => void changeStatus(article, "archive")} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700"><Archive size={13} />Archive</button>}<button type="button" disabled={!!busyId} onClick={() => void deleteArticle(article)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600"><Trash2 size={13} />Delete</button></div></div>)}</div>}
      </div>
    </section>
  );
}
