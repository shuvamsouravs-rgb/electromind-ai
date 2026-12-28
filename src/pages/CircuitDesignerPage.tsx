import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { useLocation } from 'react-router-dom';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  ClipboardPaste,
  Clock,
  Download,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Maximize2,
  Play,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Sliders,
  Square,
  Trash2,
  Undo2,
  Upload,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { CircuitNode, type CircuitNodeData } from '../components/CircuitNode';
import { CircuitWireEdge, type CircuitWireEdgeData } from '../components/CircuitWireEdge';
import { ComponentSymbol } from '../components/ComponentSymbol';
import { PlotlyChart } from '../components/PlotlyChart';
import { FloatingGlassWindow } from '../components/FloatingGlassWindow';
import {
  CATEGORY_META,
  COMPONENT_CATALOG,
  getCatalogEntry,
} from '../services/componentCatalog';
import { CIRCUIT_PRESETS } from '../services/circuitPresets';
import { DIGITAL_KINDS, simulateDigitalCircuit } from '../services/digitalEngine';
import { buildCircuitExplanation } from '../services/circuitExplainer';
import {
  buildSchematicSvg,
  downloadPngFromSvg,
  downloadSvgFile,
  exportCircuitJson,
  parseImportedCircuitJson,
} from '../services/circuitExport';
import {
  createCircuit,
  extractApiError,
  fetchCircuits,
  simulateDc,
  updateCircuit,
  validateCircuit,
} from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type {
  CircuitJSON,
  ComponentCategory,
  ComponentKind,
  DcSimulationResult,
  DigitalSimulationResult,
  SavedCircuitRecord,
  TopologyValidationResult,
  WireKind,
} from '../types/electronics';

const nodeTypes = { circuitComponent: CircuitNode };
const edgeTypes = { circuitWire: CircuitWireEdge };

const SUPPORT_BADGE: Record<string, { label: string; cls: string }> = {
  analog_mna: { label: 'MNA', cls: 'text-emerald-400' },
  digital_logic: { label: 'DIG', cls: 'text-cyan-400' },
  filter_model: { label: 'FLT', cls: 'text-sky-400' },
  visual_only: { label: 'VIS', cls: 'text-amber-400' },
};

const UNIT_SCALE: Record<string, number> = {
  Ω: 1,
  kΩ: 1e3,
  MΩ: 1e6,
  pF: 1e-12,
  nF: 1e-9,
  µF: 1e-6,
  mF: 1e-3,
  F: 1,
  µH: 1e-6,
  mH: 1e-3,
  H: 1,
};

function circuitToFlow(circuit: CircuitJSON): {
  nodes: Node<CircuitNodeData>[];
  edges: Edge<CircuitWireEdgeData>[];
} {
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
      blown: c.blown ?? false,
      frequency: c.frequency ?? 1000,
      phase: c.phase ?? 0,
      rotation: c.rotation ?? 0,
      tolerance: c.tolerance,
      voltageRating: c.voltageRating,
      currentRating: c.currentRating,
      forwardVoltage: c.forwardVoltage,
      ledColor: c.ledColor ?? 'cyan',
      wiperPercent: c.wiperPercent ?? 50,
      logicState: c.logicState ?? 0,
    },
  }));
  const edges: Edge<CircuitWireEdgeData>[] = circuit.connections.map((w) => ({
    id: w.id,
    source: w.source,
    sourceHandle: w.sourceHandle,
    target: w.target,
    targetHandle: w.targetHandle,
    type: 'circuitWire',
    data: { wireKind: w.wireKind ?? 'signal' },
  }));
  return { nodes, edges };
}

function flowToCircuit(
  nodes: Node<CircuitNodeData>[],
  edges: Edge<CircuitWireEdgeData>[]
): CircuitJSON {
  return {
    components: nodes.map((n) => ({
      id: n.id,
      type: n.data.kind,
      label: n.data.label,
      value: Number(n.data.value) || 0,
      unit: n.data.unit,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      rotation: n.data.rotation ?? 0,
      closed: n.data.closed,
      blown: n.data.blown,
      frequency: n.data.frequency,
      phase: typeof n.data.phase === 'number' ? n.data.phase : undefined,
      tolerance: typeof n.data.tolerance === 'string' ? n.data.tolerance : undefined,
      voltageRating: typeof n.data.voltageRating === 'string' ? n.data.voltageRating : undefined,
      currentRating: typeof n.data.currentRating === 'string' ? n.data.currentRating : undefined,
      forwardVoltage: n.data.forwardVoltage,
      ledColor: n.data.ledColor,
      wiperPercent: n.data.wiperPercent,
      logicState: n.data.logicState,
    })),
    connections: edges.map((e) => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle ?? 'b',
      target: e.target,
      targetHandle: e.targetHandle ?? 'a',
      wireKind: e.data?.wireKind ?? 'signal',
    })),
  };
}

function formatCurrentShort(amps: number): string {
  const abs = Math.abs(amps);
  if (abs < 1e-6) return '0 mA';
  if (abs < 1e-3) return `${(amps * 1e6).toFixed(1)} µA`;
  if (abs < 1) return `${(amps * 1e3).toFixed(2)} mA`;
  return `${amps.toFixed(3)} A`;
}

function StudioDesignerInner() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const { zoomIn, zoomOut, fitView, screenToFlowPosition } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialState =
    (location.state as {
      circuit?: CircuitJSON;
      circuitId?: number;
      circuitName?: string;
      mode?: 'analog' | 'digital';
    } | null) ?? null;

  const startingPreset = CIRCUIT_PRESETS[2]; // LED Circuit showcases animations cleanly on load
  const startingCircuit = initialState?.circuit ?? startingPreset.circuit;
  const startingMode: 'analog' | 'digital' =
    initialState?.mode ??
    (startingCircuit.components.some((c) => DIGITAL_KINDS.has(c.type)) ? 'digital' : 'analog');
  const initialFlow = useMemo(() => circuitToFlow(startingCircuit), []);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<CircuitNodeData>>(initialFlow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge<CircuitWireEdgeData>>(initialFlow.edges);
  const [mode, setMode] = useState<'analog' | 'digital'>(startingMode);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const [circuitId, setCircuitId] = useState<number | null>(initialState?.circuitId ?? null);
  const [circuitName, setCircuitName] = useState(initialState?.circuitName ?? startingPreset.name);
  const [description, setDescription] = useState(startingPreset.description);
  const [savedCircuits, setSavedCircuits] = useState<SavedCircuitRecord[]>([]);

  // Palette & UI panels
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ComponentCategory | 'all'>('passive');
  const [rightTab, setRightTab] = useState<'props' | 'learn'>('props');
  const [bottomTab, setBottomTab] = useState<'output' | 'issues' | 'truth' | 'scope'>('output');
  const [bottomOpen, setBottomOpen] = useState(true);
  const [openModal, setOpenModal] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [hoveredKind, setHoveredKind] = useState<ComponentKind | null>(null);
  const [popWindows, setPopWindows] = useState<Record<string, { open: boolean; z: number }>>({});
  const zCounterRef = useRef(44);

  const openPopWindow = useCallback((id: 'props' | 'learn' | 'output' | 'scope' | 'info') => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setPopWindows((prev) => ({ ...prev, [id]: { open: true, z } }));
  }, []);

  const focusPopWindow = useCallback((id: 'props' | 'learn' | 'output' | 'scope' | 'info') => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setPopWindows((prev) => (prev[id]?.open ? { ...prev, [id]: { open: true, z } } : prev));
  }, []);

  const closePopWindow = useCallback((id: 'props' | 'learn' | 'output' | 'scope' | 'info') => {
    setPopWindows((prev) => ({ ...prev, [id]: { open: false, z: prev[id]?.z ?? 44 } }));
  }, []);

  const hoveredEntry = useMemo(
    () => (hoveredKind ? getCatalogEntry(hoveredKind) : null),
    [hoveredKind]
  );

  // Simulation state
  const [simRunning, setSimRunning] = useState(false);
  const [dcResult, setDcResult] = useState<DcSimulationResult | null>(null);
  const [digitalResult, setDigitalResult] = useState<DigitalSimulationResult | null>(null);
  const digitalMemRef = useRef<Record<string, { q: 0 | 1; count?: number; reg?: Array<0 | 1> }>>({});
  const [validation, setValidation] = useState<TopologyValidationResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Copy/paste buffer
  const clipboardRef = useRef<Node<CircuitNodeData> | null>(null);

  // Undo / Redo snapshot stack
  const historyRef = useRef<Array<{ nodes: Node<CircuitNodeData>[]; edges: Edge<CircuitWireEdgeData>[] }>>([
    { nodes: initialFlow.nodes, edges: initialFlow.edges },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const pushSnapshot = useCallback(
    (nextNodes: Node<CircuitNodeData>[], nextEdges: Edge<CircuitWireEdgeData>[]) => {
      const sliced = historyRef.current.slice(0, historyIndex + 1);
      sliced.push({
        nodes: nextNodes.map((n) => ({ ...n, data: { ...n.data }, position: { ...n.position } })),
        edges: nextEdges.map((e) => ({ ...e, data: { ...(e.data ?? {}) } })),
      });
      if (sliced.length > 40) sliced.shift();
      historyRef.current = sliced;
      setHistoryIndex(sliced.length - 1);
    },
    [historyIndex]
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchCircuits().then(setSavedCircuits).catch(() => {});
  }, [isAuthenticated]);

  const currentCircuit = useMemo(() => flowToCircuit(nodes, edges), [nodes, edges]);

  // Run real DC MNA simulation against local backend
  const executeDcSimulation = useCallback(
    async (circuitToRun: CircuitJSON) => {
      setBusy(true);
      try {
        const [valRes, dcRes] = await Promise.all([
          validateCircuit(circuitToRun),
          simulateDc(circuitToRun, circuitId),
        ]);
        setValidation(valRes);
        setDcResult(dcRes);
        setSimRunning(true);
        setBottomOpen(true);
        if (!dcRes.valid) {
          setBottomTab('issues');
          setStatusMessage({ type: 'error', text: dcRes.errors[0] ?? 'Simulation failed.' });
        } else {
          setStatusMessage({
            type: 'ok',
            text: `DC MNA solved: ${dcRes.nodeVoltages.length} nodes, ${dcRes.branches.length} branches.`,
          });
        }
      } catch (err) {
        setStatusMessage({ type: 'error', text: extractApiError(err) });
      } finally {
        setBusy(false);
      }
    },
    [circuitId]
  );

  // Evaluate Digital circuit locally whenever nodes/edges change in Digital mode
  const evaluateDigital = useCallback(
    (circuitToRun: CircuitJSON, risingEdge = false) => {
      const res = simulateDigitalCircuit(circuitToRun, digitalMemRef.current, risingEdge);
      digitalMemRef.current = res.nextMemory;
      setDigitalResult(res);
      return res;
    },
    []
  );

  useEffect(() => {
    if (mode === 'digital') {
      evaluateDigital(currentCircuit, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, nodes.length, edges.length]);

  const handleToggleLogic = useCallback(
    (nodeId: string) => {
      setNodes((prev) => {
        const next = prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, logicState: (n.data.logicState === 1 ? 0 : 1) as 0 | 1 } }
            : n
        );
        if (mode === 'digital') {
          evaluateDigital(flowToCircuit(next, edges), false);
        }
        return next;
      });
    },
    [edges, evaluateDigital, mode, setNodes]
  );

  const handleToggleSwitch = useCallback(
    (nodeId: string) => {
      setNodes((prev) => {
        const next = prev.map((n) =>
          n.id === nodeId
            ? { ...n, data: { ...n.data, closed: n.data.closed === false } }
            : n
        );
        if (simRunning && mode === 'analog') {
          void executeDcSimulation(flowToCircuit(next, edges));
        }
        return next;
      });
    },
    [edges, executeDcSimulation, mode, setNodes, simRunning]
  );

  const handleClockPulse = () => {
    setMode('digital');
    setSimRunning(true);
    setBottomOpen(true);
    // Briefly pulse clock_input visual state HIGH then run rising-edge step
    setNodes((prev) =>
      prev.map((n) =>
        n.data.kind === 'clock_input' ? { ...n, data: { ...n.data, logicState: 1 } } : n
      )
    );
    evaluateDigital(currentCircuit, true);
    setStatusMessage({ type: 'ok', text: 'Clock rising edge pulsed — sequential memory updated.' });
    window.setTimeout(() => {
      setNodes((prev) =>
        prev.map((n) =>
          n.data.kind === 'clock_input' ? { ...n, data: { ...n.data, logicState: 0 } } : n
        )
      );
    }, 280);
  };

  const handleRunOrStop = () => {
    if (simRunning) {
      setSimRunning(false);
      setStatusMessage({ type: 'ok', text: 'Simulation stopped.' });
      return;
    }
    if (mode === 'digital') {
      evaluateDigital(currentCircuit, false);
      setSimRunning(true);
      setBottomOpen(true);
      setBottomTab('truth');
      setStatusMessage({ type: 'ok', text: 'Digital logic simulation active.' });
    } else {
      void executeDcSimulation(currentCircuit);
    }
  };

  const onConnect = useCallback(
    (connection: Connection) => {
      const srcNode = nodes.find((n) => n.id === connection.source);
      const tgtNode = nodes.find((n) => n.id === connection.target);
      let wireKind: WireKind = mode === 'digital' ? 'digital' : 'signal';
      if (srcNode?.data.kind === 'ground' || tgtNode?.data.kind === 'ground') {
        wireKind = 'ground';
      } else if (srcNode?.data.kind === 'dc_source' || srcNode?.data.kind === 'battery') {
        wireKind = 'power';
      }
      setEdges((eds) => {
        const next = addEdge(
          { ...connection, type: 'circuitWire', data: { wireKind } },
          eds
        );
        pushSnapshot(nodes, next);
        return next;
      });
      setValidation(null);
    },
    [mode, nodes, pushSnapshot, setEdges]
  );

  const addComponentAt = useCallback(
    (kind: ComponentKind, position?: { x: number; y: number }) => {
      const entry = getCatalogEntry(kind);
      const count = nodes.filter((n) => n.data.kind === kind).length + 1;
      const id = `${entry.prefix.toLowerCase()}_${Date.now().toString(36).slice(-4)}${Math.floor(Math.random() * 9)}`;
      const pos = position ?? {
        x: 200 + (nodes.length % 5) * 105,
        y: 110 + (nodes.length % 4) * 90,
      };
      const newNode: Node<CircuitNodeData> = {
        id,
        type: 'circuitComponent',
        position: pos,
        data: {
          kind,
          label: `${entry.prefix}${count}`,
          value: entry.defaultValue,
          unit: entry.defaultUnit,
          closed: true,
          blown: false,
          rotation: 0,
          frequency: kind === 'ac_source' || kind === 'signal_generator' ? 1000 : kind === 'clock_input' ? 1 : undefined,
          forwardVoltage: entry.defaultForwardVoltage,
          tolerance: entry.defaultTolerance,
          voltageRating: entry.defaultVoltageRating,
          currentRating: entry.defaultCurrentRating,
          ledColor: 'cyan',
          wiperPercent: 50,
          logicState: kind === 'logic_input' ? 1 : 0,
        },
      };
      const nextNodes = [...nodes, newNode];
      setNodes(nextNodes);
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
      pushSnapshot(nextNodes, edges);
      if (entry.category === 'digital' && mode !== 'digital') {
        setMode('digital');
      }
    },
    [edges, mode, nodes, pushSnapshot, setNodes]
  );

  const onDragStart = (e: DragEvent, kind: ComponentKind) => {
    e.dataTransfer.setData('application/electromind-kind', kind);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const kind = e.dataTransfer.getData('application/electromind-kind') as ComponentKind;
      if (!kind) return;
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addComponentAt(kind, { x: Math.round(pos.x - 50), y: Math.round(pos.y - 30) });
    },
    [addComponentAt, screenToFlowPosition]
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );
  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );
  const selectedEntry = selectedNode ? getCatalogEntry(selectedNode.data.kind) : null;

  const updateSelectedNode = (patch: Partial<CircuitNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((prev) => {
      const next = prev.map((n) =>
        n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n
      );
      if (mode === 'digital') {
        evaluateDigital(flowToCircuit(next, edges), false);
      }
      return next;
    });
    setValidation(null);
  };

  const rotateSelectedNode = useCallback(() => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId
          ? { ...n, data: { ...n.data, rotation: ((n.data.rotation ?? 0) + 90) % 360 } }
          : n
      )
    );
  }, [selectedNodeId, setNodes]);

  const deleteSelection = useCallback(() => {
    if (selectedNodeId) {
      const nextNodes = nodes.filter((n) => n.id !== selectedNodeId);
      const nextEdges = edges.filter(
        (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
      );
      setNodes(nextNodes);
      setEdges(nextEdges);
      setSelectedNodeId(null);
      pushSnapshot(nextNodes, nextEdges);
    } else if (selectedEdgeId) {
      const nextEdges = edges.filter((e) => e.id !== selectedEdgeId);
      setEdges(nextEdges);
      setSelectedEdgeId(null);
      pushSnapshot(nodes, nextEdges);
    }
  }, [edges, nodes, pushSnapshot, selectedEdgeId, selectedNodeId, setEdges, setNodes]);

  const handleCopy = useCallback(() => {
    if (!selectedNode) return;
    clipboardRef.current = {
      ...selectedNode,
      data: { ...selectedNode.data },
      position: { ...selectedNode.position },
    };
    setStatusMessage({ type: 'ok', text: `Copied ${selectedNode.data.label}.` });
  }, [selectedNode]);

  const handlePaste = useCallback(() => {
    const clip = clipboardRef.current;
    if (!clip) return;
    const id = `${clip.data.kind}_${Date.now().toString(36).slice(-4)}`;
    const newNode: Node<CircuitNodeData> = {
      ...clip,
      id,
      position: { x: clip.position.x + 40, y: clip.position.y + 40 },
      data: { ...clip.data, label: `${clip.data.label}_copy` },
      selected: false,
    };
    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);
    setSelectedNodeId(id);
    pushSnapshot(nextNodes, edges);
  }, [edges, nodes, pushSnapshot, setNodes]);

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const snap = historyRef.current[nextIdx];
    setNodes(snap.nodes);
    setEdges(snap.edges);
    setHistoryIndex(nextIdx);
  }, [historyIndex, setEdges, setNodes]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= historyRef.current.length - 1) return;
    const nextIdx = historyIndex + 1;
    const snap = historyRef.current[nextIdx];
    setNodes(snap.nodes);
    setEdges(snap.edges);
    setHistoryIndex(nextIdx);
  }, [historyIndex, setEdges, setNodes]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelection();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        handleCopy();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        handlePaste();
      } else if (e.key.toLowerCase() === 'r' && selectedNodeId) {
        rotateSelectedNode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelection, handleCopy, handlePaste, handleRedo, handleUndo, rotateSelectedNode, selectedNodeId]);

  const loadCircuit = (
    circuit: CircuitJSON,
    name: string,
    desc: string,
    id: number | null,
    targetMode?: 'analog' | 'digital'
  ) => {
    const flow = circuitToFlow(circuit);
    setNodes(flow.nodes);
    setEdges(flow.edges);
    setCircuitName(name);
    setDescription(desc);
    setCircuitId(id);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setValidation(null);
    setDcResult(null);
    setSimRunning(false);
    digitalMemRef.current = {};
    const inferredMode =
      targetMode ??
      (circuit.components.some((c) => DIGITAL_KINDS.has(c.type)) ? 'digital' : 'analog');
    setMode(inferredMode);
    if (inferredMode === 'digital') {
      evaluateDigital(circuit, false);
      setBottomTab('truth');
    } else {
      setBottomTab('output');
    }
    historyRef.current = [{ nodes: flow.nodes, edges: flow.edges }];
    setHistoryIndex(0);
    setOpenModal(false);
    setStatusMessage({ type: 'ok', text: `Loaded "${name}".` });
    window.setTimeout(() => fitView({ padding: 0.2 }), 60);
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      setStatusMessage({ type: 'error', text: 'Sign in first to save circuits to SQLite.' });
      return;
    }
    setBusy(true);
    try {
      if (circuitId) {
        await updateCircuit(circuitId, { circuitName, description, circuitJson: currentCircuit });
        setStatusMessage({ type: 'ok', text: `Updated "${circuitName}".` });
      } else {
        const created = await createCircuit({ circuitName, description, circuitJson: currentCircuit });
        setCircuitId(created.id);
        setStatusMessage({ type: 'ok', text: `Saved "${circuitName}".` });
      }
      setSavedCircuits(await fetchCircuits());
    } catch (err) {
      setStatusMessage({ type: 'error', text: extractApiError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const { name, circuit } = parseImportedCircuitJson(text);
      loadCircuit(circuit, name, 'Imported from JSON schematic file.', null);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to import JSON.',
      });
    }
  };

  const handleExportSvg = () => {
    const svg = buildSchematicSvg(currentCircuit, circuitName);
    downloadSvgFile(svg, circuitName);
    setExportMenuOpen(false);
    setStatusMessage({ type: 'ok', text: 'Exported schematic as SVG.' });
  };

  const handleExportPng = async () => {
    setExportMenuOpen(false);
    try {
      const svg = buildSchematicSvg(currentCircuit, circuitName);
      await downloadPngFromSvg(svg, circuitName);
      setStatusMessage({ type: 'ok', text: 'Exported schematic as PNG.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'PNG export failed.',
      });
    }
  };

  const handleExportJson = () => {
    exportCircuitJson(currentCircuit, circuitName);
    setExportMenuOpen(false);
    setStatusMessage({ type: 'ok', text: 'Exported circuit netlist as JSON.' });
  };

  // Enrich rendered nodes & edges with real simulation values without mutating stored base state
  const decoratedNodes = useMemo(() => {
    const branchMap = new Map(
      (dcResult?.branches ?? []).map((b) => [b.componentId, b])
    );
    const nodeVoltageMap = new Map(
      (dcResult?.nodeVoltages ?? []).map((nv) => [nv.nodeId, nv.voltage])
    );
    return nodes.map((n) => {
      const branch = branchMap.get(n.id);
      const probedV = branch ? nodeVoltageMap.get(branch.nodeA) : undefined;
      return {
        ...n,
        data: {
          ...n.data,
          simActive: simRunning,
          branchState: simRunning && mode === 'analog' ? branch?.state : undefined,
          voltageDrop: simRunning && mode === 'analog' ? branch?.voltageDrop : undefined,
          current: simRunning && mode === 'analog' ? branch?.current : undefined,
          nodeVoltage: simRunning && mode === 'analog' ? probedV : undefined,
          pinStates: mode === 'digital' ? digitalResult?.nodeStates[n.id] : undefined,
          onToggleLogic: handleToggleLogic,
          onToggleSwitch: handleToggleSwitch,
        },
      };
    });
  }, [dcResult, digitalResult, handleToggleLogic, handleToggleSwitch, mode, nodes, simRunning]);

  const decoratedEdges = useMemo(() => {
    const branchById = new Map(
      (dcResult?.branches ?? []).map((b) => [b.componentId, b])
    );
    return edges.map((e) => {
      if (mode === 'digital') {
        const dState = digitalResult?.edgeStates[e.id] ?? 0;
        return {
          ...e,
          type: 'circuitWire',
          data: {
            ...e.data,
            wireKind: 'digital' as WireKind,
            simActive: simRunning,
            digitalState: dState,
            label: simRunning ? String(dState) : undefined,
          },
        };
      }
      const srcBranch = branchById.get(e.source);
      const tgtBranch = branchById.get(e.target);
      const refBranch =
        srcBranch && Math.abs(srcBranch.current) > 1e-7
          ? srcBranch
          : tgtBranch && Math.abs(tgtBranch.current) > 1e-7
            ? tgtBranch
            : srcBranch ?? tgtBranch;
      const current = simRunning && dcResult?.valid ? (refBranch?.current ?? 0) : 0;
      const isGroundWire = e.data?.wireKind === 'ground';
      return {
        ...e,
        type: 'circuitWire',
        data: {
          ...e.data,
          simActive: simRunning && Boolean(dcResult?.valid),
          current: isGroundWire ? current : current,
          label:
            simRunning && dcResult?.valid && Math.abs(current) > 1e-6 && !isGroundWire
              ? formatCurrentShort(current)
              : undefined,
        },
      };
    });
  }, [dcResult, digitalResult, edges, mode, simRunning]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPONENT_CATALOG.filter((item) => {
      const catMatch = q ? true : activeCategory === 'all' || item.category === activeCategory;
      const searchMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.prefix.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [activeCategory, searchQuery]);

  const explanation = useMemo(
    () => buildCircuitExplanation(currentCircuit, mode, dcResult, digitalResult),
    [currentCircuit, dcResult, digitalResult, mode]
  );

  // Embedded Waveform / Scope data computed from real circuit parameters
  const scopeChart = useMemo(() => {
    const ac = currentCircuit.components.find((c) => c.type === 'ac_source');
    const dc = currentCircuit.components.find((c) => c.type === 'dc_source' || c.type === 'battery');
    const r = currentCircuit.components.find((c) => c.type === 'resistor');
    const c = currentCircuit.components.find(
      (comp) => comp.type === 'capacitor' || comp.type === 'polarized_capacitor'
    );
    const hasDiode = currentCircuit.components.some(
      (comp) => comp.type === 'diode' || comp.type === 'rectifier_diode'
    );

    if (ac) {
      const freq = Math.max(1, ac.frequency ?? 50);
      const amp = ac.value || 5;
      const periodMs = (1 / freq) * 1000;
      const x: number[] = [];
      const yIn: number[] = [];
      const yOut: number[] = [];
      for (let i = 0; i <= 160; i++) {
        const tMs = (i / 160) * periodMs * 2.5;
        const v = amp * Math.sin(2 * Math.PI * freq * (tMs / 1000));
        x.push(tMs);
        yIn.push(v);
        yOut.push(hasDiode ? Math.max(0, v - 0.7) : v);
      }
      return {
        title: hasDiode
          ? `Half-Wave Rectifier Output (${freq} Hz, Vf = 0.7 V)`
          : `AC Source Waveform (${freq} Hz, ${amp} Vp)`,
        traces: [
          { x, y: yIn, name: 'Vin (V)', type: 'scatter', mode: 'lines', line: { color: '#475569', width: 1.5, dash: 'dash' } },
          ...(hasDiode
            ? [{ x, y: yOut, name: 'Vout Rectified (V)', type: 'scatter', mode: 'lines', line: { color: '#22d3ee', width: 2.3 } }]
            : []),
        ],
        xLabel: 'Time (ms)',
      };
    }

    if (dc && r && c) {
      const rOhm = (r.value || 1) * (UNIT_SCALE[r.unit] ?? 1);
      const cFarad = (c.value || 1) * (UNIT_SCALE[c.unit] ?? 1e-6);
      const tau = Math.max(1e-6, rOhm * cFarad);
      const vSrc = dc.value || 5;
      const x: number[] = [];
      const yVc: number[] = [];
      for (let i = 0; i <= 140; i++) {
        const tS = (i / 140) * (5 * tau);
        x.push(tS * 1000);
        yVc.push(vSrc * (1 - Math.exp(-tS / tau)));
      }
      return {
        title: `RC Charging Curve (τ = ${(tau * 1000).toFixed(2)} ms)`,
        traces: [
          { x, y: yVc, name: 'Vc(t)', type: 'scatter', mode: 'lines', line: { color: '#22d3ee', width: 2.4 } },
        ],
        xLabel: 'Time (ms)',
      };
    }

    return null;
  }, [currentCircuit]);

  const pinConnections = useMemo(() => {
    if (!selectedNodeId) return [];
    return edges.filter((e) => e.source === selectedNodeId || e.target === selectedNodeId);
  }, [edges, selectedNodeId]);

  const issueCount =
    (validation?.errors.length ?? 0) +
    (validation?.warnings.length ?? 0) +
    (digitalResult?.warnings.length ?? 0);

  return (
    <AppShell
      title="Circuit Studio"
      subtitle="Proteus-style schematic builder, DC MNA solver, and digital logic simulator"
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Analog / Digital Mode Toggle */}
          <div className="flex rounded-xl border border-violet-300/22 bg-[#14082C]/80 p-0.5">
            <button
              onClick={() => setMode('analog')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                mode === 'analog'
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white shadow-[0_0_12px_rgba(139,92,246,0.35)]'
                  : 'text-violet-200/70 hover:text-white'
              }`}
            >
              Analog
            </button>
            <button
              onClick={() => setMode('digital')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                mode === 'digital'
                  ? 'bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8] text-[#090418]'
                  : 'text-violet-200/70 hover:text-white'
              }`}
            >
              Digital
            </button>
          </div>

          {mode === 'digital' && (
            <button
              onClick={handleClockPulse}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
              title="Pulse rising clock edge for flip-flops and counters"
            >
              <Clock className="h-3.5 w-3.5" />
              Clock Pulse
            </button>
          )}

          <button
            onClick={handleRunOrStop}
            disabled={busy}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              simRunning
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            {simRunning ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {simRunning ? 'Stop' : 'Run Sim'}
          </button>

          <button
            onClick={() => setOpenModal(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Open
          </button>

          <button
            onClick={handleSave}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111A2E] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportFile(file);
          e.target.value = '';
        }}
      />

      {/* Secondary Studio Action Bar */}
      <div className="em-glass mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={circuitName}
            onChange={(e) => setCircuitName(e.target.value)}
            aria-label="Circuit name"
            className="w-48 rounded-lg border border-violet-300/22 bg-[#120728]/80 px-2.5 py-1 text-xs font-semibold text-white focus:border-cyan-300 focus:outline-none"
          />
          <div className="h-4 w-px bg-violet-300/20 mx-1 hidden sm:block" />
          <button onClick={handleUndo} disabled={historyIndex <= 0} title="Undo (Ctrl+Z)" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white disabled:opacity-35"><Undo2 className="h-3.5 w-3.5" /></button>
          <button onClick={handleRedo} disabled={historyIndex >= historyRef.current.length - 1} title="Redo (Ctrl+Y)" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white disabled:opacity-35"><Redo2 className="h-3.5 w-3.5" /></button>
          <button onClick={handleCopy} disabled={!selectedNodeId} title="Copy (Ctrl+C)" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white disabled:opacity-35"><ClipboardCopy className="h-3.5 w-3.5" /></button>
          <button onClick={handlePaste} disabled={!clipboardRef.current} title="Paste (Ctrl+V)" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white disabled:opacity-35"><ClipboardPaste className="h-3.5 w-3.5" /></button>
          <button onClick={rotateSelectedNode} disabled={!selectedNodeId} title="Rotate 90° (R)" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white disabled:opacity-35"><RotateCw className="h-3.5 w-3.5" /></button>
          <button onClick={deleteSelection} disabled={!selectedNodeId && !selectedEdgeId} title="Delete (Del)" className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-500/18 disabled:opacity-35"><Trash2 className="h-3.5 w-3.5" /></button>
          <div className="h-4 w-px bg-violet-300/20 mx-1 hidden sm:block" />
          <button onClick={() => zoomIn()} title="Zoom In" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white"><ZoomIn className="h-3.5 w-3.5" /></button>
          <button onClick={() => zoomOut()} title="Zoom Out" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white"><ZoomOut className="h-3.5 w-3.5" /></button>
          <button onClick={() => fitView({ padding: 0.2 })} title="Fit View" className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white"><Maximize2 className="h-3.5 w-3.5" /></button>
          <button
            onClick={() => {
              setNodes([]);
              setEdges([]);
              setCircuitId(null);
              setDcResult(null);
              setDigitalResult(null);
              setSimRunning(false);
              pushSnapshot([], []);
            }}
            title="Clear Canvas"
            className="rounded-lg p-1.5 text-violet-100/80 hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative flex items-center gap-1.5">
          <button
            onClick={() => openPopWindow('info')}
            title="Open floating Circuit Info window"
            className="inline-flex items-center gap-1 rounded-lg border border-violet-300/22 bg-[#14082C]/75 px-2.5 py-1 text-[11px] font-medium text-violet-100 hover:border-cyan-300/45 hover:text-white"
          >
            <Info className="h-3 w-3 text-cyan-300" />
            Info
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-violet-300/22 bg-[#14082C]/75 px-2.5 py-1 text-[11px] font-medium text-violet-100 hover:bg-white/10"
          >
            <Upload className="h-3 w-3" />
            Import JSON
          </button>
          <button
            onClick={() => setExportMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-violet-300/22 bg-[#14082C]/75 px-2.5 py-1 text-[11px] font-medium text-violet-100 hover:bg-white/10"
          >
            <Download className="h-3 w-3" />
            Export
          </button>
          {exportMenuOpen && (
            <div className="em-glass-strong absolute right-0 top-9 z-30 w-40 rounded-xl p-1">
              <button onClick={handleExportSvg} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-violet-50 hover:bg-white/10">
                <Download className="h-3.5 w-3.5 text-cyan-300" /> Export SVG
              </button>
              <button onClick={() => void handleExportPng()} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-violet-50 hover:bg-white/10">
                <ImageIcon className="h-3.5 w-3.5 text-violet-300" /> Export PNG
              </button>
              <button onClick={handleExportJson} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-violet-50 hover:bg-white/10">
                <Download className="h-3.5 w-3.5 text-emerald-300" /> Export JSON
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main 3-Column Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* LEFT SIDEBAR: Component Library */}
        <aside
          className="em-glass relative xl:col-span-3 flex flex-col rounded-2xl h-[590px] overflow-hidden"
          onMouseLeave={() => setHoveredKind(null)}
        >
          <div className="border-b border-violet-300/15 p-2.5 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-violet-300/60" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 65+ components…"
                className="w-full rounded-lg border border-violet-300/20 bg-[#120728]/80 pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-violet-300/45 focus:border-cyan-300 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => setActiveCategory('all')}
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                  activeCategory === 'all'
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] text-white'
                    : 'bg-[#120728]/70 text-violet-200/75 hover:text-white'
                }`}
              >
                All
              </button>
              {CATEGORY_META.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    activeCategory === cat.id
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] text-white'
                      : 'bg-[#120728]/70 text-violet-200/75 hover:text-white'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredCatalog.map((item) => {
              const badge = SUPPORT_BADGE[item.support];
              return (
                <button
                  key={item.kind}
                  draggable
                  onDragStart={(e) => onDragStart(e, item.kind)}
                  onMouseEnter={() => setHoveredKind(item.kind)}
                  onFocus={() => setHoveredKind(item.kind)}
                  onClick={() => addComponentAt(item.kind)}
                  className="flex w-full items-center gap-2 rounded-xl border border-violet-300/12 bg-[#120728]/65 px-2 py-1.5 text-left hover:border-cyan-300/50 hover:bg-[#1e0f40]/85 transition-all"
                >
                  <div className="shrink-0 text-cyan-300">
                    <ComponentSymbol kind={item.kind} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium text-white">{item.name}</p>
                    <p className="truncate text-[9.5px] font-mono text-violet-200/55">
                      {item.prefix} · <span className={badge.cls}>{badge.label}</span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Hover Preview Glass Card */}
          <AnimatePresence>
            {hoveredEntry && (
              <div className="pointer-events-none border-t border-cyan-300/30 bg-[#1B0D39]/95 px-3 py-2.5 backdrop-blur-xl">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border border-violet-300/25 bg-[#120728] text-cyan-300">
                    <ComponentSymbol kind={hoveredEntry.kind} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-white">{hoveredEntry.name}</p>
                    <p className="font-mono text-[9.5px] text-violet-200/75">
                      {hoveredEntry.prefix} ·{' '}
                      <span className={SUPPORT_BADGE[hoveredEntry.support].cls}>
                        {SUPPORT_BADGE[hoveredEntry.support].label}
                      </span>
                    </p>
                  </div>
                </div>
                <p className="mt-1.5 text-[10.5px] leading-snug text-violet-100/80 line-clamp-2">
                  {hoveredEntry.description}
                </p>
              </div>
            )}
          </AnimatePresence>

          <div className="border-t border-violet-300/15 px-2.5 py-1.5 text-[9.5px] text-violet-200/55 flex justify-between">
            <span>MNA=DC solver · DIG=Logic</span>
            <span>VIS=Symbol only</span>
          </div>
        </aside>

        {/* CENTER WORKSPACE: Schematic Canvas */}
        <section className="xl:col-span-6 flex flex-col gap-2">
          <div
            className="relative h-[590px] rounded-2xl border border-violet-300/25 bg-[#110726]/82 backdrop-blur-md shadow-[inset_0_0_60px_rgba(139,92,246,0.12)] overflow-hidden"
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
            }}
            onDrop={onDrop}
          >
            <ReactFlow
              nodes={decoratedNodes}
              edges={decoratedEdges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              snapToGrid
              snapGrid={[10, 10]}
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
              fitViewOptions={{ padding: 0.2 }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1.15} color="rgba(168, 85, 247, 0.28)" />
              <Controls />
              <MiniMap nodeColor="#A855F7" maskColor="rgba(17, 7, 38, 0.78)" />
            </ReactFlow>

            {/* Compact legend overlay */}
            <div className="pointer-events-none absolute left-3 bottom-3 flex flex-wrap items-center gap-3 rounded-xl border border-violet-300/22 bg-[#170A33]/88 px-2.5 py-1 text-[10px] text-violet-100/80 backdrop-blur-md">
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-3 rounded bg-amber-400" />Power</span>
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-3 rounded bg-cyan-400" />Signal</span>
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-3 rounded bg-emerald-400" />Ground</span>
              {simRunning && mode === 'analog' && (
                <span className="text-cyan-300">Dashed pulse = current flow</span>
              )}
              {mode === 'digital' && (
                <span className="text-cyan-300">Cyan = HIGH (1) · Dashed = LOW (0)</span>
              )}
            </div>
          </div>

          {statusMessage && (
            <div
              className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                statusMessage.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              <span>{statusMessage.text}</span>
              <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
        </section>

        {/* RIGHT SIDEBAR: Properties & Build, Simulate & Learn */}
        <aside className="em-glass xl:col-span-3 flex flex-col rounded-2xl h-[590px] overflow-hidden">
          <div className="flex items-center border-b border-violet-300/15 text-xs font-semibold">
            <button
              onClick={() => setRightTab('props')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 transition-colors ${
                rightTab === 'props'
                  ? 'border-b-2 border-[#A855F7] text-white'
                  : 'text-violet-200/70 hover:text-white'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Properties
            </button>
            <button
              onClick={() => setRightTab('learn')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 transition-colors ${
                rightTab === 'learn'
                  ? 'border-b-2 border-cyan-300 text-white'
                  : 'text-violet-200/70 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Learn
            </button>
            <button
              onClick={() => openPopWindow(rightTab === 'props' ? 'props' : 'learn')}
              title={`Pop out ${rightTab === 'props' ? 'Properties' : 'Learn'} window`}
              aria-label={`Pop out ${rightTab === 'props' ? 'Properties' : 'Learn'} window`}
              className="px-2.5 py-2.5 text-violet-200/70 hover:text-cyan-300 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
            {rightTab === 'props' ? (
              selectedNode && selectedEntry ? (
                <>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-white">{selectedEntry.name}</p>
                      <p className={`text-[10px] font-mono ${SUPPORT_BADGE[selectedEntry.support].cls}`}>
                        Support: {SUPPORT_BADGE[selectedEntry.support].label}
                      </p>
                    </div>
                    <button
                      onClick={rotateSelectedNode}
                      className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-800"
                    >
                      {selectedNode.data.rotation ?? 0}°
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Label</label>
                    <input
                      type="text"
                      value={selectedNode.data.label}
                      onChange={(e) => updateSelectedNode({ label: e.target.value })}
                      className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  {selectedNode.data.kind !== 'ground' &&
                    selectedNode.data.kind !== 'switch' &&
                    selectedNode.data.kind !== 'push_button' &&
                    selectedNode.data.kind !== 'logic_input' &&
                    selectedNode.data.kind !== 'logic_output' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Value</label>
                          <input
                            type="number"
                            step="any"
                            value={selectedNode.data.value}
                            onChange={(e) => updateSelectedNode({ value: Number(e.target.value) })}
                            className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Unit</label>
                          <select
                            value={selectedNode.data.unit}
                            onChange={(e) => updateSelectedNode({ unit: e.target.value })}
                            className="w-full rounded border border-slate-700 bg-[#0B1020] px-2 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                          >
                            {selectedEntry.units.map((u) => (
                              <option key={u} value={u}>{u || '—'}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                  {selectedNode.data.kind === 'led' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Forward Vf (V)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedNode.data.forwardVoltage ?? 2.0}
                          onChange={(e) => updateSelectedNode({ forwardVoltage: Number(e.target.value) })}
                          className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-1.5 font-mono text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">LED Color</label>
                        <select
                          value={selectedNode.data.ledColor ?? 'cyan'}
                          onChange={(e) => updateSelectedNode({ ledColor: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#0B1020] px-2 py-1.5 text-xs text-white"
                        >
                          {['cyan', 'green', 'red', 'amber', 'blue', 'white'].map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {selectedNode.data.kind === 'potentiometer' && (
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-slate-400">Wiper Position</span>
                        <span className="font-mono text-cyan-400">{selectedNode.data.wiperPercent ?? 50}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={selectedNode.data.wiperPercent ?? 50}
                        onChange={(e) => updateSelectedNode({ wiperPercent: Number(e.target.value) })}
                        className="w-full accent-cyan-500"
                      />
                    </div>
                  )}

                  {(selectedNode.data.kind === 'switch' || selectedNode.data.kind === 'push_button') && (
                    <button
                      onClick={() => handleToggleSwitch(selectedNode.id)}
                      className={`w-full rounded-lg border px-3 py-2 font-semibold ${
                        selectedNode.data.closed === false
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                          : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                      }`}
                    >
                      {selectedNode.data.closed === false ? 'OPEN — Click to Close' : 'CLOSED — Click to Open'}
                    </button>
                  )}

                  {selectedNode.data.kind === 'fuse' && (
                    <button
                      onClick={() => updateSelectedNode({ blown: !selectedNode.data.blown })}
                      className={`w-full rounded-lg border px-3 py-2 font-semibold ${
                        selectedNode.data.blown
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {selectedNode.data.blown ? 'BLOWN — Click to Replace' : 'INTACT — Click to Blow'}
                    </button>
                  )}

                  {selectedNode.data.kind === 'logic_input' && (
                    <button
                      onClick={() => handleToggleLogic(selectedNode.id)}
                      className={`w-full rounded-lg border px-3 py-2 font-mono font-bold ${
                        selectedNode.data.logicState === 1
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-600 bg-[#0B1020] text-slate-300'
                      }`}
                    >
                      Output: {selectedNode.data.logicState === 1 ? 'HIGH (1)' : 'LOW (0)'}
                    </button>
                  )}

                  {(selectedNode.data.kind === 'ac_source' ||
                    selectedNode.data.kind === 'signal_generator' ||
                    selectedNode.data.kind === 'clock_input') && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Frequency (Hz)</label>
                        <input
                          type="number"
                          min="0.1"
                          value={selectedNode.data.frequency ?? 1000}
                          onChange={(e) => updateSelectedNode({ frequency: Number(e.target.value) })}
                          className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-1.5 font-mono text-xs text-white"
                        />
                      </div>
                      {selectedNode.data.kind !== 'clock_input' && (
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Phase (°)</label>
                          <input
                            type="number"
                            value={Number(selectedNode.data.phase ?? 0)}
                            onChange={(e) => updateSelectedNode({ phase: Number(e.target.value) })}
                            className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-1.5 font-mono text-xs text-white"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-300">Description</p>
                    <p className="text-[11px] leading-relaxed text-slate-400">{selectedEntry.description}</p>
                    <p className="text-[10.5px] text-slate-500">Uses: {selectedEntry.application}</p>
                  </div>

                  <div className="border-t border-slate-800 pt-2.5">
                    <p className="text-[11px] font-semibold text-slate-300 mb-1">
                      Pin Connections ({pinConnections.length})
                    </p>
                    {pinConnections.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No wires connected yet.</p>
                    ) : (
                      <div className="space-y-1">
                        {pinConnections.map((e) => (
                          <div key={e.id} className="font-mono text-[10px] text-slate-400">
                            {e.source}:{e.sourceHandle} → {e.target}:{e.targetHandle}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : selectedEdge ? (
                <div className="space-y-3">
                  <p className="font-semibold text-white">Wire Selected</p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {selectedEdge.source}:{selectedEdge.sourceHandle} → {selectedEdge.target}:{selectedEdge.targetHandle}
                  </p>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Wire Type</label>
                    <select
                      value={selectedEdge.data?.wireKind ?? 'signal'}
                      onChange={(e) => {
                        const wk = e.target.value as WireKind;
                        setEdges((prev) =>
                          prev.map((edge) =>
                            edge.id === selectedEdge.id ? { ...edge, data: { ...edge.data, wireKind: wk } } : edge
                          )
                        );
                      }}
                      className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="signal">Signal (Cyan)</option>
                      <option value="power">Power (Amber)</option>
                      <option value="ground">Ground (Emerald)</option>
                      <option value="digital">Digital (Logic HIGH/LOW)</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-slate-400">
                  <p className="text-[11px] leading-relaxed">
                    Click any component or wire to edit properties, rotate, toggle switches/logic bits, or inspect pins.
                  </p>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Project Notes</label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded border border-slate-700 bg-[#0B1020] px-2.5 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              )
            ) : (
              /* BUILD, SIMULATE & LEARN PANEL */
              <div className="space-y-3.5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                    Active Circuit Breakdown
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-white">{explanation.circuitType}</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{explanation.summary}</p>
                  <p className="mt-1 font-mono text-[10px] text-slate-500">{explanation.topology}</p>
                </div>

                {explanation.observations.length > 0 && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1">
                    <p className="text-[10.5px] font-semibold text-emerald-300">Live Readings</p>
                    {explanation.observations.map((o, i) => (
                      <p key={i} className="font-mono text-[10.5px] text-emerald-100">{o}</p>
                    ))}
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-semibold text-slate-200 mb-1">Key Formulas</p>
                  <div className="space-y-1.5">
                    {explanation.formulas.map((f) => (
                      <div key={f.label} className="rounded border border-slate-800 bg-[#0B1020] px-2.5 py-1.5">
                        <p className="text-[10px] text-slate-500">{f.label}</p>
                        <p className="font-mono text-[11px] text-cyan-300">{f.expr}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-slate-200 mb-1">Laws & Principles</p>
                  <p className="text-[11px] text-slate-400">{explanation.laws.join(' · ')}</p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-slate-200 mb-1">Applications</p>
                  <p className="text-[11px] text-slate-400">{explanation.applications.join(' · ')}</p>
                </div>

                <div className="border-t border-slate-800 pt-2.5 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-200">Quick Q&A</p>
                  {explanation.qa.map((item) => (
                    <div key={item.question} className="rounded border border-slate-800 bg-[#0B1020] p-2">
                      <p className="text-[10.5px] font-semibold text-sky-300">{item.question}</p>
                      <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-400">{item.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* BOTTOM DOCKED PANEL */}
      <div className="em-glass mt-3 rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-300/15 px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'output', label: 'Simulation Output' },
              { id: 'issues', label: `Errors & Warnings${issueCount ? ` (${issueCount})` : ''}` },
              { id: 'truth', label: 'Truth Table' },
              { id: 'scope', label: 'Waveform / Scope' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setBottomTab(t.id as typeof bottomTab);
                  setBottomOpen(true);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  bottomTab === t.id
                    ? 'bg-gradient-to-r from-[#8B5CF6]/35 to-[#38BDF8]/20 text-white border border-violet-400/45'
                    : 'text-violet-200/70 hover:text-white border border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => openPopWindow('output')}
              title="Pop out Simulation Output"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] text-violet-200/75 hover:bg-white/10 hover:text-white"
            >
              <ExternalLink className="h-3 w-3" />
              Output
            </button>
            <button
              onClick={() => openPopWindow('scope')}
              title="Pop out Waveform Scope"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] text-violet-200/75 hover:bg-white/10 hover:text-white"
            >
              <Waves className="h-3 w-3" />
              Scope
            </button>
            <button
              onClick={() => setBottomOpen((v) => !v)}
              className="rounded-lg p-1 text-violet-200/75 hover:bg-white/10 hover:text-white"
              aria-label="Toggle bottom panel"
            >
              {bottomOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {bottomOpen && (
          <div className="max-h-64 overflow-y-auto p-3.5 text-xs">
            {bottomTab === 'output' && (
              dcResult?.valid ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-4 space-y-2">
                    <p className="font-semibold text-slate-200">Node Voltages</p>
                    <table className="w-full font-mono text-[11px] tabular-nums">
                      <thead>
                        <tr className="text-slate-500 border-b border-slate-800">
                          <th className="py-1 text-left">Node</th>
                          <th className="py-1 text-right">Voltage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dcResult.nodeVoltages.map((nv) => (
                          <tr key={nv.nodeId} className="border-b border-slate-800/50">
                            <td className="py-1 text-slate-300">{nv.nodeId}</td>
                            <td className="py-1 text-right text-cyan-300">{nv.voltage.toFixed(4)} V</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="lg:col-span-8 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-slate-200">Branch Currents & Power</p>
                      <span className="font-mono text-[10.5px] text-emerald-300 tabular-nums">
                        P_src: {(dcResult.totalSourcePower * 1000).toFixed(2)} mW · P_diss: {(dcResult.totalDissipatedPower * 1000).toFixed(2)} mW
                      </span>
                    </div>
                    <table className="w-full font-mono text-[11px] tabular-nums">
                      <thead>
                        <tr className="text-slate-500 border-b border-slate-800">
                          <th className="py-1 text-left">Part</th>
                          <th className="py-1 text-right">Vdrop</th>
                          <th className="py-1 text-right">Current</th>
                          <th className="py-1 text-right">Power</th>
                          <th className="py-1 text-right">State</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dcResult.branches.map((b) => (
                          <tr key={b.componentId} className="border-b border-slate-800/50">
                            <td className="py-1 text-slate-200">{b.label}</td>
                            <td className="py-1 text-right text-slate-300">{b.voltageDrop.toFixed(3)} V</td>
                            <td className="py-1 text-right text-cyan-300">{formatCurrentShort(b.current)}</td>
                            <td className="py-1 text-right text-slate-300">{(b.power * 1000).toFixed(2)} mW</td>
                            <td className="py-1 text-right text-slate-400">{b.state ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-400 py-3">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  <span>Click <strong>Run Sim</strong> to solve the DC operating point using Modified Nodal Analysis (MNA).</span>
                </div>
              )
            )}

            {bottomTab === 'issues' && (
              <div className="space-y-2">
                {issueCount === 0 ? (
                  <p className="inline-flex items-center gap-1.5 text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    No errors or warnings detected.
                  </p>
                ) : (
                  <>
                    {validation?.errors.map((err, i) => (
                      <p key={`e-${i}`} className="flex items-start gap-2 text-rose-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {err}
                      </p>
                    ))}
                    {validation?.warnings.map((w, i) => (
                      <p key={`w-${i}`} className="flex items-start gap-2 text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {w}
                      </p>
                    ))}
                    {digitalResult?.warnings.map((w, i) => (
                      <p key={`dw-${i}`} className="flex items-start gap-2 text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {w}
                      </p>
                    ))}
                  </>
                )}
              </div>
            )}

            {bottomTab === 'truth' && (
              digitalResult && digitalResult.truthTable.rows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full max-w-lg font-mono text-[11px] tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-700 text-slate-400">
                        {digitalResult.truthTable.inputs.map((inp) => (
                          <th key={inp.id} className="px-3 py-1.5 text-center">{inp.label}</th>
                        ))}
                        {digitalResult.truthTable.outputs.map((out) => (
                          <th key={out.id} className="px-3 py-1.5 text-center text-cyan-400 border-l border-slate-700">{out.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {digitalResult.truthTable.rows.map((row, idx) => (
                        <tr key={idx} className="border-b border-slate-800/60">
                          {row.inVals.map((v, i) => (
                            <td key={i} className={`px-3 py-1 text-center ${v === 1 ? 'text-white font-bold' : 'text-slate-500'}`}>{v}</td>
                          ))}
                          {row.outVals.map((v, i) => (
                            <td key={i} className={`px-3 py-1 text-center border-l border-slate-800 ${v === 1 ? 'text-cyan-300 font-bold' : 'text-slate-500'}`}>{v}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-400 py-2">
                  Switch to <strong>Digital</strong> mode and load a gate or adder template (e.g. AND Gate, XOR Gate, Half Adder) to generate its live Boolean truth table.
                </p>
              )
            )}

            {bottomTab === 'scope' && (
              scopeChart ? (
                <div className="relative overflow-hidden rounded-lg">
                  <div className="em-scope-scanline pointer-events-none absolute inset-0 z-10" />
                  <p className="mb-1 text-[11px] font-semibold text-cyan-300">{scopeChart.title}</p>
                  <PlotlyChart
                    data={scopeChart.traces}
                    layout={{
                      margin: { l: 48, r: 16, t: 10, b: 36 },
                      xaxis: { title: scopeChart.xLabel, gridcolor: '#1e293b' },
                      yaxis: { title: 'Voltage (V)', gridcolor: '#1e293b' },
                    }}
                    height={190}
                  />
                </div>
              ) : (
                <p className="text-slate-400 py-2">
                  Add an AC source, rectifier diode, or RC network to display a real-time computed scope trace here.
                </p>
              )
            )}
          </div>
        )}
      </div>

      {/* FLOATING POP-OUT GLASS WINDOWS */}
      <AnimatePresence>
        {popWindows.props?.open && (
          <FloatingGlassWindow
            id="props"
            title="Properties Inspector"
            subtitle={selectedNode ? `${selectedNode.data.label} · ${selectedEntry?.name ?? ''}` : 'Select a component or wire'}
            icon={<Sliders className="h-3.5 w-3.5" />}
            initialX={90}
            initialY={110}
            initialWidth={320}
            initialHeight={360}
            zIndex={popWindows.props.z}
            onFocus={() => focusPopWindow('props')}
            onClose={() => closePopWindow('props')}
          >
            {selectedNode && selectedEntry ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-cyan-300">
                    <ComponentSymbol kind={selectedNode.data.kind} compact />
                    <div>
                      <p className="font-semibold text-white">{selectedNode.data.label}</p>
                      <p className="text-[10px] text-violet-200/70">{selectedEntry.name}</p>
                    </div>
                  </div>
                  <button
                    onClick={rotateSelectedNode}
                    className="rounded-lg border border-violet-300/25 px-2 py-1 text-[10px] text-violet-100 hover:bg-white/10"
                  >
                    {selectedNode.data.rotation ?? 0}°
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] text-violet-200/75 mb-1">Label</label>
                    <input
                      type="text"
                      value={selectedNode.data.label}
                      onChange={(e) => updateSelectedNode({ label: e.target.value })}
                      className="w-full rounded-lg border border-violet-300/22 bg-[#120728] px-2 py-1 text-xs text-white focus:border-cyan-300 focus:outline-none"
                    />
                  </div>
                  {selectedNode.data.kind !== 'ground' && (
                    <div>
                      <label className="block text-[10.5px] text-violet-200/75 mb-1">Value ({selectedNode.data.unit || '—'})</label>
                      <input
                        type="number"
                        step="any"
                        value={selectedNode.data.value}
                        onChange={(e) => updateSelectedNode({ value: Number(e.target.value) })}
                        className="w-full rounded-lg border border-violet-300/22 bg-[#120728] px-2 py-1 font-mono text-xs text-white focus:border-cyan-300 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed text-violet-100/80">{selectedEntry.description}</p>
                <div className="rounded-lg border border-violet-300/18 bg-[#120728]/70 p-2 font-mono text-[10px] text-cyan-200">
                  Pins connected: {pinConnections.length}
                </div>
              </div>
            ) : (
              <p className="text-violet-200/75 leading-relaxed">
                Click any component on the canvas to inspect and adjust its live properties in this floating window.
              </p>
            )}
          </FloatingGlassWindow>
        )}

        {popWindows.learn?.open && (
          <FloatingGlassWindow
            id="learn"
            title="Learn Breakdown"
            subtitle={explanation.circuitType}
            icon={<BookOpen className="h-3.5 w-3.5" />}
            initialX={140}
            initialY={140}
            initialWidth={370}
            initialHeight={420}
            zIndex={popWindows.learn.z}
            onFocus={() => focusPopWindow('learn')}
            onClose={() => closePopWindow('learn')}
          >
            <div className="space-y-3">
              <p className="text-[11.5px] leading-relaxed text-violet-100/85">{explanation.summary}</p>
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-cyan-300">Key Formulas</p>
                {explanation.formulas.map((f) => (
                  <div key={f.label} className="rounded-lg border border-violet-300/18 bg-[#120728]/75 px-2.5 py-1.5">
                    <p className="text-[10px] text-violet-200/65">{f.label}</p>
                    <p className="font-mono text-[11px] text-cyan-300">{f.expr}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-violet-300">Laws</p>
                <p className="mt-0.5 text-[11px] text-violet-100/80">{explanation.laws.join(' · ')}</p>
              </div>
            </div>
          </FloatingGlassWindow>
        )}

        {popWindows.output?.open && (
          <FloatingGlassWindow
            id="output"
            title="Simulation Output"
            subtitle={mode === 'digital' ? 'Digital logic evaluation' : 'DC Modified Nodal Analysis'}
            icon={<Activity className="h-3.5 w-3.5" />}
            initialX={180}
            initialY={180}
            initialWidth={460}
            initialHeight={320}
            zIndex={popWindows.output.z}
            onFocus={() => focusPopWindow('output')}
            onClose={() => closePopWindow('output')}
          >
            {dcResult?.valid ? (
              <div className="space-y-3">
                <p className="font-mono text-[10.5px] text-emerald-300 tabular-nums">
                  P_src: {(dcResult.totalSourcePower * 1000).toFixed(2)} mW · P_diss: {(dcResult.totalDissipatedPower * 1000).toFixed(2)} mW
                </p>
                <table className="w-full font-mono text-[11px] tabular-nums">
                  <thead>
                    <tr className="text-violet-200/65 border-b border-violet-300/15">
                      <th className="py-1 text-left">Part</th>
                      <th className="py-1 text-right">Vdrop</th>
                      <th className="py-1 text-right">Current</th>
                      <th className="py-1 text-right">State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dcResult.branches.map((b) => (
                      <tr key={b.componentId} className="border-b border-violet-300/10">
                        <td className="py-1 text-white">{b.label}</td>
                        <td className="py-1 text-right text-violet-100">{b.voltageDrop.toFixed(3)} V</td>
                        <td className="py-1 text-right text-cyan-300">{formatCurrentShort(b.current)}</td>
                        <td className="py-1 text-right text-violet-200/70">{b.state ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-violet-200/80">
                Click <strong>Run Sim</strong> in the toolbar to populate live node voltages and branch currents here.
              </p>
            )}
          </FloatingGlassWindow>
        )}

        {popWindows.scope?.open && (
          <FloatingGlassWindow
            id="scope"
            title="Waveform Scope"
            subtitle={scopeChart?.title ?? 'Real-time signal trace'}
            icon={<Waves className="h-3.5 w-3.5" />}
            initialX={240}
            initialY={150}
            initialWidth={500}
            initialHeight={330}
            zIndex={popWindows.scope.z}
            onFocus={() => focusPopWindow('scope')}
            onClose={() => closePopWindow('scope')}
          >
            {scopeChart ? (
              <div className="relative overflow-hidden rounded-xl border border-violet-300/20 bg-[#100622]/75 p-1">
                <div className="em-scope-scanline pointer-events-none absolute inset-0 z-10" />
                <PlotlyChart
                  data={scopeChart.traces}
                  layout={{
                    margin: { l: 44, r: 14, t: 10, b: 36 },
                    xaxis: { title: scopeChart.xLabel, gridcolor: 'rgba(196, 181, 253, 0.14)' },
                    yaxis: { title: 'Voltage (V)', gridcolor: 'rgba(196, 181, 253, 0.14)' },
                  }}
                  height={235}
                />
              </div>
            ) : (
              <p className="text-violet-200/80">
                Add an AC source, rectifier diode, or RC network to visualize its live waveform trace in this floating oscilloscope.
              </p>
            )}
          </FloatingGlassWindow>
        )}

        {popWindows.info?.open && (
          <FloatingGlassWindow
            id="info"
            title="Circuit Info"
            subtitle={circuitName}
            icon={<Info className="h-3.5 w-3.5" />}
            initialX={290}
            initialY={120}
            initialWidth={340}
            initialHeight={280}
            zIndex={popWindows.info.z}
            onFocus={() => focusPopWindow('info')}
            onClose={() => closePopWindow('info')}
          >
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-violet-300/18 bg-[#120728]/75 p-2.5">
                  <p className="font-mono text-lg font-semibold text-white tabular-nums">{nodes.length}</p>
                  <p className="text-[10px] text-violet-200/70">Parts</p>
                </div>
                <div className="rounded-xl border border-violet-300/18 bg-[#120728]/75 p-2.5">
                  <p className="font-mono text-lg font-semibold text-cyan-300 tabular-nums">{edges.length}</p>
                  <p className="text-[10px] text-violet-200/70">Wires</p>
                </div>
                <div className="rounded-xl border border-violet-300/18 bg-[#120728]/75 p-2.5">
                  <p className="font-mono text-lg font-semibold text-pink-300 tabular-nums">{issueCount}</p>
                  <p className="text-[10px] text-violet-200/70">Issues</p>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-violet-100/80">
                {description || 'No project notes added yet.'}
              </p>
              <p className="font-mono text-[10px] text-violet-200/65">
                Mode: {mode.toUpperCase()} · Simulation: {simRunning ? 'Active' : 'Idle'}
              </p>
            </div>
          </FloatingGlassWindow>
        )}
      </AnimatePresence>

      {/* OPEN TEMPLATE / SAVED CIRCUIT MODAL */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090316]/80 backdrop-blur-sm p-4">
          <div className="em-glass-strong w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-violet-300/18 px-5 py-3.5">
              <div>
                <h2 className="font-display text-base font-bold text-white">Open Schematic</h2>
                <p className="text-xs text-violet-200/75">13 built-in lab templates plus your saved SQLite projects</p>
              </div>
              <button onClick={() => setOpenModal(false)} className="rounded-lg p-1 text-violet-200/75 hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {isAuthenticated && savedCircuits.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-violet-100 mb-2">Your Saved Circuits</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {savedCircuits.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => loadCircuit(c.circuitJson, c.circuitName, c.description, c.id)}
                        className="rounded-xl border border-violet-300/20 bg-[#120728]/75 p-3 text-left hover:border-cyan-300/55 transition-colors"
                      >
                        <p className="text-xs font-semibold text-white truncate">{c.circuitName}</p>
                        <p className="mt-0.5 text-[10.5px] text-violet-200/65 truncate">{c.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-violet-100 mb-2">Example Templates</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {CIRCUIT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => loadCircuit(p.circuit, p.name, p.description, null, p.mode)}
                      className="rounded-xl border border-violet-300/18 bg-[#120728]/75 p-3 text-left hover:border-violet-300/55 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white truncate">{p.name}</p>
                        <span className={`font-mono text-[9.5px] ${p.mode === 'digital' ? 'text-cyan-300' : 'text-emerald-300'}`}>
                          {p.mode.toUpperCase()}
                        </span>
                      </div>
                      <p className="mt-1 text-[10.5px] text-violet-200/70 line-clamp-2">{p.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export function CircuitDesignerPage() {
  return (
    <ReactFlowProvider>
      <StudioDesignerInner />
    </ReactFlowProvider>
  );
}
