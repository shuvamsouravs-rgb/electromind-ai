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
        paper_bgcolor: 'rgba(22, 11, 43, 0)',
        plot_bgcolor: 'rgba(16, 8, 34, 0.72)',
        font: {
          family: 'JetBrains Mono, ui-monospace, monospace',
          color: '#c4b5fd',
          size: 11,
        },
        margin: { l: 58, r: 22, t: 30, b: 48 },
        xaxis: {
          gridcolor: 'rgba(196, 181, 253, 0.14)',
          zerolinecolor: 'rgba(168, 85, 247, 0.35)',
          linecolor: 'rgba(196, 181, 253, 0.24)',
          tickfont: { color: '#c4b5fd', size: 10 },
          titlefont: { color: '#e9ddfe', size: 11 },
        },
        yaxis: {
          gridcolor: 'rgba(196, 181, 253, 0.14)',
          zerolinecolor: 'rgba(168, 85, 247, 0.35)',
          linecolor: 'rgba(196, 181, 253, 0.24)',
          tickfont: { color: '#c4b5fd', size: 10 },
          titlefont: { color: '#e9ddfe', size: 11 },
        },
        legend: {
          orientation: 'h',
          y: 1.12,
          x: 0,
          font: { color: '#e9ddfe', size: 11 },
          bgcolor: 'rgba(0,0,0,0)',
        },
        hovermode: 'x unified',
        hoverlabel: {
          bgcolor: '#20103D',
          bordercolor: '#A855F7',
          font: { family: 'JetBrains Mono, monospace', color: '#F5F3FF', size: 11 },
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
    <div className={`relative w-full overflow-hidden rounded-xl border border-violet-300/20 bg-[#130826]/75 ${className}`}>
      {!ready && (
        <div
          className="flex items-center justify-center text-xs font-mono text-violet-300/70"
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
