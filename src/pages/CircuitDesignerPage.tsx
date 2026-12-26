import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  CheckCircle2,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  AlertTriangle,
} from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { CircuitNode, type CircuitNodeData } from '../components/CircuitNode';
import { CIRCUIT_PRESETS } from '../services/circuitPresets';
import {
  createCircuit,
  extractApiError,
  fetchCircuits,
  updateCircuit,
  validateCircuit,
} from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type {
  CircuitJSON,
  ComponentKind,
  SavedCircuitRecord,
  TopologyValidationResult,
} from '../types/electronics';

const COMPONENT_PALETTE: Array<{
  kind: ComponentKind;
  name: string;
  prefix: string;
  defaultValue: number;
  defaultUnit: string;
  units: string[];
}> = [
  { kind: 'resistor', name: 'Resistor', prefix: 'R', defaultValue: 1, defaultUnit: 'kΩ', units: ['Ω', 'kΩ', 'MΩ'] },
  { kind: 'capacitor', name: 'Capacitor', prefix: 'C', defaultValue: 1, defaultUnit: 'µF', units: ['pF', 'nF', 'µF', 'mF', 'F'] },
  { kind: 'inductor', name: 'Inductor', prefix: 'L', defaultValue: 10, defaultUnit: 'mH', units: ['µH', 'mH', 'H'] },
  { kind: 'dc_source', name: 'DC Voltage Source', prefix: 'V', defaultValue: 12, defaultUnit: 'V', units: ['mV', 'V', 'kV'] },
  { kind: 'ac_source', name: 'AC Voltage Source', prefix: 'Vac', defaultValue: 5, defaultUnit: 'V', units: ['mV', 'V'] },
  { kind: 'switch', name: 'SPST Switch', prefix: 'SW', defaultValue: 0, defaultUnit: '', units: [''] },
  { kind: 'ground', name: 'Ground (GND)', prefix: 'GND', defaultValue: 0, defaultUnit: 'V', units: ['V'] },
];

const nodeTypes = {
  circuitComponent: CircuitNode,
};

function circuitToFlow(circuit: CircuitJSON): { nodes: Node<CircuitNodeData>[]; edges: Edge[] } {
  const nodes: Node<CircuitNodeData>[] = circuit.components.map((c) => ({
    id: c.id,
    type: 'circuitComponent',
    position: c.position,
    data: {
      kind: c.type,
      label: c.label,
      value: c.value,
      unit: c.unit,
      closed: c.closed ?? true,
      frequency: c.frequency ?? 1000,
    },
  }));
  const edges: Edge[] = circuit.connections.map((w) => ({
    id: w.id,
    source: w.source,
    sourceHandle: w.sourceHandle,
    target: w.target,
    targetHandle: w.targetHandle,
    type: 'smoothstep',
  }));
  return { nodes, edges };
}

function flowToCircuit(nodes: Node<CircuitNodeData>[], edges: Edge[]): CircuitJSON {
  return {
    components: nodes.map((n) => ({
      id: n.id,
      type: n.data.kind,
      label: n.data.label,
      value: Number(n.data.value) || 0,
      unit: n.data.unit,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      closed: n.data.closed,
      frequency: n.data.frequency,
    })),
    connections: edges.map((e) => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle ?? 'b',
      target: e.target,
      targetHandle: e.targetHandle ?? 'a',
    })),
  };
}

export function CircuitDesignerPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialState = (location.state as { circuit?: CircuitJSON; circuitId?: number; circuitName?: string } | null) ?? null;

  const startingCircuit = initialState?.circuit ?? CIRCUIT_PRESETS[0].circuit;
  const initialFlow = useMemo(() => circuitToFlow(startingCircuit), []);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<CircuitNodeData>>(initialFlow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialFlow.edges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const [circuitId, setCircuitId] = useState<number | null>(initialState?.circuitId ?? null);
  const [circuitName, setCircuitName] = useState(initialState?.circuitName ?? 'DC Voltage Divider');
  const [description, setDescription] = useState('Interactive schematic ready for Modified Nodal Analysis.');
  const [savedCircuits, setSavedCircuits] = useState<SavedCircuitRecord[]>([]);

  const [validation, setValidation] = useState<TopologyValidationResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Undo / Redo snapshot stack
  const historyRef = useRef<Array<{ nodes: Node<CircuitNodeData>[]; edges: Edge[] }>>([
    { nodes: initialFlow.nodes, edges: initialFlow.edges },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const pushSnapshot = useCallback(
    (nextNodes: Node<CircuitNodeData>[], nextEdges: Edge[]) => {
      const sliced = historyRef.current.slice(0, historyIndex + 1);
      sliced.push({
        nodes: nextNodes.map((n) => ({ ...n, data: { ...n.data }, position: { ...n.position } })),
        edges: nextEdges.map((e) => ({ ...e })),
      });
      if (sliced.length > 30) sliced.shift();
      historyRef.current = sliced;
      setHistoryIndex(sliced.length - 1);
    },
    [historyIndex]
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchCircuits()
      .then(setSavedCircuits)
      .catch(() => {});
  }, [isAuthenticated]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => {
        const next = addEdge({ ...connection, type: 'smoothstep' }, eds);
        pushSnapshot(nodes, next);
        return next;
      });
      setValidation(null);
    },
    [nodes, pushSnapshot, setEdges]
  );

  const addComponent = (kind: ComponentKind) => {
    const meta = COMPONENT_PALETTE.find((p) => p.kind === kind)!;
    const count = nodes.filter((n) => n.data.kind === kind).length + 1;
    const id = `${meta.prefix}${Date.now().toString().slice(-4)}`;
    const newNode: Node<CircuitNodeData> = {
      id,
      type: 'circuitComponent',
      position: { x: 180 + (nodes.length % 4) * 110, y: 120 + (nodes.length % 3) * 90 },
      data: {
        kind,
        label: `${meta.prefix}${count}`,
        value: meta.defaultValue,
        unit: meta.defaultUnit,
        closed: true,
        frequency: kind === 'ac_source' ? 1000 : undefined,
      },
    };
    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    pushSnapshot(nextNodes, edges);
    setValidation(null);
  };

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const updateSelectedNode = (patch: Partial<CircuitNodeData>) => {
    if (!selectedNodeId) return;
    const nextNodes = nodes.map((n) =>
      n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n
    );
    setNodes(nextNodes);
    setValidation(null);
  };

  const deleteSelection = () => {
    if (selectedNodeId) {
      const nextNodes = nodes.filter((n) => n.id !== selectedNodeId);
      const nextEdges = edges.filter(
        (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
      );
      setNodes(nextNodes);
      setEdges(nextEdges);
      setSelectedNodeId(null);
      pushSnapshot(nextNodes, nextEdges);
      setValidation(null);
    } else if (selectedEdgeId) {
      const nextEdges = edges.filter((e) => e.id !== selectedEdgeId);
      setEdges(nextEdges);
      setSelectedEdgeId(null);
      pushSnapshot(nodes, nextEdges);
      setValidation(null);
    }
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const snap = historyRef.current[nextIdx];
    setNodes(snap.nodes);
    setEdges(snap.edges);
    setHistoryIndex(nextIdx);
  };

  const handleRedo = () => {
    if (historyIndex >= historyRef.current.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = historyRef.current[nextIdx];
    setNodes(snap.nodes);
    setEdges(snap.edges);
    setHistoryIndex(nextIdx);
  };

  const loadCircuit = (circuit: CircuitJSON, name: string, desc: string, id: number | null) => {
    const flow = circuitToFlow(circuit);
    setNodes(flow.nodes);
    setEdges(flow.edges);
    setCircuitName(name);
    setDescription(desc);
    setCircuitId(id);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setValidation(null);
    historyRef.current = [{ nodes: flow.nodes, edges: flow.edges }];
    setHistoryIndex(0);
    setStatusMessage({ type: 'ok', text: `Loaded "${name}".` });
  };

  const handleReset = () => {
    setNodes([]);
    setEdges([]);
    setCircuitId(null);
    setCircuitName('Untitled Circuit');
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setValidation(null);
    pushSnapshot([], []);
  };

  const handleValidate = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await validateCircuit(flowToCircuit(nodes, edges));
      setValidation(res);
    } catch (err) {
      setStatusMessage({ type: 'error', text: extractApiError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      setStatusMessage({ type: 'error', text: 'Sign in first to save circuits to your SQLite account.' });
      return;
    }
    setBusy(true);
    setStatusMessage(null);
    try {
      const circuitJson = flowToCircuit(nodes, edges);
      if (circuitId) {
        await updateCircuit(circuitId, { circuitName, description, circuitJson });
        setStatusMessage({ type: 'ok', text: `Updated "${circuitName}".` });
      } else {
        const created = await createCircuit({ circuitName, description, circuitJson });
        setCircuitId(created.id);
        setStatusMessage({ type: 'ok', text: `Saved "${circuitName}" to database.` });
      }
      const list = await fetchCircuits();
      setSavedCircuits(list);
    } catch (err) {
      setStatusMessage({ type: 'error', text: extractApiError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleSimulate = () => {
    navigate('/simulator', {
      state: {
        mode: 'dc',
        circuit: flowToCircuit(nodes, edges),
        circuitId,
        circuitName,
      },
    });
  };

  const selectedPaletteMeta = selectedNode
    ? COMPONENT_PALETTE.find((p) => p.kind === selectedNode.data.kind)
    : null;

  return (
    <AppShell
      title="Circuit Designer"
      subtitle="Interactive schematic canvas with real-time topology validation"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            title="Undo"
            className="rounded-lg border border-slate-700 bg-[#0D1322] p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={historyIndex >= historyRef.current.length - 1}
            title="Redo"
            className="rounded-lg border border-slate-700 bg-[#0D1322] p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            onClick={handleSave}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1322] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            onClick={handleSimulate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            Simulate DC
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Component Palette & Presets */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
            <h2 className="text-xs font-semibold text-slate-300 mb-3">Component Library</h2>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
              {COMPONENT_PALETTE.map((item) => (
                <button
                  key={item.kind}
                  onClick={() => addComponent(item.kind)}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white transition-colors"
                >
                  <span>{item.name}</span>
                  <span className="font-mono text-[11px] text-cyan-400">+ {item.prefix}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4 space-y-3">
            <h2 className="text-xs font-semibold text-slate-300">Load Preset Template</h2>
            <div className="space-y-1.5">
              {CIRCUIT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => loadCircuit(preset.circuit, preset.name, preset.description, null)}
                  className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-left hover:border-blue-500/40 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-100">{preset.name}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{preset.description}</p>
                </button>
              ))}
            </div>
          </div>

          {isAuthenticated && savedCircuits.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4 space-y-2">
              <h2 className="text-xs font-semibold text-slate-300">Your Saved Circuits</h2>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {savedCircuits.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => loadCircuit(c.circuitJson, c.circuitName, c.description, c.id)}
                    className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2 text-left text-xs text-slate-200 hover:border-blue-500/40 truncate"
                  >
                    {c.circuitName}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Center Schematic Canvas */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-3 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={circuitName}
              onChange={(e) => setCircuitName(e.target.value)}
              aria-label="Circuit name"
              className="flex-1 min-w-[160px] rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-sm font-medium text-white focus:border-blue-500 focus:outline-none"
            />
            <button
              onClick={handleValidate}
              disabled={busy}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
            >
              Validate
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div className="h-[520px] rounded-xl border border-slate-800 bg-[#070B14] overflow-hidden">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_e, node) => {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
              }}
              onEdgeClick={(_e, edge) => {
                setSelectedEdgeId(edge.id);
                setSelectedNodeId(null);
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
              fitView
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#1e293b" />
              <Controls />
              <MiniMap nodeColor="#06b6d4" maskColor="rgba(7, 11, 20, 0.7)" />
            </ReactFlow>
          </div>

          <p className="text-xs text-slate-500">
            Tip: Drag from a cyan right terminal (b) to another component’s left terminal (a) or Ground (g) to create wires. Click any node to edit its value.
          </p>

          {statusMessage && (
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs ${
                statusMessage.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {validation && (
            <div
              className={`rounded-xl border p-4 text-xs space-y-2 ${
                validation.valid
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {validation.valid ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                )}
                <span>
                  {validation.valid
                    ? `Topology valid (${validation.nodeCount} electrical nodes, ${validation.componentCount} components)`
                    : 'Topology validation found issues'}
                </span>
              </div>
              {validation.errors.map((err, i) => (
                <p key={i} className="text-rose-300">• {err}</p>
              ))}
              {validation.warnings.map((w, i) => (
                <p key={i} className="text-amber-300">• {w}</p>
              ))}
            </div>
          )}
        </div>

        {/* Right Property Inspector */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-300">Component Properties</h2>
              {(selectedNodeId || selectedEdgeId) && (
                <button
                  onClick={deleteSelection}
                  className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>

            {selectedNode ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Type</label>
                  <p className="font-mono text-xs text-cyan-300 uppercase">{selectedNode.data.kind.replace('_', ' ')}</p>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Label</label>
                  <input
                    type="text"
                    value={selectedNode.data.label}
                    onChange={(e) => updateSelectedNode({ label: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {selectedNode.data.kind !== 'ground' && selectedNode.data.kind !== 'switch' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Value</label>
                      <input
                        type="number"
                        step="any"
                        value={selectedNode.data.value}
                        onChange={(e) => updateSelectedNode({ value: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Unit</label>
                      <select
                        value={selectedNode.data.unit}
                        onChange={(e) => updateSelectedNode({ unit: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                      >
                        {(selectedPaletteMeta?.units ?? [selectedNode.data.unit]).map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedNode.data.kind === 'switch' && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1.5">Switch State</label>
                    <button
                      onClick={() => updateSelectedNode({ closed: selectedNode.data.closed === false })}
                      className={`w-full rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        selectedNode.data.closed === false
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                          : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                      }`}
                    >
                      {selectedNode.data.closed === false ? 'Open (Click to Close)' : 'Closed (Click to Open)'}
                    </button>
                  </div>
                )}

                {selectedNode.data.kind === 'ac_source' && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Frequency (Hz)</label>
                    <input
                      type="number"
                      min="1"
                      value={selectedNode.data.frequency ?? 1000}
                      onChange={(e) => updateSelectedNode({ frequency: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            ) : selectedEdgeId ? (
              <p className="text-xs text-slate-400">
                Wire <span className="font-mono text-slate-200">{selectedEdgeId}</span> selected. Click Delete to remove it.
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                Select any component or wire on the canvas to inspect or modify its properties.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-4 space-y-2">
            <h2 className="text-xs font-semibold text-slate-300">Description</h2>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500 pt-1">
              <span>{nodes.length} components</span>
              <span>{edges.length} wires</span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
