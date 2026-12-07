import Link from 'next/link';
import { countPosts, listPosts } from '@/lib/blog';
import BlogCategoryTabs from '@/components/BlogCategoryTabs';
import BlogPostGrid from '@/components/BlogPostGrid';

// 2열·3열 그리드 모두에서 빈칸이 생기지 않는 개수
export const POSTS_PER_PAGE = 24;

const pageHref = (page: number) => (page === 1 ? '/blog' : `/blog/page/${page}`);

export async function getTotalPages(): Promise<number> {
  return Math.max(1, Math.ceil((await countPosts()) / POSTS_PER_PAGE));
}

export default async function BlogListView({ page }: { page: number }) {
  const [posts, totalPages] = await Promise.all([
    listPosts(POSTS_PER_PAGE, (page - 1) * POSTS_PER_PAGE),
    getTotalPages(),
  ]);

  return (
    <div className="animate-in fade-in duration-500 pb-20">
      <div className="bg-primary/5 py-16 md:py-24 px-4 text-center border-b border-primary/10">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6 tracking-tight">건강 칼럼</h1>
        <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto break-keep leading-relaxed">
          경희리온한의원이 전하는 건강 정보를 확인해보세요.
        </p>
      </div>

      <div className="max-w-screen-xl mx-auto px-4 py-16">
        <BlogCategoryTabs />
        <BlogPostGrid posts={posts} emptyMessage="아직 등록된 칼럼이 없습니다." />

        {totalPages > 1 && (
          <nav aria-label="칼럼 목록 페이지" className="flex flex-wrap justify-center gap-2 mt-12">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={pageHref(n)}
                aria-current={n === page ? 'page' : undefined}
                className={`min-w-10 h-10 px-3 inline-flex items-center justify-center rounded-full text-sm font-medium transition-colors ${
                  n === page ? 'bg-primary text-white' : 'bg-white text-gray-600 border border-gray-200 hover:border-primary/40'
                }`}
              >
                {n}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
