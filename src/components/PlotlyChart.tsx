import { useEffect, useRef, useState } from 'react';

interface PlotlyChartProps {
  data: Record<string, unknown>[];
  layout?: Record<string, unknown>;
  height?: number;
  className?: string;
}

export function PlotlyChart({ data, layout, height = 340, className = '' }: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let plotlyModule: typeof import('plotly.js-dist-min') | null = null;

    async function renderPlot() {
      const el = containerRef.current;
      if (!el) return;
      if (!plotlyModule) {
        plotlyModule = await import('plotly.js-dist-min');
      }
      if (!active || !containerRef.current) return;

      const baseLayout: Record<string, unknown> = {
        paper_bgcolor: 'rgba(13, 19, 34, 0)',
        plot_bgcolor: '#0b1120',
        font: {
          family: 'JetBrains Mono, ui-monospace, monospace',
          color: '#94a3b8',
          size: 11,
        },
        margin: { l: 58, r: 22, t: 30, b: 48 },
        xaxis: {
          gridcolor: '#1e293b',
          zerolinecolor: '#334155',
          linecolor: '#334155',
          tickfont: { color: '#94a3b8', size: 10 },
          titlefont: { color: '#cbd5e1', size: 11 },
        },
        yaxis: {
          gridcolor: '#1e293b',
          zerolinecolor: '#334155',
          linecolor: '#334155',
          tickfont: { color: '#94a3b8', size: 10 },
          titlefont: { color: '#cbd5e1', size: 11 },
        },
        legend: {
          orientation: 'h',
          y: 1.12,
          x: 0,
          font: { color: '#cbd5e1', size: 11 },
          bgcolor: 'rgba(0,0,0,0)',
        },
        hovermode: 'x unified',
        hoverlabel: {
          bgcolor: '#0d1322',
          bordercolor: '#334155',
          font: { family: 'JetBrains Mono, monospace', color: '#f8fafc', size: 11 },
        },
        ...layout,
      };

      const config = {
        responsive: true,
        displaylogo: false,
        modeBarButtonsToRemove: ['lasso2d', 'select2d'],
      };

      await plotlyModule.react(el, data, baseLayout, config);
      if (active) setReady(true);
    }

    renderPlot().catch((err) => {
      console.error('Plotly render failed:', err);
    });

    return () => {
      active = false;
    };
  }, [data, layout]);

  useEffect(() => {
    return () => {
      const el = containerRef.current;
      if (!el) return;
      import('plotly.js-dist-min')
        .then((P) => P.purge(el))
        .catch(() => {});
    };
  }, []);

  return (
    <div className={`relative w-full overflow-hidden rounded-lg border border-slate-800 bg-[#0b1120] ${className}`}>
      {!ready && (
        <div
          className="flex items-center justify-center text-xs font-mono text-slate-500"
          style={{ height }}
        >
          Rendering plot…
        </div>
      )}
      <div
        ref={containerRef}
        style={{ width: '100%', height: ready ? height : 0 }}
        aria-label="Interactive Plotly engineering chart"
      />
    </div>
  );
}
