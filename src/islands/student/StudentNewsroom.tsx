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

export default function StudentNewsroom() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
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
          className="relative isolate h-[190px] overflow-hidden rounded-2xl bg-slate-950 bg-cover bg-center px-5 py-5 text-white shadow-sm sm:px-6 sm:py-8 md:h-[150px] md:px-7"
          style={{
            backgroundImage: 'url("https://uziqrzfbfjucelzmaaeq.supabase.co/storage/v1/object/public/cloudtweak-media/general/2026/12/43223732-4133-4bac-a2a8-061dd3480d95.png")',
            backgroundPosition: "center",
            backgroundSize: "cover",
          }}
        >
          <div className="absolute inset-0 bg-slate-950/40" aria-hidden="true" />
          <div className="relative z-10 max-w-3xl">
            <h2 className="text-xl font-bold tracking-tight text-white [text-shadow:0_2px_5px_rgba(0,0,0,0.45)] sm:text-2xl lg:text-3xl">The Newsroom</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-5 text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.45)]">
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
              <button onClick={() => { window.location.href = `/student/newsroom/${encodeURIComponent(featured.slug)}`; }} className="group grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[1.05fr_1fr]">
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
                  <button onClick={() => { window.location.href = `/student/newsroom/${encodeURIComponent(article.slug)}`; }} className="block w-full text-left">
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

      </div>
    </main>
  );
}
