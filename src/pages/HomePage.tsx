import type { CSSProperties } from 'react';
import { InlineMarkdown } from '../components/InlineMarkdown';
import { useContent } from '../lib/content';
import { usePageMeta } from '../lib/usePageMeta';

function delay(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

export function HomePage() {
  const { content } = useContent();
  const { site } = content;
  const paragraphs = site.home.paragraphs.join('\n\n');

  usePageMeta(
    site.metaTitle.trim() || `Home | ${site.name}`,
    site.metaDescription,
  );

  return (
    <div className="container home-container">
      <section className="hero" aria-labelledby="hero-greeting">
        <div className="hero-copy">
          <h1 id="hero-greeting" className="hero-greeting anim" style={delay(0)}>
            {site.home.greeting}
          </h1>

          {paragraphs && (
            <div className="hero-paragraphs anim" style={delay(1)}>
              <InlineMarkdown text={paragraphs} />
            </div>
          )}

          {site.home.interests.length > 0 && (
            <ul className="interest-list anim" style={delay(2)}>
              {site.home.interests.map((interest, index) => (
                <li key={`${interest}-${index}`}>{interest}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="hero-photo-wrap anim" style={delay(1)}>
          <img
            className={`hero-photo${site.grayscalePhoto ? ' is-grayscale' : ''}`}
            src={site.home.image}
            alt={site.home.imageAlt}
            width={300}
            height={400}
            onError={(event) => {
              const image = event.currentTarget;
              if (image.dataset.fallback) return;
              image.dataset.fallback = 'true';
              image.src = '/profile-card.svg';
            }}
          />
        </div>
      </section>
    </div>
  );
}
