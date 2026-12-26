import SiteSettingsLoader from './components/SiteSettingsLoader';
import DocumentTitle from './components/DocumentTitle';
import { ConfirmationProvider } from './components/ConfirmationProvider';
import NewsletterPopup from './components/NewsletterPopup';
import { BrowserRouter } from "react-router-dom";
import { useLocation } from "react-router-dom";
import { AppRoutes } from "./router";
import { TranslationProvider } from "./hooks/useTranslation.jsx";
import { AuthProvider } from "./hooks/useAuth.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import useSmoothScrollAnchor from "./hooks/useSmoothScrollAnchor.jsx";

function ScrollHandler() {
  useSmoothScrollAnchor();
  return null;
}

function AppShell() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  if (isAdmin) {
    return <main className="min-h-screen"><AppRoutes /></main>;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow">
        <AppRoutes />
      </main>
      <Footer />
      <NewsletterPopup />
    </div>
  );
}

function App() {
  return (
    <TranslationProvider>
      <SiteSettingsLoader><AuthProvider>
        <BrowserRouter basename={__BASE_PATH__}>
          <DocumentTitle />
          <ScrollHandler />
          <ConfirmationProvider><AppShell /></ConfirmationProvider>
        </BrowserRouter>
      </AuthProvider></SiteSettingsLoader>
    </TranslationProvider>
  );
}

export default App;
