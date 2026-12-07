import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '',
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '',
});

export const CATEGORIES = [
  { slug: 'orthopedics', name: '근골격계 통증' },
  { slug: 'traffic-accident', name: '교통사고 후유증' },
  { slug: 'diet-clinic', name: '다이어트' },
  { slug: 'pediatric', name: '소아 클리닉' },
  { slug: 'women-clinic', name: '여성 클리닉' },
  { slug: 'gastroenterology', name: '소화기 클리닉' },
  { slug: 'fatigue-clinic', name: '피로증후군' },
  { slug: 'respiratory-medicine', name: '호흡기 클리닉' },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

export function getCategoryName(slug: string): string {
  return CATEGORIES.find((c) => c.slug === slug)?.name || slug;
}

export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  content: string; // Markdown
  images: string[]; // Vercel Blob URLs, 0~4장
  tags: string[];
  category: CategorySlug | '';
  publishedAt: string; // ISO string
};

const POSTS_INDEX_KEY = 'blog:posts';
const postKey = (slug: string) => `blog:post:${slug}`;
const categoryIndexKey = (category: string) => `blog:posts:category:${category}`;

function slugify(title: string): string {
  // 슬러그는 HTTP 헤더(redirect 등)에 그대로 쓰이므로 ASCII 문자만 남긴다.
  // 한글 제목은 대부분 걸러지므로, 타임스탬프 기반 접미사가 사실상 슬러그 역할을 한다.
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = Date.now().toString(36);
  return base ? `${base}-${suffix}` : `post-${suffix}`;
}

function normalizeSlugCandidate(candidate: string): string {
  return candidate
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// 클라이언트(에이전트)가 지정한 slug 후보를 정규화하고, 기존 글과 겹치면 접미사를 붙여 유일성을 보장한다.
// 후보가 없거나 정규화 결과가 빈 문자열이면 기존 자동 생성 로직(slugify)으로 폴백한다.
export async function resolveUniqueSlug(candidate: string | undefined, title: string): Promise<string> {
  const normalized = candidate ? normalizeSlugCandidate(candidate) : '';
  if (!normalized) return slugify(title);

  let slug = normalized;
  let n = 2;
  while (await getPost(slug)) {
    if (n > 50) {
      slug = `${normalized}-${Date.now().toString(36)}`;
      break;
    }
    slug = `${normalized}-${n}`;
    n++;
  }
  return slug;
}

export async function createPost(data: {
  title: string;
  excerpt: string;
  content: string;
  images: string[];
  tags: string[];
  category: CategorySlug | '';
  slug?: string;
  publishedAt?: string;
}): Promise<BlogPost> {
  const slug = data.slug || slugify(data.title);
  const post: BlogPost = {
    slug,
    title: data.title,
    excerpt: data.excerpt,
    content: data.content,
    images: data.images,
    tags: data.tags,
    category: data.category,
    publishedAt: data.publishedAt || new Date().toISOString(),
  };

  const score = new Date(post.publishedAt).getTime();

  await redis.set(postKey(slug), JSON.stringify(post));
  await redis.zadd(POSTS_INDEX_KEY, { score, member: slug });
  if (post.category) {
    await redis.zadd(categoryIndexKey(post.category), { score, member: slug });
  }

  return post;
}

export async function updatePost(
  slug: string,
  data: {
    title: string;
    excerpt: string;
    content: string;
    images: string[];
    tags: string[];
    category: CategorySlug | '';
  },
): Promise<BlogPost | null> {
  const existing = await getPost(slug);
  if (!existing) return null;

  const post: BlogPost = { ...existing, ...data };

  await redis.set(postKey(slug), JSON.stringify(post));

  if (existing.category !== post.category) {
    if (existing.category) {
      await redis.zrem(categoryIndexKey(existing.category), slug);
    }
    if (post.category) {
      const score = new Date(post.publishedAt).getTime();
      await redis.zadd(categoryIndexKey(post.category), { score, member: slug });
    }
  }

  return post;
}

export async function getPost(slug: string): Promise<BlogPost | null> {
  const raw = await redis.get<string>(postKey(slug));
  if (!raw) return null;
  return typeof raw === 'string' ? JSON.parse(raw) : (raw as unknown as BlogPost);
}

export async function listPosts(limit = 20, offset = 0): Promise<BlogPost[]> {
  const slugs = await redis.zrange<string[]>(POSTS_INDEX_KEY, offset, offset + limit - 1, { rev: true });
  if (!slugs || slugs.length === 0) return [];

  const posts = await Promise.all(slugs.map((slug) => getPost(slug)));
  return posts.filter((p): p is BlogPost => p !== null);
}

export async function countPosts(): Promise<number> {
  return redis.zcard(POSTS_INDEX_KEY);
}

export async function listPostsByCategory(category: string, limit = 20, offset = 0): Promise<BlogPost[]> {
  const slugs = await redis.zrange<string[]>(categoryIndexKey(category), offset, offset + limit - 1, { rev: true });
  if (!slugs || slugs.length === 0) return [];

  const posts = await Promise.all(slugs.map((slug) => getPost(slug)));
  return posts.filter((p): p is BlogPost => p !== null);
}

export async function deletePost(slug: string): Promise<void> {
  const post = await getPost(slug);
  await redis.del(postKey(slug));
  await redis.zrem(POSTS_INDEX_KEY, slug);
  if (post?.category) {
    await redis.zrem(categoryIndexKey(post.category), slug);
  }
}
