import { defaultEventsJson, defaultGameContent } from '../config/content';
import { gameConfig } from '../config/game';
import { validateEventConfiguration } from '../config/events';
import type { GameContent, GameEvent } from '../domain';
import { getIndustry } from '../config/industries';

const PENDING_CONTENT_KEY = 'bankerbres:pending-content:v1';
const SAVED_CONTENT_KEY = 'bankerbres:saved-content:v1';

export interface SavedGameContent {
  readonly id: string;
  readonly name: string;
  readonly savedAt: number;
  readonly content: GameContent;
}

export function freshGameContent(): GameContent {
  return structuredClone(defaultGameContent);
}

export function parseEventsJson(source: string): readonly GameEvent[] {
  if (/&#x20;|&#32;/.test(source) || /\\\s*(?:\r?\n|$)/.test(source)) {
    throw new Error('Der Text enthält HTML-Leerzeichen (z. B. &#x20;) oder Backslashes am Zeilenende. Das ist formatierter Text statt reinem JSON. Klicke auf „Eingabe bereinigen“ oder kopiere nur den Inhalt des JSON-Codeblocks.');
  }
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unbekannter Syntaxfehler';
    const position = /position\s+(\d+)/i.exec(message)?.[1];
    if (position !== undefined) {
      const offset = Number(position);
      const before = source.slice(0, offset);
      const line = before.split(/\r?\n/).length;
      const column = offset - Math.max(before.lastIndexOf('\n'), before.lastIndexOf('\r'));
      throw new Error(`JSON ist ungültig in Zeile ${line}, Spalte ${column}: ${message}`);
    }
    throw new Error(`JSON ist ungültig: ${message}`);
  }
  if (!Array.isArray(value)) throw new Error('Das JSON muss ein Array von Ereignissen sein.');
  for (const [eventIndex, event] of value.entries()) {
    if (typeof event !== 'object' || event === null) throw new Error(`Ereignis ${eventIndex + 1} ist kein Objekt.`);
    const candidate = event as Record<string, unknown>;
    if (typeof candidate.id !== 'string' || typeof candidate.title !== 'string' || typeof candidate.description !== 'string') throw new Error(`Ereignis ${eventIndex + 1} braucht id, title und description.`);
    if (!Array.isArray(candidate.options) || candidate.options.length < 2) throw new Error(`${candidate.id}: Mindestens zwei Antworten sind erforderlich.`);
    for (const [optionIndex, currentOption] of candidate.options.entries()) {
      if (typeof currentOption !== 'object' || currentOption === null) throw new Error(`${candidate.id}: Antwort ${optionIndex + 1} ist ungültig.`);
      const answer = currentOption as Record<string, unknown>;
      if (typeof answer.id !== 'string' || typeof answer.label !== 'string' || typeof answer.description !== 'string' || !Array.isArray(answer.consequences) || answer.consequences.length === 0) throw new Error(`${candidate.id}: Antwort ${optionIndex + 1} braucht id, label, description und consequences.`);
      for (const outcome of answer.consequences) {
        if (typeof outcome !== 'object' || outcome === null) throw new Error(`${candidate.id}/${answer.id}: Ungültiger Ausgang.`);
        const result = outcome as Record<string, unknown>;
        if (typeof result.id !== 'string' || typeof result.probability !== 'number' || typeof result.headline !== 'string' || typeof result.description !== 'string' || typeof result.priceChangePercent !== 'number') throw new Error(`${candidate.id}/${answer.id}: Jeder Ausgang braucht id, probability, headline, description und priceChangePercent.`);
      }
    }
  }
  const events = value as GameEvent[];
  const errors = validateEventConfiguration(events);
  if (errors.length > 0) throw new Error(errors[0]);
  if (events.filter((event) => !event.finalOnly).length < gameConfig.rounds - 1) throw new Error(`Es braucht mindestens ${gameConfig.rounds - 1} normale Ereignisse plus ein finales Ereignis.`);
  return events;
}

export function cleanEscapedJson(source: string): string {
  return source
    .replace(/&#x20;|&#32;/gi, ' ')
    .replace(/\\[ \t]*(?:\r?\n|$)/g, '\n')
    .trim();
}

export function savePendingGameContent(content: GameContent): void {
  sessionStorage.setItem(PENDING_CONTENT_KEY, JSON.stringify(content));
}

export function takePendingGameContent(): GameContent | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CONTENT_KEY);
    if (raw === null) return null;
    sessionStorage.removeItem(PENDING_CONTENT_KEY);
    return JSON.parse(raw) as GameContent;
  } catch {
    return null;
  }
}

export function listSavedGameContents(): readonly SavedGameContent[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_CONTENT_KEY) ?? '[]') as SavedGameContent[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.savedAt - a.savedAt) : [];
  } catch { return []; }
}

export function saveGameContentTemplate(name: string, content: GameContent): SavedGameContent {
  const saved: SavedGameContent = { id: crypto.randomUUID?.() ?? `${Date.now()}`, name: name.trim() || content.brand.beerName, savedAt: Date.now(), content };
  localStorage.setItem(SAVED_CONTENT_KEY, JSON.stringify([saved, ...listSavedGameContents()]));
  return saved;
}

export function deleteGameContentTemplate(id: string): void {
  localStorage.setItem(SAVED_CONTENT_KEY, JSON.stringify(listSavedGameContents().filter((item) => item.id !== id)));
}

export function chatGptEventsPromptForContent(content: GameContent): string {
  const industry = getIndustry(content.brand.industry);
  return `Erstelle für mein Multiplayer-Unternehmens- und Börsenspiel einen lustigen Ereigniskatalog als reines JSON.

KONTEXT DER MARKE:
- Markenname: ${content.brand.beerName}
- Unternehmen: ${content.brand.breweryName}
- Branche: ${industry.label}
- Herkunft: ${content.brand.origin}
- Kurzbeschreibung: ${content.brand.description}
- Geschichte: ${content.brand.history}

AUSGABEFORMAT – DIESE REGELN SIND ZWINGEND:
- Antworte mit genau einem als JSON markierten Codeblock und ohne Text vor oder nach dem Codeblock.
- Im Codeblock muss das erste Zeichen [ und das letzte Zeichen ] sein.
- Verwende normale Leerzeichen und Zeilenumbrüche, keine HTML-Entities wie &#x20; oder &quot;.
- Setze keine Backslashes ans Zeilenende, gib das JSON nicht als escapte Zeichenkette aus und füge keine Kommentare ein.
- Der Inhalt muss direkt mit JSON.parse eingelesen werden können.

INHALT:
- Erstelle genau 10 Ereignisse. Nur das letzte hat "finalOnly": true.
- Jedes Ereignis hat genau zwei Antworten und jede Antwort mindestens zwei zufällige Ausgänge.
- Die probabilities einer Antwort ergeben exakt 1. priceChangePercent liegt zwischen -40 und 40.
- Verwende gelegentlich {playerName}, {otherPlayerName}, {brandName}, {companyName}, {industry} und {origin}. Bei Spielernamen: "playerPlaceholders": true.
- Ton: witziger Firmenabend, absurd, schweizerisch, passend zur Marke, aber nicht beleidigend.

SCHEMA-BEISPIEL:
[
  {
    "id": "peinlicher-livestream",
    "title": "{playerName} vergisst den Livestream auszuschalten",
    "description": "{otherPlayerName} entdeckt das Video am nächsten Morgen.",
    "playerPlaceholders": true,
    "options": [
      { "id": "a", "label": "Humorvoll reagieren", "description": "Die besten Sätze werden Werbung.", "consequences": [
        { "id": "a-gut", "probability": 0.6, "headline": "Internetliebling", "description": "Die Ehrlichkeit kommt an.", "priceChangePercent": 18 },
        { "id": "a-schlecht", "probability": 0.4, "headline": "Ein Satz zu viel", "description": "Die Rechtsabteilung bestellt Kaffee.", "priceChangePercent": -20 }
      ]},
      { "id": "b", "label": "Alles löschen", "description": "Das Internet soll kooperieren.", "consequences": [
        { "id": "b-gut", "probability": 0.7, "headline": "Rechtzeitig erwischt", "description": "Fast niemand sah es.", "priceChangePercent": 10 },
        { "id": "b-schlecht", "probability": 0.3, "headline": "Streisand-Effekt", "description": "Nun kennt es wirklich jeder.", "priceChangePercent": -17 }
      ]}
    ]
  }
]

Ersetze das Beispiel durch den vollständigen Katalog.`;
}

export const exampleEventsJson = defaultEventsJson;

export const chatGptEventsPrompt = `Erstelle für mein Multiplayer-Börsenspiel einen lustigen Ereigniskatalog als reines JSON.

AUSGABEFORMAT – DIESE REGELN SIND ZWINGEND:
- Antworte mit genau einem als JSON markierten Codeblock und ohne Text vor oder nach dem Codeblock.
- Im Codeblock muss das erste Zeichen [ und das letzte Zeichen ] sein.
- Verwende normale Leerzeichen und normale Zeilenumbrüche.
- Verwende KEINE HTML-Zeichen wie &#x20;, &#32;, &quot; oder andere HTML-Entities.
- Setze KEINE Backslashes an das Ende einer Zeile.
- Gib das JSON NICHT als zitierte oder escapte Zeichenkette aus.
- Füge KEINE Kommentare in das JSON ein.
- Der Nutzer soll in ChatGPT beim Codeblock auf „Code kopieren“ klicken können und den kopierten Inhalt direkt mit JSON.parse einlesen können.

Vorgaben:
- Innerhalb des Codeblocks steht ausschliesslich gültiges JSON.
- Erstelle mindestens 10 Ereignisse. Genau das letzte Ereignis hat "finalOnly": true.
- Jedes Ereignis hat genau zwei Antworten.
- Verwende gelegentlich {playerName}, {otherPlayerName}, {beerName}, {breweryName} und {origin} in den Texten.
- Wenn Spielernamen vorkommen, setze "playerPlaceholders": true.
- Jede Antwort hat mindestens zwei zufällige Ausgänge. Deren probabilities ergeben zusammen exakt 1.
- priceChangePercent liegt zwischen -40 und 40.
- Ton: witziger Bierabend, absurd, schweizerisch, nicht beleidigend.

Schema-Beispiel:
[
  {
    "id": "rezept-verraten",
    "title": "{playerName} hat beim Saufen das Rezept verraten",
    "description": "{otherPlayerName} findet am Morgen das Beweisvideo.",
    "playerPlaceholders": true,
    "options": [
      {
        "id": "a",
        "label": "Alles abstreiten",
        "description": "Es sei nur Kartoffelsuppe gewesen.",
        "consequences": [
          { "id": "a-gut", "probability": 0.6, "headline": "Die Ausrede zieht", "description": "Das Video wird zur Werbung.", "priceChangePercent": 18 },
          { "id": "a-schlecht", "probability": 0.4, "headline": "Leider in 4K", "description": "Die Konkurrenz kopiert alles.", "priceChangePercent": -20 }
        ]
      },
      {
        "id": "b",
        "label": "Rezept sofort ändern",
        "description": "Eine neue Geheimzutat muss her.",
        "consequences": [
          { "id": "b-gut", "probability": 0.7, "headline": "Überraschend genial", "description": "Der neue Sud ist sofort ausverkauft.", "priceChangePercent": 22 },
          { "id": "b-schlecht", "probability": 0.3, "headline": "Es war Aromat", "description": "Der Sud schmeckt nach Bahnhofswurst.", "priceChangePercent": -17 }
        ]
      }
    ]
  }
]

Ersetze das Beispiel durch den vollständigen Katalog und markiere nur das letzte Ereignis mit "finalOnly": true.`;
