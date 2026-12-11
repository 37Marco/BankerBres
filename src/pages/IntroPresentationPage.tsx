import { useEffect, useRef } from 'react';
import { BrandMark } from '../components/BrandMark';
import { HostAudioControls } from '../components/HostAudioControls';
import type { BrandInfo } from '../components/ui-types';
import { cancelNarration, speakNarration } from '../app/narration';
import { playGameSound } from '../app/sound';
import '../styles/bankerbres.css';

export interface IntroSlide {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  facts?: Array<{ label: string; value: string }>;
  imageUrl?: string;
  kind?: 'story' | 'tutorial';
}

export interface IntroPresentationPageProps {
  brand: BrandInfo;
  slides: IntroSlide[];
  activeIndex: number;
  secondsRemaining: number;
  onSkip: () => void;
  soundEnabled: boolean;
  narrationEnabled: boolean;
  onToggleSound: () => void;
  onToggleNarration: () => void;
}

export function IntroPresentationPage({ brand, slides, activeIndex, secondsRemaining, onSkip, soundEnabled, narrationEnabled, onToggleSound, onToggleNarration }: IntroPresentationPageProps) {
  const slide = slides[activeIndex] ?? slides[0];
  const previousSlideId = useRef(slide?.id);
  useEffect(() => {
    if (!slide || !narrationEnabled) return;
    speakNarration(`${slide.title}. ${slide.text}`);
    return () => cancelNarration();
  }, [narrationEnabled, slide?.id, slide?.text, slide?.title]);
  useEffect(() => {
    if (!slide) return;
    if (soundEnabled && previousSlideId.current !== undefined && previousSlideId.current !== slide.id) playGameSound('new-event');
    previousSlideId.current = slide.id;
  }, [soundEnabled, slide?.id]);
  if (!slide) return null;
  const progress = ((activeIndex + 1) / Math.max(slides.length, 1)) * 100;
  return (
    <main className="intro-page">
      <header><BrandMark brand={brand} /><div className="intro-actions"><HostAudioControls soundEnabled={soundEnabled} narrationEnabled={narrationEnabled} onToggleSound={onToggleSound} onToggleNarration={onToggleNarration}/><button type="button" onClick={onSkip}>Einführung überspringen</button></div></header>
      <section className="intro-slide" key={slide.id}>
        <div className="intro-slide__copy"><p className="section-kicker">{slide.eyebrow}</p><h1>{slide.title}</h1><p>{slide.text}</p>
          {slide.facts && <dl>{slide.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>}
        </div>
        {slide.kind === 'tutorial' ? (
          <div className="intro-tutorial" aria-label="Vorschau der Handy-Steuerung">
            <div className="intro-phone">
              <div><small>GESAMTVERMÖGEN</small><strong>CHF 1’000’000</strong><span>Bargeld · Aktien</span></div>
              <nav><b>1 · ABSTIMMEN</b><b>2 · 10 S HANDELN</b></nav>
              <section><span>A</span><strong>Mutige Antwort wählen</strong></section>
              <section><span>B</span><strong>Oder doch Plan B</strong></section>
            </div>
            <div className="intro-tutorial__notes"><p><strong>1 · ABSTIMMEN</strong><span>Während der Entscheidung erscheint automatisch A oder B. Handeln ist jetzt gesperrt.</span></p><p><strong>2 · ERGEBNIS & HANDEL</strong><span>Danach siehst du das Ergebnis und hast genau zehn Sekunden zum Kaufen oder Verkaufen.</span></p></div>
          </div>
        ) : <div className="intro-slide__visual"><span className="intro-slide__ticker">{brand.ticker}</span><img src={slide.imageUrl ?? brand.productImageUrl ?? '/industry-icons/general.svg'} alt={brand.beerName} /></div>}
      </section>
      <footer><div className="intro-progress" role="progressbar" aria-label="Fortschritt der Einführung" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={activeIndex + 1}><span style={{ width: `${progress}%` }} /></div><span>{String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</span><span>Nächster Abschnitt in {secondsRemaining} s</span></footer>
    </main>
  );
}
