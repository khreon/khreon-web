import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getPost, getCategoryName, listPostsByCategory } from '@/lib/blog';
import { renderMarkdown } from '@/lib/markdown';
import { ogImage } from '@/lib/og';
import BlogCTACard from '@/components/BlogCTACard';
import BlogClinicLink from '@/components/BlogClinicLink';
import BlogRelatedPosts from '@/components/BlogRelatedPosts';
import content from '../../../../content.json';

export const revalidate = 60;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.khreon.com';
// content.about.doctor.name은 "이름 직함" 형식이다.
const [reviewerName, reviewerTitle] = content.about.doctor.name.split(' ');

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};

  return {
    title: `${post.title} | 경희리온한의원`,
    description: post.excerpt || post.title,
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      siteName: content.hospitalName,
      locale: 'ko_KR',
      images: post.images.length > 0 ? post.images : [ogImage],
      type: 'article',
      publishedTime: post.publishedAt,
    },
  };
}

export default async function BlogDetail({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) notFound();

  const html = await renderMarkdown(post.content);

  const relatedPosts = post.category
    ? (await listPostsByCategory(post.category, 4)).filter((p) => p.slug !== post.slug).slice(0, 3)
    : [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    image: post.images,
    datePublished: post.publishedAt,
    author: {
      '@type': 'Organization',
      name: content.hospitalName,
    },
    // reviewedBy는 Article이 아니라 WebPage의 속성이다.
    mainEntityOfPage: {
      '@type': 'WebPage',
      reviewedBy: {
        '@type': 'Person',
        name: reviewerName,
        jobTitle: reviewerTitle,
        url: `${siteUrl}/about#doctor`,
        worksFor: { '@type': 'MedicalClinic', name: content.hospitalName },
      },
    },
  };

  return (
    <article className="animate-in fade-in duration-500 pb-20 max-w-screen-md mx-auto px-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="py-12 md:py-16">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          {post.category && (
            <Link
              href={`/blog/category/${post.category}`}
              className="text-xs bg-primary text-white px-3 py-1 rounded-full font-medium hover:bg-primary-dark transition-colors"
            >
              {getCategoryName(post.category)}
            </Link>
          )}
          <p className="text-sm text-gray-400">
            {new Date(post.publishedAt).toLocaleDateString('ko-KR')}
          </p>
          <Link href="/about#doctor" className="text-sm text-gray-500 hover:text-primary transition-colors">
            감수 {content.about.doctor.name}
          </Link>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6 tracking-tight break-keep">
          {post.title}
        </h1>
        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {post.tags.map((tag) => (
              <span key={tag} className="text-xs bg-primary/10 text-primary px-3 py-1 rounded-full font-medium">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div
        className="prose prose-lg max-w-none break-keep prose-headings:font-bold prose-a:text-primary prose-img:rounded-3xl"
        dangerouslySetInnerHTML={{ __html: html }}
      />

      <BlogClinicLink category={post.category} />
      <BlogCTACard />
      <BlogRelatedPosts posts={relatedPosts} />
    </article>
  );
}
