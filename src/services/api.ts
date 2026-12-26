import axios from 'axios';
import type {
  AcSimulationResult,
  CalculationResult,
  CircuitJSON,
  DashboardSummary,
  DcSimulationResult,
  FilterAnalysisResult,
  LabReportData,
  SavedCircuitRecord,
  SavedLabReport,
  TopologyValidationResult,
  TransientSimulationResult,
  TutorResponse,
  UserProfile,
  WaveformResult,
} from '../types/electronics';

let inMemoryToken: string | null = null;

export function setApiToken(token: string | null): void {
  inMemoryToken = token;
}

export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

export function extractApiError(err: unknown, fallback = 'Request failed. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string } | undefined;
    return data?.error || err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

// Auth
export const registerUser = (payload: { fullName: string; email: string; password: string }) =>
  api.post<{ user: UserProfile; token: string }>('/auth/register', payload).then((r) => r.data);

export const loginUser = (payload: { email: string; password: string }) =>
  api.post<{ user: UserProfile; token: string }>('/auth/login', payload).then((r) => r.data);

export const logoutUser = () => api.post('/auth/logout').then((r) => r.data);

export const fetchProfile = () =>
  api
    .get<{
      user: UserProfile;
      stats: { circuits: number; simulations: number; reports: number; tutorQuestions: number };
    }>('/profile')
    .then((r) => r.data);

export const updateProfileName = (fullName: string) =>
  api.put<{ user: UserProfile }>('/profile', { fullName }).then((r) => r.data);

// Dashboard
export const fetchDashboardSummary = () =>
  api.get<DashboardSummary>('/dashboard/summary').then((r) => r.data);

// Circuits
export const fetchCircuits = () =>
  api.get<{ circuits: SavedCircuitRecord[] }>('/circuits').then((r) => r.data.circuits);

export const createCircuit = (payload: {
  circuitName: string;
  description: string;
  circuitJson: CircuitJSON;
}) => api.post<{ circuit: SavedCircuitRecord }>('/circuits', payload).then((r) => r.data.circuit);

export const updateCircuit = (
  id: number,
  payload: { circuitName: string; description: string; circuitJson: CircuitJSON }
) => api.put<{ circuit: SavedCircuitRecord }>(`/circuits/${id}`, payload).then((r) => r.data.circuit);

export const deleteCircuit = (id: number) => api.delete(`/circuits/${id}`).then((r) => r.data);

export const validateCircuit = (circuitJson: CircuitJSON) =>
  api.post<TopologyValidationResult>('/circuits/validate', circuitJson).then((r) => r.data);

// Simulations
export const simulateDc = (circuitJson: CircuitJSON, circuitId?: number | null) =>
  api.post<DcSimulationResult>('/simulate/dc', { circuitJson, circuitId: circuitId ?? null }).then((r) => r.data);

export const simulateTransient = (payload: {
  circuitType: 'rc' | 'rl' | 'rlc';
  resistance: number;
  capacitance?: number;
  inductance?: number;
  sourceVoltage: number;
  initialVoltage?: number;
  initialCurrent?: number;
  duration: number;
  samples: number;
  mode?: 'charge' | 'discharge';
}) => api.post<TransientSimulationResult>('/simulate/transient', payload).then((r) => r.data);

export const simulateAc = (payload: {
  topology: 'series_rlc' | 'parallel_rlc' | 'rc_lowpass' | 'rc_highpass';
  resistance: number;
  inductance?: number;
  capacitance?: number;
  inputVoltage: number;
  startFreq: number;
  endFreq: number;
  points: number;
}) => api.post<AcSimulationResult>('/simulate/ac', payload).then((r) => r.data);

// Calculators
export const runCalculation = (type: string, inputs: Record<string, number | number[]>) =>
  api.post<CalculationResult>(`/calculate/${type}`, inputs).then((r) => r.data);

// Waveforms & Filters
export const fetchWaveform = (payload: {
  waveformType: 'sine' | 'square' | 'triangle' | 'sawtooth';
  amplitude: number;
  frequency: number;
  phaseDeg: number;
  duration: number;
  samples: number;
  dcOffset?: number;
  compareEnabled?: boolean;
  comparePhaseDeg?: number;
  compareAmplitude?: number;
}) => api.post<WaveformResult>('/waveforms/generate', payload).then((r) => r.data);

export const fetchFilterAnalysis = (payload: {
  filterType: 'lowpass' | 'highpass';
  resistance: number;
  capacitance: number;
  testFrequency: number;
  points?: number;
}) => api.post<FilterAnalysisResult>('/filters/analyze', payload).then((r) => r.data);

// Tutor
export const fetchTutorTopics = () =>
  api
    .get<{
      topics: Array<{
        id: string;
        title: string;
        formula: string;
        explanation: string;
        steps: string[];
        related: string[];
      }>;
    }>('/tutor/topics')
    .then((r) => r.data.topics);

export const askTutor = (question: string) =>
  api.post<TutorResponse>('/tutor/ask', { question }).then((r) => r.data);

// Lab Reports
export const fetchSavedReports = () =>
  api.get<{ reports: SavedLabReport[] }>('/reports').then((r) => r.data.reports);

export const saveLabReport = (report: LabReportData) =>
  api.post<{ report: SavedLabReport }>('/reports/save', report).then((r) => r.data.report);

export async function downloadLabReportPdf(report: LabReportData): Promise<void> {
  const response = await api.post('/reports/generate', report, { responseType: 'blob' });
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName =
    report.experimentTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) ||
    'ElectroMind_Lab_Report';
  link.href = url;
  link.download = `${safeName}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
