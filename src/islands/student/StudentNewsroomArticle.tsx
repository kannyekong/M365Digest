import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, Clock3, Newspaper } from "lucide-react";
import { studentSupabase } from "../../lib/superbase";
import NewsroomArticleContent from "../../components/academy/newsroom/NewsroomArticleContent";

type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: unknown;
  cover_image_url: string | null;
  author_label: string;
  read_time_minutes: number;
  published_at: string;
};

// Format the publication date for the article header.
function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

// Load and display one published article as a dedicated Academy reading page.
export default function StudentNewsroomArticle({ slug }: { slug: string }) {
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch the requested published article through the authenticated student Supabase client.
  useEffect(() => {
    let active = true;
    async function loadArticle() {
      setLoading(true);
      setError("");
      try {
        const { data: auth } = await studentSupabase.auth.getUser();
        if (!auth.user) throw new Error("Please sign in to read this Academy article.");
        const { data, error: queryError } = await studentSupabase
          .from("academy_newsroom_articles")
          .select("id,title,slug,excerpt,content,cover_image_url,author_label,read_time_minutes,published_at")
          .eq("slug", slug)
          .eq("status", "published")
          .is("archived_at", null)
          .lte("published_at", new Date().toISOString())
          .maybeSingle();
        if (queryError) throw queryError;
        if (!data) throw new Error("This article is unavailable or is no longer published.");
        if (active) setArticle(data as Article);
      } catch (err) {
        console.error("Newsroom article error:", err);
        if (active) setError(err instanceof Error ? err.message : "This article could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadArticle();
    return () => { active = false; };
  }, [slug]);

  return (
    <main className="min-h-screen bg-slate-50/70 px-4 py-7 dark:bg-slate-950 md:px-7 md:py-10">
      <div className="mx-auto max-w-4xl">
        <a href="/student/newsroom" className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-indigo-600 transition hover:text-indigo-800 dark:text-indigo-300 dark:hover:text-indigo-200">
          <ArrowLeft size={17} /> Back to Newsroom
        </a>

        {loading ? (
          <div className="mt-7 animate-pulse space-y-5">
            <div className="h-72 rounded-3xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-8 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          </div>
        ) : error ? (
          <div role="alert" className="mt-7 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</div>
        ) : article ? (
          <article className="mt-7 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="relative h-56 bg-gradient-to-br from-indigo-100 via-sky-50 to-orange-50 dark:from-indigo-950 dark:via-slate-900 dark:to-orange-950 md:h-[390px]">
              {article.cover_image_url ? <img src={article.cover_image_url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Newspaper size={64} className="text-indigo-300 dark:text-indigo-700" /></div>}
            </div>
            <div className="mx-auto max-w-3xl px-5 py-8 md:px-12 md:py-12">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-orange-600 dark:text-orange-400">{article.author_label}</span>
                <span className="inline-flex items-center gap-1"><CalendarDays size={14} />{formatDate(article.published_at)}</span>
                <span className="inline-flex items-center gap-1"><Clock3 size={14} />{article.read_time_minutes} min read</span>
              </div>
              <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-slate-950 dark:text-white md:text-4xl">{article.title}</h1>
              {article.excerpt && <p className="mt-5 border-b border-slate-100 pb-7 text-base leading-7 text-slate-600 dark:border-slate-800 dark:text-slate-300 md:text-lg md:leading-8">{article.excerpt}</p>}
              <div className="newsroom-article-body mt-8">
                <NewsroomArticleContent content={article.content} />
              </div>
              <div className="mt-12 border-t border-slate-100 pt-6 dark:border-slate-800">
                <a href="/student/newsroom" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-300 dark:hover:text-indigo-200"><ArrowLeft size={16} /> Back to all stories</a>
              </div>
            </div>
          </article>
        ) : null}
      </div>
    </main>
  );
}
