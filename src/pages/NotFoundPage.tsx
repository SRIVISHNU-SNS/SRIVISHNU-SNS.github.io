import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../lib/content';
import { usePageMeta } from '../lib/usePageMeta';

function delay(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

export function NotFoundPage() {
  const { content } = useContent();
  const { site } = content;

  usePageMeta(`Page not found | ${site.name}`, site.metaDescription);

  return (
    <div className="container page-container not-found-page">
      <p className="not-found-code anim" style={delay(0)}>
        404
      </p>
      <h1 className="not-found-title anim" style={delay(1)}>
        this page doesn&rsquo;t exist.
      </h1>
      <p className="not-found-text anim" style={delay(2)}>
        <Link to="/" className="underline-link">
          go home
        </Link>
      </p>
    </div>
  );
}
