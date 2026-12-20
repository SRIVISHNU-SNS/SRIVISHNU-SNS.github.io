import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SiteLayout } from './components/SiteLayout';
import { ContentProvider, useContent } from './lib/content';
import { ThemeProvider } from './lib/theme';
import { BlogPage } from './pages/BlogPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ResearchPage } from './pages/ResearchPage';

const AdminPage = lazy(() =>
  import('./admin/AdminPage').then((module) => ({ default: module.AdminPage })),
);
const PostPage = lazy(() =>
  import('./pages/PostPage').then((module) => ({ default: module.PostPage })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RouteLoading() {
  return (
    <div className="container page-container">
      <p className="route-loading" aria-live="polite">
        Loading…
      </p>
    </div>
  );
}

function AdminLoading() {
  return (
    <div className="container page-container">
      <p className="route-loading" aria-live="polite">
        Loading admin…
      </p>
    </div>
  );
}

function AppRoutes() {
  const { content } = useContent();

  return (
    <ThemeProvider defaultTheme={content.site.defaultTheme}>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route element={<SiteLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route
              path="/blog/:slug"
              element={
                <Suspense fallback={<RouteLoading />}>
                  <PostPage />
                </Suspense>
              }
            />
            <Route path="/research" element={<ResearchPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={<AdminLoading />}>
                <AdminPage />
              </Suspense>
            }
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <ContentProvider>
      <AppRoutes />
    </ContentProvider>
  );
}
