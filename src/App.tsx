import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LeitnerProvider } from './context/LeitnerContext';
import { AllCardsPage } from './pages/AllCardsPage';
import { DeckCardsPage } from './pages/DeckCardsPage';
import { DecksPage } from './pages/DecksPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudySessionPage } from './pages/StudySessionPage';
import { WrittenQuizPage } from './pages/WrittenQuizPage';

export function App() {
  return (
    <LeitnerProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/decks" replace />} />
            <Route path="/decks" element={<DecksPage />} />
            <Route path="/decks/:deckId" element={<DeckCardsPage />} />
            <Route path="/study/:deckId" element={<StudySessionPage />} />
            <Route path="/quiz/:deckId" element={<WrittenQuizPage />} />
            <Route path="/cards" element={<AllCardsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/decks" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </LeitnerProvider>
  );
}
