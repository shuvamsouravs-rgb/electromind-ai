export type ComponentCategory =
  | 'passive'
  | 'semiconductor'
  | 'power'
  | 'analog'
  | 'digital'
  | 'filter'
  | 'connectivity';

export type SimulationSupport = 'analog_mna' | 'digital_logic' | 'filter_model' | 'visual_only';

export type ComponentKind =
  // Passive
  | 'resistor'
  | 'variable_resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'polarized_capacitor'
  | 'inductor'
  | 'transformer'
  | 'switch'
  | 'push_button'
  | 'fuse'
  // Semiconductor
  | 'diode'
  | 'zener_diode'
  | 'led'
  | 'photodiode'
  | 'schottky_diode'
  | 'rectifier_diode'
  | 'npn_transistor'
  | 'pnp_transistor'
  | 'mosfet'
  | 'jfet'
  | 'scr'
  | 'triac'
  // Power
  | 'dc_source'
  | 'ac_source'
  | 'dc_current_source'
  | 'ac_current_source'
  | 'battery'
  | 'ground'
  | 'signal_generator'
  // Analog ICs
  | 'opamp'
  | 'comparator'
  | 'voltage_regulator'
  | 'rectifier'
  | 'bridge_rectifier'
  | 'timer_555'
  | 'instrumentation_amp'
  | 'amplifier_block'
  // Digital Logic Gates & Sequential
  | 'logic_input'
  | 'logic_output'
  | 'clock_input'
  | 'gate_and'
  | 'gate_or'
  | 'gate_not'
  | 'gate_nand'
  | 'gate_nor'
  | 'gate_xor'
  | 'gate_xnor'
  | 'ff_sr'
  | 'ff_jk'
  | 'ff_d'
  | 'ff_t'
  | 'mux_2to1'
  | 'demux_1to2'
  | 'encoder_4to2'
  | 'decoder_2to4'
  | 'half_adder'
  | 'full_adder'
  | 'counter_2bit'
  | 'shift_register'
  // Filters
  | 'filter_rc_lowpass'
  | 'filter_rc_highpass'
  | 'filter_rl'
  | 'filter_rlc_bandpass'
  | 'filter_bandstop'
  | 'filter_active_lp'
  | 'filter_active_hp'
  | 'filter_butterworth'
  // Connectivity & Probes
  | 'junction'
  | 'input_terminal'
  | 'output_terminal'
  | 'voltage_probe'
  | 'current_probe'
  | 'scope_probe';

export type WireKind = 'power' | 'ground' | 'signal' | 'digital';

export interface CircuitComponentItem {
  id: string;
  type: ComponentKind;
  label: string;
  value: number;
  unit: string;
  position: { x: number; y: number };
  rotation?: number; // 0, 90, 180, 270
  closed?: boolean; // for switch / push_button
  blown?: boolean; // for fuse
  frequency?: number; // for ac_source / signal_generator / clock
  phase?: number; // for ac_source / signal_generator
  tolerance?: string; // e.g., "5%"
  voltageRating?: string; // e.g., "25 V"
  currentRating?: string; // e.g., "1 A"
  forwardVoltage?: number; // for diodes / LEDs
  ledColor?: string; // for LED
  wiperPercent?: number; // for potentiometer
  logicState?: 0 | 1; // for logic_input / clock
  secondaryValue?: number; // e.g., C in RC filter, or R2
  secondaryUnit?: string;
  gain?: number; // for amplifier / active filter
  mode?: 'analog' | 'digital';
}

export interface CircuitWire {
  id: string;
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
  wireKind?: WireKind;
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
  unsupportedComponents?: string[];
  nets: Array<{ id: string; terminals: string[]; isGround: boolean }>;
}

export interface DcBranchResult {
  componentId: string;
  label: string;
  type: ComponentKind;
  valueDisplay: string;
  nodeA: string;
  nodeB: string;
  voltageDrop: number;
  current: number;
  power: number;
  state?: 'conducting' | 'reverse' | 'open' | 'closed' | 'active' | 'visual_only';
  note?: string;
}

export interface DcSimulationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  nodeVoltages: Array<{ nodeId: string; voltage: number; terminals: string[] }>;
  branches: DcBranchResult[];
  totalSourcePower: number;
  totalDissipatedPower: number;
  unsupportedComponents?: string[];
}

export interface TransientSimulationResult {
  circuitType: 'rc' | 'rl' | 'rlc';
  time: number[];
  voltage: number[];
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

export interface DigitalSimulationResult {
  pinStates: Record<string, 0 | 1>; // key: `${compId}:${handle}`
  nodeStates: Record<string, Record<string, 0 | 1>>;
  edgeStates: Record<string, 0 | 1>;
  nextMemory: Record<string, { q: 0 | 1; count?: number; reg?: Array<0 | 1> }>;
  truthTable: {
    inputs: Array<{ id: string; label: string }>;
    outputs: Array<{ id: string; label: string }>;
    rows: Array<{ inVals: Array<0 | 1>; outVals: Array<0 | 1> }>;
  };
  warnings: string[];
}
