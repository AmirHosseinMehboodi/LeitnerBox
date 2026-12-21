import { Link, NavLink, Outlet, useMatch } from 'react-router-dom';
import { useLeitner } from '../context/LeitnerContext';

export function Layout() {
  const { activeSession, decks, storageWarning, dismissStorageWarning } = useLeitner();
  const studyMatch = useMatch('/study/:deckId');

  const activeDeck =
    activeSession === null
      ? undefined
      : decks.find((deck) => deck.id === activeSession.deckId);

  const isViewingActiveStudy =
    activeSession !== null && studyMatch?.params.deckId === activeSession.deckId;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Link to="/decks" className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              ل
            </span>
            <span>جعبه لایتنر</span>
          </Link>

          <nav className="main-nav" aria-label="ناوبری اصلی">
            <NavLink
              to="/decks"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              مجموعه‌ها
            </NavLink>
            <NavLink
              to="/cards"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              همه کارت‌ها
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              تنظیمات
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="app-main">
        {storageWarning !== null && (
          <div className="banner banner-warning" role="alert">
            <span>{storageWarning}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={dismissStorageWarning}
            >
              بستن
            </button>
          </div>
        )}

        {activeSession !== null && activeDeck !== undefined && !isViewingActiveStudy && (
          <div className="banner banner-info" role="status">
            <span>
              یک جلسه مطالعه نیمه‌تمام برای مجموعه <strong>«{activeDeck.name}»</strong> (کارت{' '}
              {activeSession.currentIndex + 1} از {activeSession.cardIds.length}) فعال است.
            </span>
            <Link to={`/study/${activeDeck.id}`} className="btn btn-primary btn-sm">
              ادامه جلسه
            </Link>
          </div>
        )}

        <Outlet />
      </main>
    </div>
  );
}
