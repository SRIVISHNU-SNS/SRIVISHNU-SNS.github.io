import { Outlet } from 'react-router-dom';
import { useContent } from '../lib/content';
import { Footer } from './Footer';
import { Header } from './Header';
import { Oneko } from './Oneko';

export function SiteLayout() {
  const { content } = useContent();
  const { site } = content;

  return (
    <div className="site-frame">
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <Header />
      <main id="content" className="site-main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <Oneko enabled={site.showCat} persistPosition={site.catPersistPosition} />
    </div>
  );
}
