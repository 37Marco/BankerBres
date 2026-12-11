import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from './format';
import type { ChartPoint } from './ui-types';

interface MarketChartProps {
  points: ChartPoint[];
  compact?: boolean;
  showDecisionMarkers?: boolean;
  ariaLabel?: string;
}

interface TooltipPayload {
  payload?: ChartPoint;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
}

function ChartTooltip({ active, payload }: ChartTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="chart-tooltip">
      <small>{point.label ?? new Date(point.timestamp).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}</small>
      <strong>{formatCurrency(point.price, 2)}</strong>
    </div>
  );
}

export function MarketChart({ points, compact = false, showDecisionMarkers = true, ariaLabel = 'Aktienkursverlauf' }: MarketChartProps) {
  const safePoints = points.length > 0 ? points : [{ id: 'empty', timestamp: 0, price: 0, kind: 'start' as const }];
  const prices = safePoints.map((point) => point.price);
  const minimum = Math.min(...prices);
  const maximum = Math.max(...prices);
  const padding = Math.max((maximum - minimum) * 0.25, maximum * 0.04, 1);
  const firstPrice = safePoints[0]?.price ?? 0;
  const lastPrice = safePoints.at(-1)?.price ?? firstPrice;
  const direction = lastPrice >= firstPrice ? 'positive' : 'negative';

  return (
    <div className={`market-chart market-chart--${direction}${compact ? ' market-chart--compact' : ''}`} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={safePoints} margin={{ top: 12, right: compact ? 6 : 18, left: compact ? -18 : 2, bottom: 0 }}>
          <defs>
            <linearGradient id={`marketFill-${direction}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.2} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(151, 166, 177, .12)" vertical={false} />
          <XAxis dataKey="timestamp" hide />
          <YAxis
            domain={[Math.max(0, minimum - padding), maximum + padding]}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#71808a', fontSize: compact ? 9 : 11 }}
            tickFormatter={(value: number) => new Intl.NumberFormat('de-CH', { notation: 'compact' }).format(value)}
            width={compact ? 45 : 62}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(230, 171, 64, .55)', strokeDasharray: '3 3' }} />
          <Area
            dataKey="price"
            type="monotone"
            stroke="currentColor"
            strokeWidth={2}
            fill={`url(#marketFill-${direction})`}
            isAnimationActive={false}
          />
          {showDecisionMarkers && safePoints.filter((point) => point.kind === 'decision').map((point) => (
            <ReferenceDot key={point.id} x={point.timestamp} y={point.price} r={4} fill="#e6ab40" stroke="#10171b" strokeWidth={2} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
