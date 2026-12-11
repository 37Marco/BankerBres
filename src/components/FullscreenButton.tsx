import { FullscreenIcon } from './icons';

interface FullscreenButtonProps {
  onClick: () => void;
  label?: string;
  compact?: boolean;
}

export function FullscreenButton({ onClick, label = 'Vollbild', compact = false }: FullscreenButtonProps) {
  return (
    <button className="icon-action" type="button" onClick={onClick} aria-label={label} title={label}>
      <FullscreenIcon />
      {!compact && <span>{label}</span>}
    </button>
  );
}
