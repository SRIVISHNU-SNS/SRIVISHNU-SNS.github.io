import { NavLink } from 'react-router-dom';
import { useContent } from '../lib/content';
import { ThemeToggle } from './ThemeToggle';

export function Header() {
  const { content } = useContent();
  const { site } = content;

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `underline-link nav-link${isActive ? ' is-active' : ''}`;

  return (
    <header className="site-header">
      <div className="container header-inner">
        <nav className="site-nav" aria-label="Primary">
          <NavLink to="/" className="brand-link" end>
            {site.name}
          </NavLink>
          <div className="nav-right">
            <NavLink to="/blog" className={navClass}>
              {site.nav.blogLabel}
            </NavLink>
            <span className="nav-slash" aria-hidden="true">
              /
            </span>
            <NavLink to="/research" className={navClass}>
              {site.nav.researchLabel}
            </NavLink>
            <span className="nav-slash" aria-hidden="true">
              /
            </span>
            <ThemeToggle />
          </div>
        </nav>
      </div>
    </header>
  );
}
