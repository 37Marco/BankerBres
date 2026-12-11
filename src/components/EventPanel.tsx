import { CheckIcon } from './icons';
import type { EventView } from './ui-types';

interface EventPanelProps {
  event: EventView;
  round: number;
  totalRounds: number;
  votesCast: number;
  playerCount: number;
  interactive?: boolean;
  onSelectOption?: (optionId: string) => void;
  dense?: boolean;
}

export function EventPanel({ event, round, totalRounds, votesCast, playerCount, interactive = false, onSelectOption, dense = false }: EventPanelProps) {
  const progress = playerCount > 0 ? Math.min(100, (votesCast / playerCount) * 100) : 0;
  return (
    <section className={`event-panel${dense ? ' event-panel--dense' : ''}`} aria-labelledby={`event-${event.id}`}>
      <div className="section-kicker">
        <span>{event.eyebrow ?? `Entscheidung ${round} / ${totalRounds}`}</span>
        <span>Abstimmung offen</span>
      </div>
      <h2 id={`event-${event.id}`}>{event.title}</h2>
      <p className="event-panel__description">{event.description}</p>
      <div className="event-options" role={interactive ? 'radiogroup' : 'list'} aria-label="Handlungsoptionen">
        {event.options.map((option, index) => (
          <button
            className={`event-option${option.selected ? ' event-option--selected' : ''}`}
            key={option.id}
            type="button"
            role={interactive ? 'radio' : undefined}
            aria-checked={interactive ? Boolean(option.selected) : undefined}
            disabled={!interactive || option.disabled}
            onClick={() => onSelectOption?.(option.id)}
          >
            <span className="event-option__letter">{String.fromCharCode(65 + index)}</span>
            <span className="event-option__copy">
              <strong>{option.title}</strong>
              {option.description && <small>{option.description}</small>}
            </span>
            {option.selected && <CheckIcon className="event-option__check" />}
          </button>
        ))}
      </div>
      <div
        className="vote-progress"
        role="progressbar"
        aria-label={`${votesCast} von ${playerCount} Stimmen eingegangen`}
        aria-valuemin={0}
        aria-valuemax={playerCount}
        aria-valuenow={Math.min(votesCast, playerCount)}
        aria-valuetext={`${votesCast} von ${playerCount} Stimmen eingegangen`}
      >
        <div className="vote-progress__meta"><span>Stimmen eingegangen</span><strong>{votesCast} / {playerCount}</strong></div>
        <div className="vote-progress__track" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
      </div>
    </section>
  );
}
