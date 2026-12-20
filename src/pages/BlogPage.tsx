import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '../components/Icons';
import { useContent } from '../lib/content';
import type { Post } from '../lib/types';
import { usePageMeta } from '../lib/usePageMeta';

function delay(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

export function BlogPage() {
  const { content } = useContent();
  const { site, posts } = content;

  usePageMeta(
    `${site.blog.title} | ${site.name}`,
    site.blog.description.trim() || site.metaDescription,
  );

  const byYear = new Map<string, Post[]>();
  for (const post of posts) {
    const year = post.date.slice(0, 4);
    const group = byYear.get(year);
    if (group) group.push(post);
    else byYear.set(year, [post]);
  }
  const years = Array.from(byYear.keys()).sort((a, b) => b.localeCompare(a));

  return (
    <div className="container page-container blog-page">
      <div className="blog-head anim" style={delay(0)}>
        <h1 className="page-title">{site.blog.title}</h1>
        {site.blog.description.trim() && (
          <p className="page-description">{site.blog.description}</p>
        )}
      </div>

      {posts.length === 0 ? (
        <p className="empty-state anim" style={delay(1)}>
          {site.blog.emptyText || 'Nothing published yet.'}
        </p>
      ) : (
        <div className="blog-groups">
          {years.map((year, yearIndex) => (
            <section
              key={year}
              className="blog-year-group anim"
              style={delay(yearIndex + 1)}
              aria-label={year}
            >
              <h2 className="blog-year">{year}</h2>
              <ul className="post-list">
                {byYear.get(year)?.map((post) => (
                  <li key={post.id}>
                    <Link to={`/blog/${post.slug}`} className="post-card">
                      <div className="post-card-copy">
                        <div className="post-card-title">{post.title}</div>
                        {post.summary.trim() && (
                          <div className="post-card-summary">{post.summary}</div>
                        )}
                      </div>
                      <ArrowRightIcon className="post-card-arrow" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
