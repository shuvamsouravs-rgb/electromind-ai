import { useCallback, useMemo, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Cable,
  CheckCircle2,
  Eraser,
  HelpCircle,
  MousePointer2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { CircuitNode, type CircuitNodeData } from '../components/CircuitNode';
import { CIRCUIT_PRESETS } from '../services/circuitPresets';
import { extractApiError, simulateDc } from '../services/api';
import type { CircuitJSON, ComponentKind, DcSimulationResult } from '../types/electronics';

const nodeTypes = { circuitComponent: CircuitNode };

const PALETTE: Array<{
  kind: ComponentKind;
  name: string;
  prefix: string;
  defaultValue: number;
  defaultUnit: string;
  units: string[];
}> = [
  { kind: 'dc_source', name: 'DC Source', prefix: 'V', defaultValue: 12, defaultUnit: 'V', units: ['mV', 'V'] },
  { kind: 'ac_source', name: 'AC Source', prefix: 'Vac', defaultValue: 5, defaultUnit: 'V', units: ['mV', 'V'] },
  { kind: 'resistor', name: 'Resistor', prefix: 'R', defaultValue: 1, defaultUnit: 'kΩ', units: ['Ω', 'kΩ', 'MΩ'] },
  { kind: 'capacitor', name: 'Capacitor', prefix: 'C', defaultValue: 10, defaultUnit: 'µF', units: ['nF', 'µF', 'mF'] },
  { kind: 'inductor', name: 'Inductor', prefix: 'L', defaultValue: 10, defaultUnit: 'mH', units: ['µH', 'mH', 'H'] },
  { kind: 'ground', name: 'Ground (GND)', prefix: 'GND', defaultValue: 0, defaultUnit: 'V', units: ['V'] },
];

interface Challenge {
  id: string;
  title: string;
  goal: string;
  hint: string;
  points: number;
  check: (c: CircuitJSON, sim: DcSimulationResult | null) => boolean;
}

const CHALLENGES: Challenge[] = [
  {
    id: 'voltage-divider',
    title: 'Build a Voltage Divider',
    goal: 'Place 1 DC Source, at least 2 Resistors, and 1 Ground, then run simulation.',
    hint: 'Connect V1 (+) -> R1 -> R2 -> GND, and wire V1 (-) to GND.',
    points: 50,
    check: (c, sim) =>
      Boolean(sim) &&
      c.components.some((x) => x.type === 'dc_source') &&
      c.components.filter((x) => x.type === 'resistor').length >= 2 &&
      c.components.some((x) => x.type === 'ground'),
  },
  {
    id: 'rc-circuit',
    title: 'Create an RC Charging Circuit',
    goal: 'Include a DC Source, a Resistor, a Capacitor, and Ground.',
    hint: 'Load the "RC Charging Circuit" preset or drag R and C from the palette.',
    points: 60,
    check: (c, sim) =>
      Boolean(sim) &&
      c.components.some((x) => x.type === 'dc_source') &&
      c.components.some((x) => x.type === 'resistor') &&
      c.components.some((x) => x.type === 'capacitor') &&
      c.components.some((x) => x.type === 'ground'),
  },
  {
    id: 'rlc-series',
    title: 'Create a Series RLC Circuit',
    goal: 'Combine a Resistor, Inductor, Capacitor, Source, and Ground.',
    hint: 'Add R, L, C, a Voltage Source, and Ground, then click Run Simulation.',
    points: 80,
    check: (c, sim) =>
      Boolean(sim) &&
      c.components.some((x) => x.type === 'resistor') &&
      c.components.some((x) => x.type === 'inductor') &&
      c.components.some((x) => x.type === 'capacitor') &&
      c.components.some((x) => x.type === 'ground'),
  },
];

function toFlow(circuit: CircuitJSON, animated: boolean): { nodes: Node<CircuitNodeData>[]; edges: Edge[] } {
  return {
    nodes: circuit.components.map((c) => ({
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
    })),
    edges: circuit.connections.map((w) => ({
      id: w.id,
      source: w.source,
      target: w.target,
      sourceHandle: w.sourceHandle,
      targetHandle: w.targetHandle,
      animated,
      style: { stroke: animated ? '#22D3EE' : '#3B82F6', strokeWidth: 2 },
    })),
  };
}

export function BuildAndLearnPage() {
  const prefersReduced = useReducedMotion();
  const initial = useMemo(() => toFlow(CIRCUIT_PRESETS[0].circuit, false), []);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<CircuitNodeData>>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initial.edges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<'select' | 'wire' | 'erase'>('select');
  const [wireStartId, setWireStartId] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<DcSimulationResult | null>(null);
  const [prevSimResult, setPrevSimResult] = useState<DcSimulationResult | null>(null);
  const [simError, setSimError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'understand' | 'steps' | 'whatif' | 'challenges'>('understand');
  const [showHintId, setShowHintId] = useState<string | null>(null);
  const [points, setPoints] = useState<number>(() => {
    const saved = localStorage.getItem('electromind_points');
    return saved ? Number(saved) || 0 : 0;
  });
  const [completedChallenges, setCompletedChallenges] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('electromind_challenges') || '[]');
    } catch {
      return [];
    }
  });

  const currentCircuit: CircuitJSON = useMemo(
    () => ({
      components: nodes.map((n) => ({
        id: n.id,
        type: n.data.kind,
        label: n.data.label,
        value: n.data.value,
        unit: n.data.unit,
        position: n.position,
        closed: n.data.closed,
        frequency: n.data.frequency,
      })),
      connections: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? 'a',
        targetHandle: e.targetHandle ?? 'b',
      })),
    }),
    [nodes, edges]
  );

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedId) ?? null, [nodes, selectedId]);

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            animated: Boolean(simResult),
            style: { stroke: '#3B82F6', strokeWidth: 2 },
          },
          eds
        )
      );
    },
    [setEdges, simResult]
  );

  const addComponent = (item: (typeof PALETTE)[number]) => {
    const count = nodes.filter((n) => n.data.kind === item.kind).length + 1;
    const id = `${item.prefix.toLowerCase()}_${Date.now()}`;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: 'circuitComponent',
        position: { x: 140 + (nds.length % 4) * 140, y: 100 + Math.floor(nds.length / 4) * 110 },
        data: {
          kind: item.kind,
          label: item.kind === 'ground' ? 'GND' : `${item.prefix}${count}`,
          value: item.defaultValue,
          unit: item.defaultUnit,
          closed: true,
          frequency: 1000,
        },
      },
    ]);
  };

  const loadPreset = (idx: number) => {
    const flow = toFlow(CIRCUIT_PRESETS[idx].circuit, false);
    setNodes(flow.nodes);
    setEdges(flow.edges);
    setSimResult(null);
    setSimError('');
    setSelectedId(null);
  };

  const handleRunSimulation = async () => {
    setLoading(true);
    setSimError('');
    try {
      const res = await simulateDc(currentCircuit, null);
      setPrevSimResult(simResult);
      setSimResult(res);
      setEdges((eds) => eds.map((e) => ({ ...e, animated: true, style: { stroke: '#22D3EE', strokeWidth: 2 } })));

      // Check challenges
      const newlyCompleted = CHALLENGES.filter(
        (ch) => !completedChallenges.includes(ch.id) && ch.check(currentCircuit, res)
      );
      if (newlyCompleted.length > 0) {
        const addedPoints = newlyCompleted.reduce((acc, c) => acc + c.points, 0);
        const nextPoints = points + addedPoints;
        const nextCompleted = [...completedChallenges, ...newlyCompleted.map((c) => c.id)];
        setPoints(nextPoints);
        setCompletedChallenges(nextCompleted);
        localStorage.setItem('electromind_points', String(nextPoints));
        localStorage.setItem('electromind_challenges', JSON.stringify(nextCompleted));
      }
    } catch (err) {
      setSimError(extractApiError(err, 'Simulation failed. Check that your circuit has a Ground and closed loop.'));
    } finally {
      setLoading(false);
    }
  };

  // Topology-derived educational summary
  const topologyAnalysis = useMemo(() => {
    const rCount = currentCircuit.components.filter((c) => c.type === 'resistor').length;
    const cCount = currentCircuit.components.filter((c) => c.type === 'capacitor').length;
    const lCount = currentCircuit.components.filter((c) => c.type === 'inductor').length;
    const hasDc = currentCircuit.components.some((c) => c.type === 'dc_source');
    const hasAc = currentCircuit.components.some((c) => c.type === 'ac_source');
    const hasGnd = currentCircuit.components.some((c) => c.type === 'ground');

    let circuitType = 'Custom Network';
    if (rCount >= 2 && cCount === 0 && lCount === 0 && hasDc) circuitType = 'DC Resistive / Voltage Divider Network';
    else if (rCount >= 1 && cCount >= 1 && lCount === 0) circuitType = 'RC First-Order Circuit';
    else if (rCount >= 1 && lCount >= 1 && cCount === 0) circuitType = 'RL First-Order Circuit';
    else if (rCount >= 1 && lCount >= 1 && cCount >= 1) circuitType = 'RLC Second-Order Circuit';

    const laws = ["Ohm's Law (V = I × R)", "Kirchhoff's Current Law (∑I_in = ∑I_out)", "Kirchhoff's Voltage Law (∑V = 0)"];
    if (cCount > 0) laws.push('Capacitor Current-Voltage Relation (I = C · dV/dt)');
    if (lCount > 0) laws.push('Inductor Voltage-Current Relation (V = L · dI/dt)');

    return { circuitType, rCount, cCount, lCount, hasDc, hasAc, hasGnd, laws };
  }, [currentCircuit]);

  return (
    <AppShell
      title="Build & Learn Lab"
      subtitle="Construct your own circuit, simulate real node voltages, and learn step-by-step from your design"
      actions={
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD]">
            <Award className="h-4 w-4 text-[#8B5CF6]" />
            <span>{points} pts</span>
          </div>
          <button
            onClick={handleRunSimulation}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            {loading ? 'Simulating…' : 'Run Simulation'}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: Component Library & Presets */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#151F33] p-4">
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">1. Component Library</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">Click to add components to the canvas</p>
            <div className="mt-3 grid grid-cols-2 lg:grid-cols-1 gap-2">
              {PALETTE.map((item) => (
                <button
                  key={item.kind}
                  onClick={() => addComponent(item)}
                  className="flex items-center justify-between rounded-lg border border-slate-700/80 bg-[#111A2E] px-3 py-2 text-left text-xs font-medium text-[#F8FAFC] hover:border-[#3B82F6] transition-colors cursor-pointer"
                >
                  <span>{item.name}</span>
                  <span className="font-mono text-[11px] text-[#22D3EE]">{item.prefix}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#151F33] p-4">
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">Starter Presets</h2>
            <div className="mt-3 space-y-2">
              {CIRCUIT_PRESETS.slice(0, 4).map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(idx)}
                  className="w-full rounded-lg border border-slate-700/80 bg-[#111A2E] px-3 py-2 text-left text-xs text-[#F8FAFC] hover:border-[#22D3EE]/60 transition-colors cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {selectedNode && (
            <div className="rounded-xl border border-[#3B82F6]/40 bg-[#151F33] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-white">
                  Edit {selectedNode.data.label}
                </h3>
                <button
                  onClick={() => {
                    setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
                    setEdges((eds) => eds.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id));
                    setSelectedId(null);
                  }}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer"
                  title="Delete component"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {selectedNode.data.kind !== 'ground' && (
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Value ({selectedNode.data.unit})
                  </label>
                  <input
                    type="number"
                    value={selectedNode.data.value}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setNodes((nds) =>
                        nds.map((n) =>
                          n.id === selectedNode.id ? { ...n, data: { ...n.data, value: val } } : n
                        )
                      );
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1020] px-3 py-1.5 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* CENTER + RIGHT: Canvas & 6-Step Learning Panel */}
        <div className="lg:col-span-9 space-y-5">
          {/* Dedicated Circuit Tool System Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#151F33] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mr-1">
                Tools:
              </span>
              {[
                { id: 'select', label: 'Select / Move', icon: MousePointer2 },
                { id: 'wire', label: 'Wire Tool', icon: Cable },
                { id: 'erase', label: 'Eraser', icon: Eraser },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setActiveTool(id as typeof activeTool);
                    setWireStartId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    activeTool === id
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-[#111A2E] text-[#94A3B8] hover:text-white border border-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <div className="text-xs text-[#22D3EE]">
              {activeTool === 'wire' &&
                (wireStartId
                  ? 'Click target component to complete wire'
                  : 'Click source component to start wiring (or drag handles)')}
              {activeTool === 'erase' && 'Click any component or wire to remove it'}
              {activeTool === 'select' && 'Drag components or click to edit values'}
            </div>
          </div>

          {/* Interactive Circuit Canvas */}
          <div className="h-[380px] rounded-xl border border-slate-800 bg-[#0B1020] overflow-hidden relative">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => {
                if (activeTool === 'erase') {
                  setNodes((nds) => nds.filter((n) => n.id !== node.id));
                  setEdges((eds) => eds.filter((e) => e.source !== node.id && e.target !== node.id));
                  if (selectedId === node.id) setSelectedId(null);
                  return;
                }
                if (activeTool === 'wire') {
                  if (!wireStartId) {
                    setWireStartId(node.id);
                  } else if (wireStartId !== node.id) {
                    setEdges((eds) =>
                      addEdge(
                        {
                          id: `w_${Date.now()}`,
                          source: wireStartId,
                          target: node.id,
                          animated: Boolean(simResult),
                          style: { stroke: '#22D3EE', strokeWidth: 2 },
                        },
                        eds
                      )
                    );
                    setWireStartId(null);
                  }
                  return;
                }
                setSelectedId(node.id);
              }}
              onEdgeClick={(_, edge) => {
                if (activeTool === 'erase') {
                  setEdges((eds) => eds.filter((e) => e.id !== edge.id));
                }
              }}
              nodeTypes={nodeTypes}
              fitView
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#1e293b" />
              <Controls />
            </ReactFlow>
            <button
              onClick={() => loadPreset(0)}
              className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#151F33]/90 px-3 py-1.5 text-xs text-slate-200 hover:bg-[#111A2E] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* Simulation Error or Success Banner */}
          {simError && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-semibold">Simulation Check</p>
                <p className="mt-0.5 text-rose-300/90">{simError}</p>
              </div>
            </div>
          )}

          {simResult && (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-[#14B8A6]/40 bg-[#151F33] p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#14B8A6]" />
                  <h3 className="font-display text-sm font-semibold text-white">
                    Simulation Results (Modified Nodal Analysis)
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#22D3EE]">
                  Total Power: {simResult.branches.reduce((acc, b) => acc + Math.abs(b.power), 0).toFixed(4)} W
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#0B1020] p-3">
                  <p className="font-semibold text-[#94A3B8] mb-2">Node Voltages</p>
                  <div className="space-y-1 font-mono">
                    {simResult.nodeVoltages.map((n) => (
                      <div key={n.nodeId} className="flex justify-between">
                        <span className="text-slate-300">{n.nodeId}</span>
                        <span className="text-[#22D3EE]">{n.voltage.toFixed(3)} V</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0B1020] p-3">
                  <p className="font-semibold text-[#94A3B8] mb-2">Branch Currents</p>
                  <div className="space-y-1 font-mono">
                    {simResult.branches.map((b) => (
                      <div key={b.label} className="flex justify-between">
                        <span className="text-slate-300">{b.label}</span>
                        <span className="text-[#14B8A6]">{(b.current * 1000).toFixed(3)} mA</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* 4-Tab Interactive Learning Panel */}
          <div className="rounded-xl border border-slate-800 bg-[#151F33] p-5">
            <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3 mb-4">
              {[
                { id: 'understand', label: '2. Understand Circuit', icon: Zap },
                { id: 'steps', label: '4. Learn Step-by-Step', icon: BookOpen },
                { id: 'whatif', label: '5. What-If Experiments', icon: Sparkles },
                { id: 'challenges', label: '6. Circuit Challenges', icon: Award },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id as typeof activeTab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === id
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-[#111A2E] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'understand' && (
              <div className="space-y-3 text-xs leading-relaxed text-slate-300">
                <p>
                  <strong className="text-white">Detected Circuit Type:</strong>{' '}
                  <span className="text-[#22D3EE]">{topologyAnalysis.circuitType}</span>
                </p>
                <p>
                  <strong className="text-white">Components:</strong> {currentCircuit.components.length} total (
                  {topologyAnalysis.rCount} Resistors, {topologyAnalysis.cCount} Capacitors, {topologyAnalysis.lCount} Inductors) ·{' '}
                  {currentCircuit.connections.length} wire connections.
                </p>
                <div>
                  <strong className="text-white">Applicable Electrical Laws:</strong>
                  <ul className="mt-1.5 list-disc list-inside space-y-1 text-[#94A3B8]">
                    {topologyAnalysis.laws.map((law) => (
                      <li key={law}>{law}</li>
                    ))}
                  </ul>
                </div>
                {!topologyAnalysis.hasGnd && (
                  <p className="text-amber-300">
                    Tip: Add a Ground (GND) node so the simulation engine has a 0 V reference.
                  </p>
                )}
              </div>
            )}

            {activeTab === 'steps' && (
              <ol className="space-y-2.5 text-xs text-slate-300 list-decimal list-inside">
                <li>
                  <strong className="text-white">What the circuit does:</strong> This is a{' '}
                  {topologyAnalysis.circuitType.toLowerCase()} with {currentCircuit.components.length} elements.
                </li>
                <li>
                  <strong className="text-white">How current flows:</strong> Current leaves the positive terminal of the voltage source, splits or flows through connected branches, and returns to Ground (0 V).
                </li>
                <li>
                  <strong className="text-white">How voltage is distributed:</strong> By Kirchhoff&apos;s Voltage Law, the sum of voltage drops across passive components equals the source voltage.
                </li>
                <li>
                  <strong className="text-white">Required formulas:</strong> V = I × R, P = V × I, and KCL at every non-reference node.
                </li>
                <li>
                  <strong className="text-white">Simulation result:</strong>{' '}
                  {simResult
                    ? `Total power dissipated is ${simResult.branches.reduce((acc, b) => acc + Math.abs(b.power), 0).toFixed(4)} W across ${simResult.branches.length} branches.`
                    : 'Click "Run Simulation" above to compute exact node voltages and branch currents.'}
                </li>
              </ol>
            )}

            {activeTab === 'whatif' && (
              <div className="space-y-3 text-xs text-slate-300">
                <p className="text-[#94A3B8]">
                  Select any component on the canvas, change its value in the left panel, and click{' '}
                  <strong className="text-white">Run Simulation</strong> again to compare Before vs. After!
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-slate-800 bg-[#0B1020] p-3">
                    <p className="font-semibold text-white">Try asking yourself:</p>
                    <ul className="mt-2 space-y-1.5 text-[#94A3B8] list-disc list-inside">
                      <li>What happens to branch current if you double a resistor&apos;s value?</li>
                      <li>What happens to total power if you halve the supply voltage?</li>
                    </ul>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0B1020] p-3">
                    <p className="font-semibold text-white">Before vs. After Power</p>
                    <p className="mt-2 font-mono text-[#22D3EE]">
                      Previous: {prevSimResult ? `${prevSimResult.branches.reduce((acc, b) => acc + Math.abs(b.power), 0).toFixed(4)} W` : '—'}
                    </p>
                    <p className="mt-1 font-mono text-[#14B8A6]">
                      Current: {simResult ? `${simResult.branches.reduce((acc, b) => acc + Math.abs(b.power), 0).toFixed(4)} W` : '—'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'challenges' && (
              <div className="space-y-3">
                {CHALLENGES.map((ch) => {
                  const done = completedChallenges.includes(ch.id);
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-lg border p-3.5 text-xs ${
                        done
                          ? 'border-[#14B8A6]/50 bg-[#14B8A6]/10'
                          : 'border-slate-800 bg-[#0B1020]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-white">
                          {done ? '✓ ' : ''}
                          {ch.title}
                        </p>
                        <span className="font-mono text-[#8B5CF6]">+{ch.points} pts</span>
                      </div>
                      <p className="mt-1 text-[#94A3B8]">{ch.goal}</p>
                      <button
                        onClick={() => setShowHintId(showHintId === ch.id ? null : ch.id)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#22D3EE] hover:underline cursor-pointer"
                      >
                        <HelpCircle className="h-3 w-3" />
                        {showHintId === ch.id ? 'Hide Hint' : 'Show Hint'}
                      </button>
                      {showHintId === ch.id && (
                        <p className="mt-1.5 text-[11px] text-amber-300/90">{ch.hint}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
