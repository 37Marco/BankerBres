import { SignalIcon } from './icons';
import type { ConnectionState } from './ui-types';

interface ConnectionStatusProps {
  state: ConnectionState;
  label?: string;
  compact?: boolean;
}

const labels: Record<ConnectionState, string> = {
  online: 'Live verbunden',
  connecting: 'Verbindung wird hergestellt',
  offline: 'Offline',
};

export function ConnectionStatus({ state, label, compact = false }: ConnectionStatusProps) {
  return (
    <span className={`connection connection--${state}`} role="status">
      <SignalIcon className="connection__icon" />
      {!compact && <span>{label ?? labels[state]}</span>}
    </span>
  );
}
