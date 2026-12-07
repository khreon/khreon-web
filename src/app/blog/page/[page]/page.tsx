import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import BlogListView, { getTotalPages } from '@/components/BlogListView';

export const revalidate = 60;

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  return {
    title: `건강 칼럼 ${page}페이지 | 경희리온한의원`,
    description: `경희리온한의원 건강 칼럼 목록 ${page}페이지입니다.`,
    alternates: {
      canonical: `/blog/page/${page}`,
    },
  };
}

export default async function BlogListPage({ params }: Props) {
  const { page } = await params;
  if (!/^[1-9]\d*$/.test(page)) notFound();

  const n = Number(page);
  if (n === 1) permanentRedirect('/blog');
  if (n > (await getTotalPages())) notFound();

  return <BlogListView page={n} />;
}
