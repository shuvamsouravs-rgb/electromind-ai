export type ComponentKind =
  | 'resistor'
  | 'capacitor'
  | 'inductor'
  | 'dc_source'
  | 'ac_source'
  | 'ground'
  | 'switch';

export interface CircuitComponentItem {
  id: string;
  type: ComponentKind;
  label: string;
  value: number;
  unit: string;
  position: { x: number; y: number };
  closed?: boolean; // for switch
  frequency?: number; // for ac_source
  phase?: number; // for ac_source
}

export interface CircuitWire {
  id: string;
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}

export interface CircuitJSON {
  components: CircuitComponentItem[];
  connections: CircuitWire[];
  nodes?: Array<{ id: string; components: string[] }>;
}

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  createdAt: string;
}

export interface SavedCircuitRecord {
  id: number;
  userId: number;
  circuitName: string;
  description: string;
  circuitJson: CircuitJSON;
  createdAt: string;
  updatedAt?: string;
}

export interface CalculationStep {
  label: string;
  expression: string;
}

export interface CalculationResult {
  calculator: string;
  formula: string;
  steps: CalculationStep[];
  result: Record<string, { value: number; unit: string; label: string }>;
  summary: string;
}

export interface TopologyValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  nodeCount: number;
  componentCount: number;
  wireCount: number;
  nets: Array<{ id: string; terminals: string[]; isGround: boolean }>;
}

export interface DcSimulationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  nodeVoltages: Array<{ nodeId: string; voltage: number; terminals: string[] }>;
  branches: Array<{
    componentId: string;
    label: string;
    type: ComponentKind;
    valueDisplay: string;
    nodeA: string;
    nodeB: string;
    voltageDrop: number;
    current: number;
    power: number;
    note?: string;
  }>;
  totalSourcePower: number;
  totalDissipatedPower: number;
}

export interface TransientSimulationResult {
  circuitType: 'rc' | 'rl' | 'rlc';
  time: number[];
  voltage: number[]; // capacitor voltage or resistor voltage
  current: number[];
  sourceVoltage: number[];
  inductorVoltage?: number[];
  resistorVoltage?: number[];
  metrics: Record<string, { value: number; unit: string; label: string }>;
  formula: string;
  regime?: string;
}

export interface AcSimulationResult {
  topology: 'series_rlc' | 'parallel_rlc' | 'rc_lowpass' | 'rc_highpass';
  frequency: number[];
  impedanceMag: number[];
  impedancePhase: number[];
  currentMag: number[];
  gainDb: number[];
  transferPhase: number[];
  metrics: Record<string, { value: number; unit: string; label: string }>;
  formula: string;
}

export interface WaveformResult {
  time: number[];
  channelA: number[];
  channelB?: number[];
  metrics: {
    peakVoltage: number;
    peakToPeakVoltage: number;
    rmsVoltage: number;
    frequency: number;
    period: number;
    phaseDifference: number;
    dcOffset: number;
  };
}

export interface FilterAnalysisResult {
  filterType: 'lowpass' | 'highpass';
  cutoffFrequency: number;
  angularCutoff: number;
  timeConstant: number;
  testFrequency: number;
  gainAtTest: number;
  gainDbAtTest: number;
  phaseAtTest: number;
  frequency: number[];
  magnitudeDb: number[];
  magnitudeLinear: number[];
  phaseDeg: number[];
  formula: string;
  steps: CalculationStep[];
}

export interface TutorResponse {
  topic: string;
  supported: boolean;
  answer: string;
  formula?: string;
  steps: string[];
  calculatedResult?: string;
  relatedTopics: string[];
  engineMode: 'local-rule-based';
}

export interface ObservationRow {
  trial: number;
  inputValue: string;
  calculatedValue: string;
  simulatedValue: string;
  errorPercent: string;
}

export interface LabReportData {
  experimentTitle: string;
  studentName: string;
  courseName: string;
  date: string;
  aim: string;
  components: string;
  theory: string;
  calculations: string;
  simulationResults: string;
  observations: ObservationRow[];
  result: string;
  conclusion: string;
  circuitName?: string;
}

export interface SavedLabReport {
  id: number;
  userId: number;
  experimentName: string;
  reportData: LabReportData;
  createdAt: string;
}

export interface DashboardSummary {
  totalCircuits: number;
  totalSimulations: number;
  totalReports: number;
  totalTutorQuestions: number;
  simulationsByType: Array<{ type: string; count: number }>;
  recentActivity: Array<{
    id: string;
    category: 'circuit' | 'simulation' | 'report' | 'tutor';
    title: string;
    subtitle: string;
    createdAt: string;
  }>;
}
