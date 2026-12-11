import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { detectFirebaseMode } from '../firebase';
import type { GameContent } from '../domain';
import { GameSetupPage, HostDashboardPage, HostLoginPage, LandingPage } from '../pages';
import { DemoRoute } from './DemoRoute';
import { HostRoute } from './HostRoute';
import { PlayerRoute } from './PlayerRoute';
import { brandView } from './viewModels';
import { readStoredSession } from './session';
import { freshGameContent, listSavedGameContents, savePendingGameContent } from './gameContent';
import { isHostUser, signInHostWithGoogle, signOutHost, useHostAuth } from './hostAuth';
import { deleteHostGame, deleteHostTemplate, getHostTemplate, saveHostTemplate, subscribeHostLibrary, type HostGameSummary, type HostTemplate } from './hostLibrary';

const Loading = ({ text }: { text: string }) => <main className="loading-screen"><span className="loading-screen__pulse"/><p>{text}</p></main>;

function LandingRoute() {
  const navigate = useNavigate();
  const auth = useHostAuth();
  const stored = readStoredSession();
  const mode = detectFirebaseMode();
  const continueGame = stored === null ? undefined : { gameCode: stored.gameCode, label: `Partie ${stored.gameCode}` };
  const continueStored = () => { if (stored) void navigate(`/${stored.role === 'host' ? 'host' : 'play'}/${stored.gameCode}`); };
  return <>{mode.mode === 'demo' && <div className="configuration-banner" role="status">Firebase ist noch nicht konfiguriert. Die lokale Demo funktioniert vollständig und schreibt keine Produktionsdaten.</div>}<LandingPage brand={brandView} continueGame={continueGame} onCreateGame={() => void navigate(isHostUser(auth.user) ? '/setup' : '/host-login')} onJoinGame={(code) => void navigate(`/join/${code}`)} onContinueGame={stored === null ? undefined : continueStored} onStartDemo={() => void navigate('/demo')} hostAccountLabel={isHostUser(auth.user) ? 'Meine Spiele' : 'Host anmelden'} onHostAccount={() => void navigate(isHostUser(auth.user) ? '/dashboard' : '/host-login')}/></>;
}

function HostLoginRoute() {
  const navigate = useNavigate();
  const auth = useHostAuth();
  useEffect(() => { if (isHostUser(auth.user)) void navigate('/dashboard', { replace: true }); }, [auth.user, navigate]);
  if (auth.loading) return <Loading text="Host-Anmeldung wird geladen…"/>;
  return <HostLoginPage brand={brandView} onBack={() => void navigate('/')} onGoogle={async () => { await signInHostWithGoogle(); void navigate('/dashboard'); }}/>
}

function HostDashboardRoute() {
  const navigate = useNavigate();
  const auth = useHostAuth();
  const [templates, setTemplates] = useState<HostTemplate[]>([]);
  const [games, setGames] = useState<HostGameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!isHostUser(auth.user)) return;
    let stop: () => void = () => undefined;
    void subscribeHostLibrary(setTemplates, setGames).then((unsubscribe) => { stop = unsubscribe; setLoading(false); }).catch(() => setLoading(false));
    return () => stop();
  }, [auth.user]);
  if (auth.loading) return <Loading text="Host-Konto wird geladen…"/>;
  if (!isHostUser(auth.user)) return <Navigate replace to="/host-login"/>;
  return <HostDashboardPage brand={brandView} user={auth.user} templates={templates} games={games} loading={loading} onNew={() => void navigate('/setup')} onEdit={(id) => void navigate(`/setup/${id}`)} onStart={(template) => { savePendingGameContent(template.content); sessionStorage.setItem('bankerbres:source-template-id', template.id); void navigate('/host/new'); }} onDeleteTemplate={(id) => { if (window.confirm('Gespeichertes Spiel wirklich löschen?')) void deleteHostTemplate(id); }} onResume={(code) => void navigate(`/host/${code}`)} onDeleteGame={(code) => { if (window.confirm(`Partie ${code} und ihren Spielstand wirklich löschen?`)) void deleteHostGame(code); }} onImportLocal={async () => { let count = 0; for (const local of listSavedGameContents()) { if (templates.some((item) => item.name === local.name && item.content.brand.ticker === local.content.brand.ticker)) continue; await saveHostTemplate(local.name, local.content); count += 1; } return count; }} onSignOut={() => void signOutHost().then(() => navigate('/'))}/>;
}

function GameSetupRoute() {
  const navigate = useNavigate();
  const { templateId } = useParams<{ templateId?: string }>();
  const auth = useHostAuth();
  const [content, setContent] = useState<GameContent | null>(templateId ? null : freshGameContent());
  const [name, setName] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (!templateId) sessionStorage.removeItem('bankerbres:source-template-id'); }, [templateId]);
  useEffect(() => { if (templateId && isHostUser(auth.user)) void getHostTemplate(templateId).then((template) => { if (!template) throw new Error('Das gespeicherte Spiel wurde nicht gefunden.'); setContent(template.content); setName(template.name); }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Spiel konnte nicht geladen werden.')); }, [auth.user, templateId]);
  if (auth.loading) return <Loading text="Host-Konto wird geladen…"/>;
  if (!isHostUser(auth.user)) return <Navigate replace to="/host-login"/>;
  if (error) return <main className="fatal-screen"><p>SPIEL KONNTE NICHT GELADEN WERDEN</p><h1>{error}</h1><button type="button" onClick={() => void navigate('/dashboard')}>Zum Dashboard</button></main>;
  if (!content) return <Loading text="Gespeichertes Spiel wird geladen…"/>;
  return <GameSetupPage brand={brandView} initialContent={content} initialTemplateName={name} cloudTemplateId={templateId} onCancel={() => void navigate('/dashboard')} onSubmit={(value) => { savePendingGameContent(value); if (templateId) sessionStorage.setItem('bankerbres:source-template-id', templateId); void navigate('/host/new'); }}/>
}

export function AppRouter() {
  return <HashRouter><Routes><Route path="/" element={<LandingRoute/>}/><Route path="/demo" element={<DemoRoute/>}/><Route path="/host-login" element={<HostLoginRoute/>}/><Route path="/dashboard" element={<HostDashboardRoute/>}/><Route path="/setup" element={<GameSetupRoute/>}/><Route path="/setup/:templateId" element={<GameSetupRoute/>}/><Route path="/host/:gameCode" element={<HostRoute/>}/><Route path="/join/:gameCode" element={<PlayerRoute joinOnly/>}/><Route path="/play/:gameCode" element={<PlayerRoute/>}/><Route path="*" element={<Navigate replace to="/"/>}/></Routes></HashRouter>;
}
