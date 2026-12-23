import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Outlet, useLocation } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { ProfileProvider } from './context/ProfileContext';
import Footer from './components/layout/Footer';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import useSectionNavigation from './hooks/useSectionNavigation';

const AdminPage = lazy(() => import('./pages/AdminPage'));
const loadCaseStudy = async () => ({
  Component: (await import('./pages/ProjectDetailPage')).default,
});

const AppLayout = () => {
  useSectionNavigation();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="app-container">
      <main className="main-content">
        <Suspense fallback={<p role="status">Loading page…</p>}>
          <Outlet />
        </Suspense>
      </main>
      {!isAdmin && <Footer />}
    </div>
  );
};

const router = createBrowserRouter([{
  element: <AppLayout />,
  hydrateFallbackElement: <p role="status">Loading project…</p>,
  children: [
    { index: true, element: <HomePage /> },
    { path: 'project/:slug', lazy: loadCaseStudy },
    { path: 'projects/:slug', lazy: loadCaseStudy },
    { path: 'admin', element: <AdminPage /> },
    { path: '*', element: <NotFoundPage /> },
  ],
}]);

const App = () => {
  return (
    <ToastProvider>
      <ProfileProvider>
        <RouterProvider router={router} />
      </ProfileProvider>
    </ToastProvider>
  );
};

export default App;
