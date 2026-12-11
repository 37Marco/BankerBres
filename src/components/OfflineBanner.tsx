interface OfflineBannerProps {
  visible: boolean;
  message?: string;
  onRetry?: () => void;
}

export function OfflineBanner({ visible, message, onRetry }: OfflineBannerProps) {
  if (!visible) return null;
  return (
    <div className="offline-banner" role="alert">
      <span className="offline-banner__dot" aria-hidden="true" />
      <div>
        <strong>Verbindung unterbrochen</strong>
        <span>{message ?? 'Deine Daten bleiben erhalten. Orders werden erst nach erneuter Bestätigung gesendet.'}</span>
      </div>
      {onRetry && <button type="button" onClick={onRetry}>Erneut verbinden</button>}
    </div>
  );
}
