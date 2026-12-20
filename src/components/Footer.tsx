import { useContent } from '../lib/content';
import { formatCopyright } from '../lib/format';

export function Footer() {
  const { content } = useContent();
  const { site } = content;
  const links = site.footer.links.filter((link) => link.url.trim() !== '');

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p className="footer-copy">{formatCopyright(site.footer.copyright)}</p>
        {links.length > 0 && (
          <ul className="footer-links" aria-label="Elsewhere">
            {links.map((link, index) => {
              const external = !link.url.startsWith('/');
              return (
                <li key={`${link.label}-${index}`}>
                  <a
                    href={link.url}
                    className="footer-link"
                    aria-label={`${site.name} on ${link.label}`}
                    {...(external
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : {})}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </footer>
  );
}
