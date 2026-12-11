import { CheckIcon } from './icons';
import type { EventView } from './ui-types';

interface MobileVotePanelProps {
  event: EventView;
  round: number;
  totalRounds: number;
  onSelectOption: (optionId: string) => void;
}

export function MobileVotePanel({ event, round, totalRounds, onSelectOption }: MobileVotePanelProps) {
  return (
    <section className="mobile-vote" aria-labelledby={`mobile-event-${event.id}`}>
      <div className="mobile-vote__heading">
        <span>ENTSCHEIDUNG {round} / {totalRounds}</span>
        <strong>{event.options.some((option) => option.selected) ? 'STIMME ABGEGEBEN' : 'DEINE STIMME'}</strong>
      </div>
      <h2 id={`mobile-event-${event.id}`}>{event.title}</h2>
      <p>{event.description}</p>
      <div className="mobile-vote__options" role="radiogroup" aria-label="Antwort auswählen">
        {event.options.map((option, index) => (
          <button
            className={option.selected ? 'selected' : ''}
            key={option.id}
            type="button"
            role="radio"
            aria-checked={Boolean(option.selected)}
            disabled={option.disabled}
            onClick={() => onSelectOption(option.id)}
          >
            <span>{String.fromCharCode(65 + index)}</span>
            <strong>{option.title}</strong>
            {option.selected && <CheckIcon />}
          </button>
        ))}
      </div>
      <small>Deine Wahl ist geheim. Du kannst sie ändern, bis der Host die Abstimmung schliesst.</small>
    </section>
  );
}
