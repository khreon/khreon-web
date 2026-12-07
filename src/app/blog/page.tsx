import { Metadata } from 'next';
import BlogListView from '@/components/BlogListView';

export const metadata: Metadata = {
  title: '건강 칼럼 | 경희리온한의원',
  description: '경희리온한의원이 전하는 통증, 다이어트, 성장, 여성 건강 등 다양한 건강 정보 칼럼입니다.',
  alternates: {
    canonical: '/blog',
  },
};

export const revalidate = 60;

export default function BlogList() {
  return <BlogListView page={1} />;
}
