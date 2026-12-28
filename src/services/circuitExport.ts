import { CATALOG_MAP } from './componentCatalog';
import type { CircuitComponentItem, CircuitJSON, CircuitWire, ComponentKind, WireKind } from '../types/electronics';

function escapeXml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportCircuitJson(circuit: CircuitJSON, name: string): void {
  const safeName =
    name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'electromind_circuit';
  const payload = JSON.stringify({ name, exportedAt: new Date().toISOString(), ...circuit }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const VALID_WIRE_KINDS = new Set<WireKind>(['power', 'ground', 'signal', 'digital']);

export function parseImportedCircuitJson(rawText: string): {
  name: string;
  circuit: CircuitJSON;
} {
  if (rawText.length > 512_000) {
    throw new Error('JSON file is too large (max 500 KB).');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON syntax.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Circuit JSON must be an object.');
  }
  const obj = parsed as Record<string, unknown>;
  const rawComps = Array.isArray(obj.components) ? obj.components : [];
  const rawConns = Array.isArray(obj.connections) ? obj.connections : [];

  if (rawComps.length === 0) {
    throw new Error('Circuit JSON must contain at least one component.');
  }
  if (rawComps.length > 150) {
    throw new Error('Circuit exceeds maximum of 150 components.');
  }

  const components: CircuitComponentItem[] = [];
  const seenIds = new Set<string>();
  for (const item of rawComps) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const kind = String(c.type ?? '') as ComponentKind;
    if (!CATALOG_MAP.has(kind)) {
      throw new Error(`Unsupported component type: "${String(c.type ?? '')}"`);
    }
    const id = String(c.id ?? '').trim().slice(0, 48);
    if (!id || seenIds.has(id)) {
      throw new Error('Each component must have a unique id.');
    }
    seenIds.add(id);
    const posObj = (c.position ?? {}) as Record<string, unknown>;
    const x = Number.isFinite(Number(posObj.x)) ? Number(posObj.x) : 100;
    const y = Number.isFinite(Number(posObj.y)) ? Number(posObj.y) : 100;

    components.push({
      id,
      type: kind,
      label: String(c.label ?? id).slice(0, 24),
      value: Number.isFinite(Number(c.value)) ? Number(c.value) : 0,
      unit: String(c.unit ?? '').slice(0, 12),
      position: { x, y },
      rotation: Number.isFinite(Number(c.rotation)) ? Number(c.rotation) : 0,
      closed: typeof c.closed === 'boolean' ? c.closed : true,
      blown: typeof c.blown === 'boolean' ? c.blown : false,
      frequency: Number.isFinite(Number(c.frequency)) ? Number(c.frequency) : undefined,
      phase: Number.isFinite(Number(c.phase)) ? Number(c.phase) : undefined,
      tolerance: typeof c.tolerance === 'string' ? c.tolerance.slice(0, 12) : undefined,
      voltageRating: typeof c.voltageRating === 'string' ? c.voltageRating.slice(0, 16) : undefined,
      currentRating: typeof c.currentRating === 'string' ? c.currentRating.slice(0, 16) : undefined,
      forwardVoltage: Number.isFinite(Number(c.forwardVoltage)) ? Number(c.forwardVoltage) : undefined,
      ledColor: typeof c.ledColor === 'string' ? c.ledColor.slice(0, 16) : undefined,
      wiperPercent: Number.isFinite(Number(c.wiperPercent)) ? Number(c.wiperPercent) : undefined,
      logicState: c.logicState === 1 ? 1 : 0,
    });
  }

  const connections: CircuitWire[] = [];
  for (let i = 0; i < rawConns.length; i++) {
    const item = rawConns[i];
    if (!item || typeof item !== 'object') continue;
    const w = item as Record<string, unknown>;
    const source = String(w.source ?? '');
    const target = String(w.target ?? '');
    if (!seenIds.has(source) || !seenIds.has(target)) continue;
    const rawKind = String(w.wireKind ?? '') as WireKind;
    connections.push({
      id: String(w.id ?? `e_${i}`).slice(0, 48),
      source,
      sourceHandle: String(w.sourceHandle ?? 'b').slice(0, 16),
      target,
      targetHandle: String(w.targetHandle ?? 'a').slice(0, 16),
      wireKind: VALID_WIRE_KINDS.has(rawKind) ? rawKind : 'signal',
    });
  }

  return {
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 60) : 'Imported Circuit',
    circuit: { components, connections },
  };
}

export function buildSchematicSvg(circuit: CircuitJSON, name: string): string {
  const pad = 80;
  const xs = circuit.components.map((c) => c.position.x);
  const ys = circuit.components.map((c) => c.position.y);
  const minX = (xs.length ? Math.min(...xs) : 0) - pad;
  const minY = (ys.length ? Math.min(...ys) : 0) - pad;
  const maxX = (xs.length ? Math.max(...xs) : 500) + 200;
  const maxY = (ys.length ? Math.max(...ys) : 300) + 140;
  const width = Math.max(480, Math.round(maxX - minX));
  const height = Math.max(300, Math.round(maxY - minY));

  const compMap = new Map(circuit.components.map((c) => [c.id, c]));
  const wireStroke: Record<WireKind, string> = {
    power: '#f59e0b',
    ground: '#10b981',
    signal: '#38bdf8',
    digital: '#22d3ee',
  };

  const wiresSvg = circuit.connections
    .map((w) => {
      const s = compMap.get(w.source);
      const t = compMap.get(w.target);
      if (!s || !t) return '';
      const x1 = s.position.x - minX + 115;
      const y1 = s.position.y - minY + 42;
      const x2 = t.position.x - minX + 5;
      const y2 = t.position.y - minY + 42;
      const midX = (x1 + x2) / 2;
      const stroke = wireStroke[w.wireKind ?? 'signal'];
      return `<path d="M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round" />`;
    })
    .join('\n  ');

  const compsSvg = circuit.components
    .map((c) => {
      const x = c.position.x - minX;
      const y = c.position.y - minY;
      const entry = CATALOG_MAP.get(c.type);
      const valText =
        c.type === 'ground'
          ? '0 V ref'
          : c.type === 'logic_input'
            ? `IN=${c.logicState ?? 0}`
            : `${c.value}${c.unit ? ` ${c.unit}` : ''}`;
      return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="120" height="82" rx="8" fill="#111A2E" stroke="#334155" stroke-width="1.5" />
    <text x="60" y="22" text-anchor="middle" fill="#F8FAFC" font-family="Inter, sans-serif" font-size="11" font-weight="700">${escapeXml(c.label)}</text>
    <text x="60" y="46" text-anchor="middle" fill="#38BDF8" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">${escapeXml(entry?.shortName ?? c.type)}</text>
    <text x="60" y="67" text-anchor="middle" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="9.5">${escapeXml(valText)}</text>
  </g>`;
    })
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#0B1020" />
  <text x="20" y="28" fill="#F8FAFC" font-family="Space Grotesk, sans-serif" font-size="14" font-weight="700">${escapeXml(name)} — ElectroMind AI</text>
  ${wiresSvg}
  ${compsSvg}
</svg>`;
}

export function downloadSvgFile(svg: string, name: string): void {
  const safeName =
    name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'electromind_schematic';
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadPngFromSvg(svg: string, name: string): Promise<void> {
  const safeName =
    name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'electromind_schematic';
  const matchW = svg.match(/width="(\d+)"/);
  const matchH = svg.match(/height="(\d+)"/);
  const width = matchW ? Number(matchW[1]) : 960;
  const height = matchH ? Number(matchH[1]) : 540;
  const scale = 2;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to render SVG to PNG.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('PNG export failed.');
    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(pngUrl);
  } finally {
    URL.revokeObjectURL(url);
  }
}
