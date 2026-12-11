import { useEffect, useMemo, useRef, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import type { BrandInfo } from '../components/ui-types';
import type { GameContent, GameIntroSlideContent } from '../domain';
import { chatGptEventsPromptForContent, cleanEscapedJson, deleteGameContentTemplate, exampleEventsJson, listSavedGameContents, parseEventsJson, saveGameContentTemplate, type SavedGameContent } from '../app/gameContent';
import { getIndustry, industryOptions } from '../config/industries';
import { saveHostTemplate } from '../app/hostLibrary';
import '../styles/bankerbres.css';
import '../styles/setup.css';

interface GameSetupPageProps {
  brand: BrandInfo;
  initialContent: GameContent;
  onCancel: () => void;
  onSubmit: (content: GameContent) => void;
  initialTemplateName?: string;
  cloudTemplateId?: string;
}

export function GameSetupPage({ brand, initialContent, onCancel, onSubmit, initialTemplateName, cloudTemplateId }: GameSetupPageProps) {
  const [content, setContent] = useState<GameContent>(initialContent);
  const [eventsJson, setEventsJson] = useState(() => JSON.stringify(initialContent.events, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'json' | 'prompt' | null>(null);
  const [templateName, setTemplateName] = useState(initialTemplateName ?? initialContent.brand.beerName);
  const [savedTemplates, setSavedTemplates] = useState<readonly SavedGameContent[]>(() => listSavedGameContents());
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const jsonAreaRef = useRef<HTMLElement | null>(null);
  const previewBrand = useMemo<BrandInfo>(() => ({ ...brand, beerName: content.brand.beerName, breweryName: content.brand.breweryName, ticker: content.brand.ticker, logoUrl: content.brand.logoUrl, productImageUrl: content.brand.productImageUrl }), [brand, content.brand]);
  const chatGptPrompt = useMemo(() => chatGptEventsPromptForContent(content), [content]);

  const updateBrand = (key: keyof GameContent['brand'], value: string) => setContent((current) => ({ ...current, brand: { ...current.brand, [key]: value } }));
  const updateSlide = (index: number, key: keyof GameIntroSlideContent, value: string) => setContent((current) => ({ ...current, introSlides: current.introSlides.map((slide, slideIndex) => slideIndex === index ? { ...slide, [key]: value } : slide) }));
  const copy = async (value: string, type: 'json' | 'prompt') => {
    await navigator.clipboard.writeText(value);
    setCopied(type);
    window.setTimeout(() => setCopied(null), 1800);
  };
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        parseEventsJson(eventsJson);
        setJsonError(null);
      } catch (validationError) {
        setJsonError(validationError instanceof Error ? validationError.message : 'Das Ereignis-JSON ist ungültig.');
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [eventsJson]);
  const validatedContent = (): GameContent | null => {
    let events;
    try {
      events = parseEventsJson(eventsJson);
      setJsonError(null);
    } catch (validationError) {
      const message = validationError instanceof Error ? validationError.message : 'Das Ereignis-JSON ist ungültig.';
      setJsonError(message);
      setError(null);
      window.requestAnimationFrame(() => jsonAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return null;
    }
    try {
      if (content.brand.beerName.trim().length < 2 || content.brand.breweryName.trim().length < 2 || !/^[A-Z0-9]{2,6}$/.test(content.brand.ticker.trim().toUpperCase())) throw new Error('Markenname, Unternehmen und ein Kürzel mit 2–6 Grossbuchstaben/Zahlen sind erforderlich.');
      if (content.introSlides.length === 0 || content.introSlides.some((slide) => !slide.title.trim() || !slide.text.trim())) throw new Error('Jedes Info-Fenster braucht Titel und Inhalt.');
      return { ...content, brand: { ...content.brand, ticker: content.brand.ticker.trim().toUpperCase() }, events };
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Die Konfiguration ist ungültig.');
      return null;
    }
  };
  const submit = () => { const valid = validatedContent(); if (valid) onSubmit(valid); };
  const saveTemplate = async () => {
    const valid = validatedContent();
    if (!valid) return;
    try {
      const cloud = await saveHostTemplate(templateName, valid, cloudTemplateId);
      const saved = saveGameContentTemplate(cloud.name, valid);
      setSavedTemplates(listSavedGameContents());
      setSelectedTemplate(saved.id);
      setSavedNotice(`„${cloud.name}“ wurde in deinem Host-Konto gespeichert.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Das Spiel konnte nicht gespeichert werden.');
    }
  };
  const loadTemplate = () => {
    const saved = savedTemplates.find((item) => item.id === selectedTemplate);
    if (!saved) return;
    setContent(structuredClone(saved.content)); setEventsJson(JSON.stringify(saved.content.events, null, 2)); setTemplateName(saved.name); setError(null);
  };
  const changeIndustry = (id: string) => {
    const selected = getIndustry(id);
    setContent((current) => ({ ...current, brand: { ...current.brand, industry: id, logoUrl: selected.iconUrl, productImageUrl: selected.iconUrl } }));
  };

  return (
    <main className="setup-page">
      <header><BrandMark brand={previewBrand} /><div><button type="button" onClick={onCancel}>Abbrechen</button><button className="primary-button" type="button" onClick={submit}>Lobby erstellen</button></div></header>
      <section className="setup-hero"><p className="section-kicker">PARTIE KONFIGURIEREN</p><h1>Deine Firma. Deine Geschichte. Dein Chaos.</h1><p>Die Konfiguration funktioniert für jede Art von Unternehmen. Ereignisausgänge bleiben für die Spieler geheim.</p></section>
      {error && <div className="setup-error" role="alert">{error}</div>}
      <section className="setup-section setup-saved"><header><div><span>00</span><h2>Spiel speichern</h2></div><p>Wird dauerhaft in deinem Host-Konto gespeichert.</p></header><div className="setup-save-row"><input aria-label="Name der Konfiguration" value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="Name des Spiels"/><button type="button" onClick={() => void saveTemplate()}>Im Konto speichern</button><select aria-label="Lokale Konfiguration" value={selectedTemplate} onChange={(event) => setSelectedTemplate(event.target.value)}><option value="">Lokale Sicherung auswählen…</option>{savedTemplates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button type="button" disabled={!selectedTemplate} onClick={loadTemplate}>Lokal laden</button><button type="button" disabled={!selectedTemplate} onClick={() => { deleteGameContentTemplate(selectedTemplate); setSelectedTemplate(''); setSavedTemplates(listSavedGameContents()); }}>Lokal löschen</button></div>{savedNotice && <p className="setup-saved-notice">{savedNotice}</p>}</section>
      <section className="setup-section"><header><div><span>01</span><h2>Unternehmen und Geschichte</h2></div><p>Diese Angaben erscheinen auf Host und Handys.</p></header><div className="setup-fields">
        <label>Unternehmensart<select value={content.brand.industry ?? 'general'} onChange={(event) => changeIndustry(event.target.value)}>{industryOptions.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
        <label>Markenname<input value={content.brand.beerName} onChange={(event) => updateBrand('beerName', event.target.value)} /></label>
        <label>Unternehmensname<input value={content.brand.breweryName} onChange={(event) => updateBrand('breweryName', event.target.value)} /></label>
        <label>Börsenkürzel<input maxLength={6} value={content.brand.ticker} onChange={(event) => updateBrand('ticker', event.target.value.toUpperCase())} /></label>
        <label>Herkunft<input value={content.brand.origin} onChange={(event) => updateBrand('origin', event.target.value)} /></label>
        <label className="wide">Kurzbeschreibung des Unternehmens<textarea rows={3} value={content.brand.description} onChange={(event) => updateBrand('description', event.target.value)} /></label>
        <label className="wide">Unternehmensgeschichte<textarea rows={5} value={content.brand.history} onChange={(event) => updateBrand('history', event.target.value)} /></label>
        <label>Logo-URL (optional)<input value={content.brand.logoUrl ?? ''} onChange={(event) => updateBrand('logoUrl', event.target.value)} /></label>
        <label>Produktbild-URL (optional)<input value={content.brand.productImageUrl ?? ''} onChange={(event) => updateBrand('productImageUrl', event.target.value)} /></label>
      </div></section>
      <section className="setup-section"><header><div><span>02</span><h2>Info-Fenster vor dem Spiel</h2></div><p>{content.introSlides.length} Fenster · je 8 Sekunden</p></header><div className="setup-slides">
        {content.introSlides.map((slide, index) => <article key={`${slide.id}-${index}`}><div><strong>Fenster {index + 1}</strong><button type="button" disabled={content.introSlides.length === 1} onClick={() => setContent((current) => ({ ...current, introSlides: current.introSlides.filter((_, slideIndex) => slideIndex !== index) }))}>Entfernen</button></div><label>Kleine Überschrift<input value={slide.eyebrow} onChange={(event) => updateSlide(index, 'eyebrow', event.target.value)} /></label><label>Titel<input value={slide.title} onChange={(event) => updateSlide(index, 'title', event.target.value)} /></label><label>Inhalt<textarea rows={4} value={slide.text} onChange={(event) => updateSlide(index, 'text', event.target.value)} /></label></article>)}
        <button className="setup-add" type="button" onClick={() => setContent((current) => ({ ...current, introSlides: [...current.introSlides, { id: `info-${Date.now()}`, eyebrow: 'NEUES KAPITEL', title: 'Titel des Info-Fensters', text: 'Hier steht der Inhalt.' }] }))}>+ Info-Fenster hinzufügen</button>
      </div></section>
      <section className="setup-section setup-events" ref={jsonAreaRef}><header><div><span>03</span><h2>Ereignisse als JSON</h2></div><p>Mindestens 9 normale Ereignisse plus ein Finale.</p></header><div className="setup-json-actions"><button type="button" onClick={() => setEventsJson(exampleEventsJson)}>Fiktives Beispiel einsetzen</button><button type="button" onClick={() => setEventsJson(cleanEscapedJson(eventsJson))}>Eingabe bereinigen</button><button type="button" onClick={() => void copy(eventsJson, 'json')}>{copied === 'json' ? 'Kopiert!' : 'JSON kopieren'}</button><button type="button" onClick={() => void copy(chatGptPrompt, 'prompt')}>{copied === 'prompt' ? 'Prompt kopiert!' : 'ChatGPT-Prompt mit Firmeninfos kopieren'}</button></div><div className={`setup-json-status ${jsonError === null ? 'valid' : 'invalid'}`} role="status"><strong>{jsonError === null ? 'JSON gültig' : 'JSON fehlerhaft'}</strong><span>{jsonError === null ? 'Der Katalog kann für die Partie verwendet werden.' : 'Bitte korrigiere den Fehler direkt unterhalb.'}</span></div>{jsonError && <p className="setup-json-error" id="events-json-feedback" role="alert">{jsonError}</p>}<label>JSON-Katalog<textarea aria-invalid={jsonError !== null} aria-describedby={jsonError === null ? undefined : 'events-json-feedback'} spellCheck={false} value={eventsJson} onChange={(event) => { setEventsJson(event.target.value); setError(null); }} /></label><details><summary>Was kann ich ChatGPT geben?</summary><pre>{chatGptPrompt}</pre></details></section>
      <footer><button type="button" onClick={onCancel}>Zurück</button><button className="primary-button" type="button" onClick={submit}>Konfiguration prüfen und Lobby erstellen</button></footer>
    </main>
  );
}
