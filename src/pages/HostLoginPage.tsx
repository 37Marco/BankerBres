import { useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import type { BrandInfo } from '../components/ui-types';
import '../styles/bankerbres.css';
import '../styles/host-account.css';

export function HostLoginPage({ brand, onGoogle, onBack }: { brand: BrandInfo; onGoogle: () => Promise<void>; onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return <main className="host-account-page"><header><BrandMark brand={brand} /><button type="button" onClick={onBack}>Zurück zum Spiel</button></header><section className="host-login-card"><p className="section-kicker">HOST-KONTO</p><h1>Deine Spiele.<br/>Auf jedem Gerät.</h1><p>Melde dich als Gastgeber an. Mitspieler brauchen weiterhin kein Konto und treten anonym per QR-Code bei.</p>{error && <div className="setup-error" role="alert">{error}</div>}<button className="google-login" disabled={busy} type="button" onClick={() => { setBusy(true); setError(null); void onGoogle().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Anmeldung fehlgeschlagen.')).finally(() => setBusy(false)); }}><span>G</span>{busy ? 'Google wird geöffnet…' : 'Mit Google als Host anmelden'}</button><small>BankerBres erhält deinen Namen, deine E-Mail-Adresse und dein Profilbild. Deine Spielinhalte sind nur für dein Konto sichtbar.</small></section></main>;
}
