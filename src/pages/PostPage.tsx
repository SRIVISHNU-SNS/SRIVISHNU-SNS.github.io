import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftIcon } from '../components/Icons';
import { Markdown } from '../components/Markdown';
import { useContent } from '../lib/content';
import { formatPostDate, readingMinutes } from '../lib/format';
import type { Post } from '../lib/types';
import { usePageMeta } from '../lib/usePageMeta';
import { NotFoundPage } from './NotFoundPage';

function delay(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

function PostView({ post }: { post: Post }) {
  const { content } = useContent();
  const { site } = content;

  usePageMeta(`${post.title} | ${site.name}`, post.summary || site.metaDescription);

  return (
    <div className="container page-container post-page">
      <div className="anim" style={delay(0)}>
        <Link to="/blog" className="back-link">
          <ArrowLeftIcon className="back-link-icon" />
          <span>{site.blog.backLabel}</span>
        </Link>
      </div>

      <header className="post-header anim" style={delay(1)}>
        <p className="post-meta">
          <time dateTime={post.date}>{formatPostDate(post.date)}</time>
          <span aria-hidden="true">•</span>
          <span>{readingMinutes(post.body)} min read</span>
        </p>
        <h1 className="post-title">{post.title}</h1>
      </header>

      <article className="article-body anim" style={delay(2)}>
        <Markdown>{post.body}</Markdown>
      </article>
    </div>
  );
}

export function PostPage() {
  const { slug } = useParams<{ slug: string }>();
  const { content } = useContent();
  const post = content.posts.find((item) => item.slug === slug);

  if (!post) return <NotFoundPage />;
  return <PostView post={post} />;
}
