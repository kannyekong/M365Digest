import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bookmark, CalendarDays, Clock3, Newspaper, Search } from "lucide-react";
import { studentSupabase } from "../../lib/superbase";

type Category = { id: string; name: string; slug: string };
type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: unknown;
  cover_image_url: string | null;
  status: string;
  author_label: string;
  is_featured: boolean;
  read_time_minutes: number;
  published_at: string;
  category_id: string | null;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

// Extracts readable text from the stored Tiptap document without rendering untrusted HTML.
function extractDocumentText(value: unknown): string[] {
  const paragraphs: string[] = [];
  function walk(node: unknown) {
    if (!node || typeof node !== "object") return;
    const item = node as { type?: string; text?: string; content?: unknown[] };
    if (item.type === "paragraph" || item.type === "heading") {
      const text = (item.content ?? []).map((child) => {
        const part = child as { text?: string; content?: unknown[] };
        return part.text ?? "";
      }).join("");
      if (text.trim()) paragraphs.push(text.trim());
      return;
    }
    (item.content ?? []).forEach(walk);
  }
  walk(value);
  return paragraphs;
}

export default function StudentNewsroom() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load only published Newsroom content; Supabase RLS limits access to authenticated users.
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const { data: auth } = await studentSupabase.auth.getUser();
        if (!auth.user) throw new Error("Please sign in to view the Academy Newsroom.");
        const [categoryResult, articleResult] = await Promise.all([
          studentSupabase.from("academy_newsroom_categories").select("id,name,slug").eq("is_active", true).order("sort_order"),
          studentSupabase.from("academy_newsroom_articles").select("id,title,slug,excerpt,content,cover_image_url,status,author_label,is_featured,read_time_minutes,published_at,category_id").eq("status", "published").is("archived_at", null).lte("published_at", new Date().toISOString()).order("is_featured", { ascending: false }).order("published_at", { ascending: false }).limit(50),
        ]);
        if (categoryResult.error) throw categoryResult.error;
        if (articleResult.error) throw articleResult.error;
        if (active) {
          setCategories(categoryResult.data ?? []);
          setArticles(articleResult.data ?? []);
        }
      } catch (err) {
        console.error("Newsroom feed error:", err);
        if (active) setError(err instanceof Error ? err.message : "The Newsroom could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const filteredArticles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return articles.filter((article) => {
      const matchesCategory = selectedCategory === "all" || article.category_id === selectedCategory;
      const matchesSearch = !query || article.title.toLowerCase().includes(query) || (article.excerpt ?? "").toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [articles, selectedCategory, search]);

  const featured = filteredArticles.find((article) => article.is_featured) ?? filteredArticles[0] ?? null;
  const remaining = filteredArticles.filter((article) => article.id !== featured?.id);
  const selectedCategoryName = categories.find((category) => category.id === selectedCategory)?.name;

  return (
    <main className="min-h-screen bg-slate-50/70 p-5 dark:bg-slate-950 md:p-7">
      <div className="mx-auto max-w-[1400px] space-y-7">
        <section
          className="relative min-h-[190px] overflow-hidden rounded-3xl bg-slate-950 bg-cover bg-center p-7 text-white md:min-h-[230px] md:p-10"
          style={{
            backgroundImage: 'linear-gradient(90deg, rgba(2, 6, 23, 0.42), rgba(2, 6, 23, 0.08)), url("https://uziqrzfbfjucelzmaaeq.supabase.co/storage/v1/object/public/cloudtweak-media/general/2026/12/43223732-4133-4bac-a2a8-061dd3480d95.png")',
            backgroundPosition: "center",
            backgroundSize: "cover",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/55 to-slate-950/15" aria-hidden="true" />
          <div className="relative z-10 max-w-2xl rounded-2xl border border-white/10 bg-slate-950/25 p-4 shadow-lg backdrop-blur-[2px] md:p-5">
            <h2 className="text-3xl font-bold tracking-tight text-white drop-shadow-md md:text-4xl">The Newsroom</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white drop-shadow md:text-base">
              Your space for Academy updates, technology insights, learning resources, career opportunities and community stories.
            </p>
          </div>
        </section>

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-500">Stay informed</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Latest stories</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Updates and insights from across the CloudTweak community.</p>
          </div>
          <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-400 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:max-w-sm">
            <Search size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search stories..." className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white" />
          </label>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setSelectedCategory("all")} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${selectedCategory === "all" ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"}`}>All stories</button>
          {categories.map((category) => (
            <button key={category.id} onClick={() => setSelectedCategory(category.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${selectedCategory === category.id ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"}`}>{category.name}</button>
          ))}
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2"><div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" /><div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" /></div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Newspaper size={25} /></div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">No stories just yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">There are no published stories{selectedCategoryName ? ` in ${selectedCategoryName}` : ""} at the moment. Check back soon for Academy updates and resources.</p>
          </div>
        ) : (
          <>
            {featured && (
              <button onClick={() => setSelectedArticle(featured)} className="group grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[1.05fr_1fr]">
                <div className="min-h-56 bg-gradient-to-br from-indigo-100 via-sky-50 to-orange-50 dark:from-indigo-950 dark:via-slate-900 dark:to-orange-950">
                  {featured.cover_image_url ? <img src={featured.cover_image_url} alt="" className="h-full min-h-56 w-full object-cover" /> : <div className="flex h-full min-h-56 items-center justify-center"><Newspaper size={58} className="text-indigo-300 dark:text-indigo-700" /></div>}
                </div>
                <div className="flex flex-col justify-center p-6 md:p-9">
                  <span className="text-xs font-bold uppercase tracking-[0.15em] text-orange-500">Featured story</span>
                  <h3 className="mt-3 text-2xl font-bold leading-tight text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300 md:text-3xl">{featured.title}</h3>
                  {featured.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-500 dark:text-slate-400">{featured.excerpt}</p>}
                  <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-400"><span>{featured.author_label}</span><span className="flex items-center gap-1"><CalendarDays size={13} />{formatDate(featured.published_at)}</span><span className="flex items-center gap-1"><Clock3 size={13} />{featured.read_time_minutes} min read</span></div>
                  <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-300">Read story <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" /></span>
                </div>
              </button>
            )}
            {remaining.length > 0 && <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {remaining.map((article) => (
                <article key={article.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <button onClick={() => setSelectedArticle(article)} className="block w-full text-left">
                    <div className="h-44 bg-gradient-to-br from-sky-50 to-indigo-100 dark:from-slate-800 dark:to-indigo-950">{article.cover_image_url ? <img src={article.cover_image_url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Newspaper size={38} className="text-indigo-300 dark:text-indigo-700" /></div>}</div>
                    <div className="p-5">
                      <div className="flex items-center gap-2 text-xs text-slate-400"><CalendarDays size={13} />{formatDate(article.published_at)}<span>·</span>{article.read_time_minutes} min read</div>
                      <h3 className="mt-3 line-clamp-2 text-lg font-bold text-slate-900 dark:text-white">{article.title}</h3>
                      {article.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500 dark:text-slate-400">{article.excerpt}</p>}
                      <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-300">Read story <ArrowRight size={15} /></span>
                    </div>
                  </button>
                </article>
              ))}
            </div>}
          </>
        )}

        {selectedArticle && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedArticle(null); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="newsroom-article-title" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl dark:bg-slate-900">
              <div className="relative h-52 bg-gradient-to-br from-indigo-100 to-sky-100 dark:from-indigo-950 dark:to-slate-800">{selectedArticle.cover_image_url && <img src={selectedArticle.cover_image_url} alt="" className="h-full w-full object-cover" />}<button onClick={() => setSelectedArticle(null)} className="absolute right-4 top-4 rounded-full bg-slate-950/70 px-3 py-2 text-sm text-white">Close</button></div>
              <div className="p-6 md:p-9">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400"><span>{selectedArticle.author_label}</span><span>·</span><span>{formatDate(selectedArticle.published_at)}</span><span>·</span><span>{selectedArticle.read_time_minutes} min read</span></div>
                <h2 id="newsroom-article-title" className="mt-3 text-2xl font-bold leading-tight text-slate-900 dark:text-white md:text-3xl">{selectedArticle.title}</h2>
                {selectedArticle.excerpt && <p className="mt-4 border-b border-slate-100 pb-5 text-base leading-7 text-slate-600 dark:border-slate-800 dark:text-slate-300">{selectedArticle.excerpt}</p>}
                <div className="prose prose-slate mt-6 max-w-none dark:prose-invert">{extractDocumentText(selectedArticle.content).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
