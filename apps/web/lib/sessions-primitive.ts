import type {
  IChartApi,
  ISeriesApi,
  ISeriesPrimitive,
  Logical,
  SeriesAttachedParameter,
  Time,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
} from 'lightweight-charts';

export interface SessionZoneData {
  name: 'Tokyo' | 'London' | 'New York';
  startIdx: number;
  endIdx: number;
  high: number;
  low: number;
}

class SessionsPaneRenderer implements IPrimitivePaneRenderer {
  private readonly zones: SessionZoneData[];
  private readonly chart: IChartApi;
  private readonly series: ISeriesApi<'Candlestick'>;

  constructor(zones: SessionZoneData[], chart: IChartApi, series: ISeriesApi<'Candlestick'>) {
    this.zones = zones;
    this.chart = chart;
    this.series = series;
  }

  draw(target: {
    useBitmapCoordinateSpace: (cb: (scope: {
      context: CanvasRenderingContext2D;
      bitmapSize: { width: number; height: number };
      horizontalPixelRatio: number;
      verticalPixelRatio: number;
    }) => void) => void;
  }) {
    if (this.zones.length === 0) return;

    target.useBitmapCoordinateSpace(({ context, bitmapSize, horizontalPixelRatio, verticalPixelRatio }) => {
      const ts = this.chart.timeScale();
      const vr = ts.getVisibleLogicalRange();
      if (!vr) return;

      const logicalToBitmapX = (idx: number): number => {
        const exact = ts.logicalToCoordinate(idx as Logical);
        if (exact != null) return exact * horizontalPixelRatio;
        if (idx < vr.from) return 0;
        if (idx > vr.to) return bitmapSize.width;
        return ((idx - vr.from) / Math.max(1, vr.to - vr.from)) * bitmapSize.width;
      };

      context.save();
      for (const z of this.zones) {
        if (z.endIdx < vr.from || z.startIdx > vr.to) continue;

        const x1 = logicalToBitmapX(z.startIdx);
        const x2 = logicalToBitmapX(z.endIdx);
        const yHighCss = this.series.priceToCoordinate(z.high);
        const yLowCss = this.series.priceToCoordinate(z.low);
        if (yHighCss == null || yLowCss == null) continue;

        const y1 = yHighCss * verticalPixelRatio;
        const y2 = yLowCss * verticalPixelRatio;
        const left = Math.min(x1, x2);
        const width = Math.max(4 * horizontalPixelRatio, Math.abs(x2 - x1));
        const top = Math.min(y1, y2);
        const height = Math.max(6 * verticalPixelRatio, Math.abs(y2 - y1));

        const fill =
          z.name === 'Tokyo'
            ? 'rgba(139, 92, 246, 0.12)'
            : z.name === 'London'
              ? 'rgba(244, 63, 94, 0.12)'
              : 'rgba(16, 185, 129, 0.12)';
        const stroke =
          z.name === 'Tokyo'
            ? 'rgba(139, 92, 246, 0.55)'
            : z.name === 'London'
              ? 'rgba(244, 63, 94, 0.55)'
              : 'rgba(16, 185, 129, 0.55)';

        context.fillStyle = fill;
        context.fillRect(left, top, width, height);

        context.strokeStyle = stroke;
        context.lineWidth = Math.max(1, horizontalPixelRatio);
        context.strokeRect(left, top, width, height);

        const shortName = z.name === 'Tokyo' ? 'TOK' : z.name === 'London' ? 'LDN' : 'NY';
        const fullLabel = `${z.name} (${z.high.toFixed(1)} / ${z.low.toFixed(1)})`;
        const label =
          width >= 145 * horizontalPixelRatio
            ? fullLabel
            : width >= 62 * horizontalPixelRatio
              ? z.name
              : width >= 26 * horizontalPixelRatio
                ? shortName
                : '';

        if (label) {
          context.save();
          context.beginPath();
          context.rect(left, top, width, height);
          context.clip();
          context.fillStyle = stroke;
          context.font = `bold ${Math.round(10 * horizontalPixelRatio)}px monospace`;
          context.fillText(
            label,
            left + 5 * horizontalPixelRatio,
            Math.max(12 * verticalPixelRatio, top + 12 * verticalPixelRatio)
          );
          context.restore();
        }
      }
      context.restore();
    });
  }
}

/**
 * Lightweight Charts Series Primitive for Tokyo / London / New York session boxes.
 * Draws directly inside Lightweight Charts' own synchronous canvas frame so
 * session boxes stay 100% welded to candles on pan, zoom, and Y-axis drag.
 */
export class SessionsKillzonePrimitive implements ISeriesPrimitive<Time> {
  private zones: SessionZoneData[] = [];
  private chart: IChartApi | null = null;
  private series: ISeriesApi<'Candlestick'> | null = null;
  private requestUpdate?: () => void;

  attached(param: SeriesAttachedParameter<Time>) {
    this.chart = param.chart;
    this.series = param.series as ISeriesApi<'Candlestick'>;
    this.requestUpdate = param.requestUpdate;
  }

  detached() {
    this.chart = null;
    this.series = null;
    this.requestUpdate = undefined;
  }

  setZones(zones: SessionZoneData[]) {
    this.zones = zones;
    this.requestUpdate?.();
  }

  paneViews(): readonly IPrimitivePaneView[] {
    if (!this.chart || !this.series || this.zones.length === 0) return [];
    const chart = this.chart;
    const series = this.series;
    const zones = this.zones;
    return [
      {
        zOrder: () => 'bottom',
        renderer: () => new SessionsPaneRenderer(zones, chart, series),
      },
    ];
  }
}
