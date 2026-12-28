import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  createSession,
  createUser,
  db,
  deleteSession,
  getUserByEmail,
  saveSimulationRecord,
  saveTutorConversation,
  updateUserFullName,
} from './server/database/db.ts';
import {
  type AuthenticatedRequest,
  createSessionToken,
  hashPassword,
  optionalAuth,
  requireAuth,
  verifyPassword,
} from './server/core/security.ts';
import {
  analyzeFilter,
  generateWaveform,
  runCalculator,
  solveAcFrequencyResponse,
  solveDcMna,
  solveTransient,
  validateCircuitTopology,
} from './server/simulation/engine.ts';
import { askLocalTutor, TUTOR_TOPICS } from './server/services/tutor.ts';
import { buildLabReportPdf } from './server/services/pdfReport.ts';
import type { CircuitJSON, DashboardSummary } from './src/types/electronics.ts';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// ---------------------------------------------------------------------------
// Zod Validation Schemas
// ---------------------------------------------------------------------------

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

const ALL_COMPONENT_TYPES = [
  'resistor', 'variable_resistor', 'potentiometer', 'capacitor', 'polarized_capacitor',
  'inductor', 'transformer', 'switch', 'push_button', 'fuse',
  'diode', 'zener_diode', 'led', 'photodiode', 'schottky_diode', 'rectifier_diode',
  'npn_transistor', 'pnp_transistor', 'mosfet', 'jfet', 'scr', 'triac',
  'dc_source', 'ac_source', 'dc_current_source', 'ac_current_source', 'battery', 'ground', 'signal_generator',
  'opamp', 'comparator', 'voltage_regulator', 'rectifier', 'bridge_rectifier', 'timer_555',
  'instrumentation_amp', 'amplifier_block',
  'logic_input', 'logic_output', 'clock_input', 'gate_and', 'gate_or', 'gate_not',
  'gate_nand', 'gate_nor', 'gate_xor', 'gate_xnor', 'ff_sr', 'ff_jk', 'ff_d', 'ff_t',
  'mux_2to1', 'demux_1to2', 'encoder_4to2', 'decoder_2to4', 'half_adder', 'full_adder',
  'counter_2bit', 'shift_register',
  'filter_rc_lowpass', 'filter_rc_highpass', 'filter_rl', 'filter_rlc_bandpass',
  'filter_bandstop', 'filter_active_lp', 'filter_active_hp', 'filter_butterworth',
  'junction', 'input_terminal', 'output_terminal', 'voltage_probe', 'current_probe', 'scope_probe',
] as const;

const componentSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(ALL_COMPONENT_TYPES),
  label: z.string().min(1).max(40),
  value: z.number().finite(),
  unit: z.string().max(16),
  position: z.object({ x: z.number().finite(), y: z.number().finite() }),
  rotation: z.number().finite().optional(),
  closed: z.boolean().optional(),
  blown: z.boolean().optional(),
  frequency: z.number().finite().positive().optional(),
  phase: z.number().finite().optional(),
  tolerance: z.string().max(20).optional(),
  voltageRating: z.string().max(20).optional(),
  currentRating: z.string().max(20).optional(),
  forwardVoltage: z.number().finite().positive().optional(),
  ledColor: z.string().max(20).optional(),
  wiperPercent: z.number().finite().min(0).max(100).optional(),
  logicState: z.union([z.literal(0), z.literal(1)]).optional(),
  secondaryValue: z.number().finite().optional(),
  secondaryUnit: z.string().max(16).optional(),
  gain: z.number().finite().optional(),
  mode: z.enum(['analog', 'digital']).optional(),
});

const wireSchema = z.object({
  id: z.string().min(1).max(120),
  source: z.string().min(1).max(80),
  sourceHandle: z.string().max(20),
  target: z.string().min(1).max(80),
  targetHandle: z.string().max(20),
  wireKind: z.enum(['power', 'ground', 'signal', 'digital']).optional(),
});

const circuitJsonSchema = z.object({
  components: z.array(componentSchema).max(200),
  connections: z.array(wireSchema).max(400),
});

const saveCircuitSchema = z.object({
  circuitName: z.string().trim().min(1).max(100),
  description: z.string().trim().max(400).optional().default(''),
  circuitJson: circuitJsonSchema,
});

const transientSchema = z.object({
  circuitType: z.enum(['rc', 'rl', 'rlc']),
  resistance: z.number().finite().positive(),
  capacitance: z.number().finite().positive().optional(),
  inductance: z.number().finite().positive().optional(),
  sourceVoltage: z.number().finite(),
  initialVoltage: z.number().finite().optional(),
  initialCurrent: z.number().finite().optional(),
  duration: z.number().finite().positive().max(100),
  samples: z.number().int().min(50).max(2000).optional().default(300),
  mode: z.enum(['charge', 'discharge']).optional().default('charge'),
});

const acSchema = z.object({
  topology: z.enum(['series_rlc', 'parallel_rlc', 'rc_lowpass', 'rc_highpass']),
  resistance: z.number().finite().positive(),
  inductance: z.number().finite().positive().optional(),
  capacitance: z.number().finite().positive().optional(),
  inputVoltage: z.number().finite().positive().optional().default(5),
  startFreq: z.number().finite().positive(),
  endFreq: z.number().finite().positive(),
  points: z.number().int().min(40).max(800).optional().default(240),
});

const waveformSchema = z.object({
  waveformType: z.enum(['sine', 'square', 'triangle', 'sawtooth']),
  amplitude: z.number().finite().positive().max(10000),
  frequency: z.number().finite().positive().max(1e7),
  phaseDeg: z.number().finite().min(-360).max(360),
  duration: z.number().finite().positive().max(10),
  samples: z.number().int().min(50).max(2000).default(400),
  dcOffset: z.number().finite().min(-10000).max(10000).optional().default(0),
  compareEnabled: z.boolean().optional().default(false),
  comparePhaseDeg: z.number().finite().min(-360).max(360).optional().default(0),
  compareAmplitude: z.number().finite().positive().max(10000).optional(),
});

const filterSchema = z.object({
  filterType: z.enum(['lowpass', 'highpass']),
  resistance: z.number().finite().positive(),
  capacitance: z.number().finite().positive(),
  testFrequency: z.number().finite().positive(),
  points: z.number().int().min(80).max(600).optional().default(240),
});

const reportSchema = z.object({
  experimentTitle: z.string().trim().min(1).max(150),
  studentName: z.string().trim().max(100).optional().default(''),
  courseName: z.string().trim().max(120).optional().default('Electronics & Communication Engineering'),
  date: z.string().trim().max(30).optional().default(''),
  aim: z.string().max(2000).optional().default(''),
  components: z.string().max(2000).optional().default(''),
  theory: z.string().max(5000).optional().default(''),
  calculations: z.string().max(5000).optional().default(''),
  simulationResults: z.string().max(5000).optional().default(''),
  observations: z
    .array(
      z.object({
        trial: z.number().int().min(1),
        inputValue: z.string().max(80),
        calculatedValue: z.string().max(80),
        simulatedValue: z.string().max(80),
        errorPercent: z.string().max(40),
      })
    )
    .max(50)
    .optional()
    .default([]),
  result: z.string().max(3000).optional().default(''),
  conclusion: z.string().max(3000).optional().default(''),
  circuitName: z.string().max(100).optional(),
});

// ---------------------------------------------------------------------------
// Authentication Endpoints
// ---------------------------------------------------------------------------

app.post('/api/auth/register', (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration data.' });
    return;
  }
  const existing = getUserByEmail(parsed.data.email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const passwordHash = hashPassword(parsed.data.password);
  const user = createUser(parsed.data.fullName, parsed.data.email, passwordHash);
  const { rawToken, tokenHash, expiresAt } = createSessionToken();
  createSession(user.id, tokenHash, expiresAt);
  res.status(201).json({ user, token: rawToken });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }
  const found = getUserByEmail(parsed.data.email);
  if (!found || !verifyPassword(parsed.data.password, found.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const { rawToken, tokenHash, expiresAt } = createSessionToken();
  createSession(found.id, tokenHash, expiresAt);
  res.json({
    user: {
      id: found.id,
      fullName: found.fullName,
      email: found.email,
      createdAt: found.createdAt,
    },
    token: rawToken,
  });
});

app.post('/api/auth/logout', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.sessionTokenHash) {
    deleteSession(req.sessionTokenHash);
  }
  res.json({ ok: true });
});

app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.id;
  const circuitsCount = Number(
    (db.prepare('SELECT COUNT(*) as c FROM circuits WHERE user_id = ?').get(userId) as { c: number }).c
  );
  const simsCount = Number(
    (db.prepare('SELECT COUNT(*) as c FROM simulations WHERE user_id = ?').get(userId) as { c: number }).c
  );
  const reportsCount = Number(
    (db.prepare('SELECT COUNT(*) as c FROM lab_reports WHERE user_id = ?').get(userId) as { c: number }).c
  );
  const tutorCount = Number(
    (db.prepare('SELECT COUNT(*) as c FROM ai_conversations WHERE user_id = ?').get(userId) as { c: number }).c
  );
  res.json({
    user: req.user,
    stats: {
      circuits: circuitsCount,
      simulations: simsCount,
      reports: reportsCount,
      tutorQuestions: tutorCount,
    },
  });
});

app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({ fullName: z.string().trim().min(2).max(80) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    return;
  }
  const updated = updateUserFullName(req.user!.id, parsed.data.fullName);
  res.json({ user: updated });
});

// ---------------------------------------------------------------------------
// Dashboard Summary Endpoint
// ---------------------------------------------------------------------------

app.get('/api/dashboard/summary', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id ?? null;

  const circuitCountRow = userId
    ? db.prepare('SELECT COUNT(*) as c FROM circuits WHERE user_id = ?').get(userId)
    : db.prepare('SELECT COUNT(*) as c FROM circuits').get();
  const simCountRow = userId
    ? db.prepare('SELECT COUNT(*) as c FROM simulations WHERE user_id = ?').get(userId)
    : db.prepare('SELECT COUNT(*) as c FROM simulations').get();
  const reportCountRow = userId
    ? db.prepare('SELECT COUNT(*) as c FROM lab_reports WHERE user_id = ?').get(userId)
    : db.prepare('SELECT COUNT(*) as c FROM lab_reports').get();
  const tutorCountRow = userId
    ? db.prepare('SELECT COUNT(*) as c FROM ai_conversations WHERE user_id = ?').get(userId)
    : db.prepare('SELECT COUNT(*) as c FROM ai_conversations').get();

  const simByTypeRows = (
    userId
      ? db
          .prepare('SELECT analysis_type as type, COUNT(*) as count FROM simulations WHERE user_id = ? GROUP BY analysis_type')
          .all(userId)
      : db.prepare('SELECT analysis_type as type, COUNT(*) as count FROM simulations GROUP BY analysis_type').all()
  ) as Array<{ type: string; count: number }>;

  const recentActivity: DashboardSummary['recentActivity'] = [];

  const recentCircuits = (
    userId
      ? db.prepare('SELECT id, circuit_name, description, created_at FROM circuits WHERE user_id = ? ORDER BY id DESC LIMIT 4').all(userId)
      : db.prepare('SELECT id, circuit_name, description, created_at FROM circuits ORDER BY id DESC LIMIT 4').all()
  ) as Array<{ id: number; circuit_name: string; description: string; created_at: string }>;

  for (const r of recentCircuits) {
    recentActivity.push({
      id: `circuit-${r.id}`,
      category: 'circuit',
      title: r.circuit_name,
      subtitle: r.description || 'Saved circuit schematic',
      createdAt: r.created_at,
    });
  }

  const recentSims = (
    userId
      ? db.prepare('SELECT id, analysis_type, created_at FROM simulations WHERE user_id = ? ORDER BY id DESC LIMIT 4').all(userId)
      : db.prepare('SELECT id, analysis_type, created_at FROM simulations ORDER BY id DESC LIMIT 4').all()
  ) as Array<{ id: number; analysis_type: string; created_at: string }>;

  for (const s of recentSims) {
    recentActivity.push({
      id: `sim-${s.id}`,
      category: 'simulation',
      title: `${s.analysis_type.toUpperCase()} Analysis`,
      subtitle: 'Completed numerical run',
      createdAt: s.created_at,
    });
  }

  const recentReports = (
    userId
      ? db.prepare('SELECT id, experiment_name, created_at FROM lab_reports WHERE user_id = ? ORDER BY id DESC LIMIT 3').all(userId)
      : db.prepare('SELECT id, experiment_name, created_at FROM lab_reports ORDER BY id DESC LIMIT 3').all()
  ) as Array<{ id: number; experiment_name: string; created_at: string }>;

  for (const rep of recentReports) {
    recentActivity.push({
      id: `report-${rep.id}`,
      category: 'report',
      title: rep.experiment_name,
      subtitle: 'Lab report saved',
      createdAt: rep.created_at,
    });
  }

  recentActivity.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json({
    totalCircuits: Number(circuitCountRow?.c ?? 0),
    totalSimulations: Number(simCountRow?.c ?? 0),
    totalReports: Number(reportCountRow?.c ?? 0),
    totalTutorQuestions: Number(tutorCountRow?.c ?? 0),
    simulationsByType: simByTypeRows.map((row) => ({ type: String(row.type), count: Number(row.count) })),
    recentActivity: recentActivity.slice(0, 8),
  } satisfies DashboardSummary);
});

// ---------------------------------------------------------------------------
// Circuits CRUD (Authenticated & Owner-Scoped)
// ---------------------------------------------------------------------------

app.get('/api/circuits', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare(
      'SELECT id, user_id, circuit_name, description, circuit_json, created_at, updated_at FROM circuits WHERE user_id = ? ORDER BY updated_at DESC'
    )
    .all(req.user!.id);
  const items = rows.map((row) => ({
    id: Number(row.id),
    userId: Number(row.user_id),
    circuitName: String(row.circuit_name),
    description: String(row.description),
    circuitJson: JSON.parse(String(row.circuit_json)) as CircuitJSON,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
  res.json({ circuits: items });
});

app.post('/api/circuits', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const parsed = saveCircuitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid circuit payload.' });
    return;
  }
  const now = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO circuits (user_id, circuit_name, description, circuit_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      req.user!.id,
      parsed.data.circuitName,
      parsed.data.description,
      JSON.stringify(parsed.data.circuitJson),
      now,
      now
    );
  res.status(201).json({
    circuit: {
      id: Number(result.lastInsertRowid),
      userId: req.user!.id,
      circuitName: parsed.data.circuitName,
      description: parsed.data.description,
      circuitJson: parsed.data.circuitJson,
      createdAt: now,
      updatedAt: now,
    },
  });
});

app.get('/api/circuits/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid circuit ID.' });
    return;
  }
  const row = db
    .prepare(
      'SELECT id, user_id, circuit_name, description, circuit_json, created_at, updated_at FROM circuits WHERE id = ? AND user_id = ?'
    )
    .get(id, req.user!.id);
  if (!row) {
    res.status(404).json({ error: 'Circuit not found.' });
    return;
  }
  res.json({
    circuit: {
      id: Number(row.id),
      userId: Number(row.user_id),
      circuitName: String(row.circuit_name),
      description: String(row.description),
      circuitJson: JSON.parse(String(row.circuit_json)) as CircuitJSON,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    },
  });
});

app.put('/api/circuits/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid circuit ID.' });
    return;
  }
  const parsed = saveCircuitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid circuit payload.' });
    return;
  }
  const existing = db
    .prepare('SELECT id FROM circuits WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Circuit not found.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE circuits SET circuit_name = ?, description = ?, circuit_json = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  ).run(
    parsed.data.circuitName,
    parsed.data.description,
    JSON.stringify(parsed.data.circuitJson),
    now,
    id,
    req.user!.id
  );
  res.json({
    circuit: {
      id,
      userId: req.user!.id,
      circuitName: parsed.data.circuitName,
      description: parsed.data.description,
      circuitJson: parsed.data.circuitJson,
      updatedAt: now,
    },
  });
});

app.delete('/api/circuits/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid circuit ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM circuits WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Circuit not found.' });
    return;
  }
  res.json({ deleted: true });
});

// ---------------------------------------------------------------------------
// Circuit Validation & Simulation Endpoints
// ---------------------------------------------------------------------------

app.post('/api/circuits/validate', (req: Request, res: Response) => {
  const parsed = circuitJsonSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid circuit JSON structure.' });
    return;
  }
  res.json(validateCircuitTopology(parsed.data));
});

app.post('/api/simulate/dc', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const bodySchema = z.object({
    circuitJson: circuitJsonSchema,
    circuitId: z.number().int().positive().nullable().optional(),
  });
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid circuit payload for DC MNA simulation.' });
    return;
  }
  const result = solveDcMna(parsed.data.circuitJson);
  if (result.valid) {
    saveSimulationRecord(
      req.user?.id ?? null,
      parsed.data.circuitId ?? null,
      'dc_mna',
      { componentCount: parsed.data.circuitJson.components.length },
      { totalSourcePower: result.totalSourcePower, totalDissipatedPower: result.totalDissipatedPower }
    );
  }
  res.json(result);
});

app.post('/api/simulate/transient', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const parsed = transientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid transient simulation parameters.' });
    return;
  }
  const result = solveTransient(parsed.data);
  saveSimulationRecord(req.user?.id ?? null, null, `${parsed.data.circuitType}_transient`, parsed.data, {
    metrics: result.metrics,
  });
  res.json(result);
});

app.post('/api/simulate/ac', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const parsed = acSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid AC sweep parameters.' });
    return;
  }
  if (parsed.data.endFreq <= parsed.data.startFreq) {
    res.status(400).json({ error: 'End frequency must be greater than start frequency.' });
    return;
  }
  const result = solveAcFrequencyResponse(parsed.data);
  saveSimulationRecord(req.user?.id ?? null, null, 'ac_sweep', parsed.data, { metrics: result.metrics });
  res.json(result);
});

// ---------------------------------------------------------------------------
// Electronics Calculator Endpoints
// ---------------------------------------------------------------------------

app.post('/api/calculate/ohms-law', (req: Request, res: Response) => {
  try {
    res.json(runCalculator('ohms_law', req.body));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/calculate/rlc', (req: Request, res: Response) => {
  try {
    res.json(runCalculator('rlc_impedance', req.body));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/calculate/resonance', (req: Request, res: Response) => {
  try {
    res.json(runCalculator('resonance', req.body));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/calculate/:type', (req: Request, res: Response) => {
  const calcType = String(req.params.type);
  try {
    res.json(runCalculator(calcType, req.body ?? {}));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// ---------------------------------------------------------------------------
// Waveform & Filter Endpoints
// ---------------------------------------------------------------------------

app.post('/api/waveforms/generate', (req: Request, res: Response) => {
  const parsed = waveformSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid waveform parameters.' });
    return;
  }
  res.json(generateWaveform(parsed.data));
});

app.post('/api/filters/analyze', (req: Request, res: Response) => {
  const parsed = filterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid filter parameters.' });
    return;
  }
  res.json(analyzeFilter(parsed.data));
});

// ---------------------------------------------------------------------------
// Local Rule-Based Electronics Tutor Endpoints
// ---------------------------------------------------------------------------

app.get('/api/tutor/topics', (_req: Request, res: Response) => {
  res.json({
    topics: TUTOR_TOPICS.map((t) => ({
      id: t.id,
      title: t.title,
      formula: t.formula,
      explanation: t.explanation,
      steps: t.steps,
      related: t.related,
    })),
  });
});

app.post('/api/tutor/ask', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({ question: z.string().trim().min(2).max(600) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter an electronics question.' });
    return;
  }
  const response = askLocalTutor(parsed.data.question);
  saveTutorConversation(req.user?.id ?? null, parsed.data.question, response.topic, response.answer);
  res.json(response);
});

// ---------------------------------------------------------------------------
// Lab Reports (PDF Generation & SQLite Storage)
// ---------------------------------------------------------------------------

app.get('/api/reports', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare('SELECT id, user_id, experiment_name, report_data, created_at FROM lab_reports WHERE user_id = ? ORDER BY id DESC')
    .all(req.user!.id);
  const reports = rows.map((r) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    experimentName: String(r.experiment_name),
    reportData: JSON.parse(String(r.report_data)),
    createdAt: String(r.created_at),
  }));
  res.json({ reports });
});

app.post('/api/reports/save', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid report fields.' });
    return;
  }
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO lab_reports (user_id, experiment_name, report_data, created_at) VALUES (?, ?, ?, ?)')
    .run(req.user!.id, parsed.data.experimentTitle, JSON.stringify(parsed.data), now);
  res.status(201).json({
    report: {
      id: Number(result.lastInsertRowid),
      userId: req.user!.id,
      experimentName: parsed.data.experimentTitle,
      reportData: parsed.data,
      createdAt: now,
    },
  });
});

app.post('/api/reports/generate', async (req: Request, res: Response) => {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid lab report data.' });
    return;
  }
  try {
    const pdfBuffer = await buildLabReportPdf(parsed.data);
    const safeFilename = parsed.data.experimentTitle
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'lab_report';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('PDF generation error:', err);
    res.status(500).json({ error: 'Unable to generate PDF lab report.' });
  }
});

// ---------------------------------------------------------------------------
// Health & Static / Vite Middleware
// ---------------------------------------------------------------------------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'ElectroMind AI', externalApiRequired: false });
});

const port = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ElectroMind AI server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
