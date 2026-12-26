import { useEffect, useState } from 'react';
import { Download, Plus, Save, Trash2 } from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import {
  downloadLabReportPdf,
  extractApiError,
  fetchSavedReports,
  saveLabReport,
} from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type { LabReportData, ObservationRow, SavedLabReport } from '../types/electronics';

const DEFAULT_REPORT: LabReportData = {
  experimentTitle: 'Verification of RC Low-Pass Filter Frequency Response',
  studentName: '',
  courseName: 'B.Tech Electronics & Communication Engineering',
  date: new Date().toISOString().slice(0, 10),
  aim: 'To design a first-order RC low-pass filter, determine its cutoff frequency analytically, and verify its magnitude and phase response through numerical simulation.',
  components: 'Resistor R = 1 kΩ, Capacitor C = 0.1 µF, Function Generator (5 Vpp sine wave), Digital Oscilloscope (simulated), Connecting Wires.',
  theory: 'For a first-order RC low-pass filter, the transfer function is H(jω) = 1 / (1 + jωRC). The −3 dB cutoff frequency is fc = 1 / (2πRC). Below fc, signals pass with near-unity gain; above fc, gain attenuates at −20 dB/decade.',
  calculations: 'τ = R × C = 1000 × 0.1×10⁻⁶ = 0.0001 s (0.1 ms)\nfc = 1 / (2π × 0.0001) = 1591.55 Hz\nAt f = fc: |H(jω)| = 0.7071 (−3.01 dB), ∠H(jω) = −45°',
  simulationResults: 'Simulated AC Bode sweep confirms −3.01 dB attenuation at 1591.5 Hz and −20.04 dB at 15.9 kHz (one decade above cutoff).',
  observations: [
    { trial: 1, inputValue: '159 Hz', calculatedValue: '-0.04 dB', simulatedValue: '-0.04 dB', errorPercent: '0.0%' },
    { trial: 2, inputValue: '1591.5 Hz', calculatedValue: '-3.01 dB', simulatedValue: '-3.01 dB', errorPercent: '0.0%' },
    { trial: 3, inputValue: '15915 Hz', calculatedValue: '-20.04 dB', simulatedValue: '-20.04 dB', errorPercent: '0.0%' },
  ],
  result: 'The measured cutoff frequency matches the theoretical value fc = 1591.55 Hz with negligible numerical error.',
  conclusion: 'First-order RC low-pass behavior matches analytical transfer-function predictions across passband, cutoff, and stopband frequencies.',
  circuitName: 'RC Low-Pass Filter (1 kΩ, 0.1 µF)',
};

export function LabReportPage() {
  const { user, isAuthenticated } = useAuth();
  const [report, setReport] = useState<LabReportData>({
    ...DEFAULT_REPORT,
    studentName: user?.fullName ?? '',
  });
  const [savedReports, setSavedReports] = useState<SavedLabReport[]>([]);
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user?.fullName && !report.studentName) {
      setReport((prev) => ({ ...prev, studentName: user.fullName }));
    }
    if (isAuthenticated) {
      fetchSavedReports()
        .then(setSavedReports)
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user]);

  const updateField = <K extends keyof LabReportData>(key: K, value: LabReportData[K]) => {
    setReport((prev) => ({ ...prev, [key]: value }));
  };

  const addObservationRow = () => {
    const nextTrial = report.observations.length + 1;
    const row: ObservationRow = {
      trial: nextTrial,
      inputValue: '',
      calculatedValue: '',
      simulatedValue: '',
      errorPercent: '',
    };
    updateField('observations', [...report.observations, row]);
  };

  const updateObservation = (index: number, patch: Partial<ObservationRow>) => {
    const next = report.observations.map((r, i) => (i === index ? { ...r, ...patch } : r));
    updateField('observations', next);
  };

  const removeObservation = (index: number) => {
    const next = report.observations
      .filter((_, i) => i !== index)
      .map((r, i) => ({ ...r, trial: i + 1 }));
    updateField('observations', next);
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      setStatus({ type: 'error', text: 'Sign in first to save lab reports to SQLite.' });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const saved = await saveLabReport(report);
      setSavedReports((prev) => [saved, ...prev]);
      setStatus({ type: 'ok', text: 'Lab report saved to database.' });
    } catch (err) {
      setStatus({ type: 'error', text: extractApiError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await downloadLabReportPdf(report);
      setStatus({ type: 'ok', text: 'PDF report generated and downloaded.' });
    } catch (err) {
      setStatus({ type: 'error', text: extractApiError(err, 'Failed to generate PDF.') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Lab Report Generator"
      subtitle="Compile structured electronics experiment reports and export formatted PDFs"
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1322] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </button>
        </div>
      }
    >
      {status && (
        <div
          className={`mb-5 rounded-lg border px-4 py-2.5 text-xs ${
            status.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {status.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Experiment Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Experiment Title</label>
                <input
                  type="text"
                  value={report.experimentTitle}
                  onChange={(e) => updateField('experimentTitle', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Student Name</label>
                <input
                  type="text"
                  value={report.studentName}
                  onChange={(e) => updateField('studentName', e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Date</label>
                <input
                  type="date"
                  value={report.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Course / Department</label>
                <input
                  type="text"
                  value={report.courseName}
                  onChange={(e) => updateField('courseName', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Circuit Diagram Reference</label>
                <input
                  type="text"
                  value={report.circuitName ?? ''}
                  onChange={(e) => updateField('circuitName', e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
          </div>

          {(
            [
              { key: 'aim', label: 'Aim', rows: 2 },
              { key: 'components', label: 'Required Components', rows: 2 },
              { key: 'theory', label: 'Theory & Equations', rows: 3 },
              { key: 'calculations', label: 'Mathematical Calculations', rows: 4 },
              { key: 'simulationResults', label: 'Simulation Results', rows: 3 },
            ] as const
          ).map((field) => (
            <div key={field.key} className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <label className="block text-xs font-semibold text-slate-300 mb-2">{field.label}</label>
              <textarea
                rows={field.rows}
                value={report[field.key]}
                onChange={(e) => updateField(field.key, e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-blue-500 focus:outline-none font-mono"
              />
            </div>
          ))}

          {/* Observation Table */}
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-300">Observation Table</h3>
              <button
                onClick={addObservationRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-cyan-300 hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Row
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">Input</th>
                    <th className="py-2 pr-2">Calculated</th>
                    <th className="py-2 pr-2">Simulated</th>
                    <th className="py-2 pr-2">Error %</th>
                    <th className="py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {report.observations.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2 font-mono text-slate-400">{row.trial}</td>
                      <td className="py-2 pr-2">
                        <input
                          value={row.inputValue}
                          onChange={(e) => updateObservation(idx, { inputValue: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#070B14] px-2 py-1 font-mono text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          value={row.calculatedValue}
                          onChange={(e) => updateObservation(idx, { calculatedValue: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#070B14] px-2 py-1 font-mono text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          value={row.simulatedValue}
                          onChange={(e) => updateObservation(idx, { simulatedValue: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-[#070B14] px-2 py-1 font-mono text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          value={row.errorPercent}
                          onChange={(e) => updateObservation(idx, { errorPercent: e.target.value })}
                          className="w-20 rounded border border-slate-700 bg-[#070B14] px-2 py-1 font-mono text-white"
                        />
                      </td>
                      <td className="py-2 text-right">
                        <button onClick={() => removeObservation(idx)} className="text-rose-400 hover:text-rose-300">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <label className="block text-xs font-semibold text-slate-300 mb-2">Result</label>
              <textarea
                rows={3}
                value={report.result}
                onChange={(e) => updateField('result', e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <label className="block text-xs font-semibold text-slate-300 mb-2">Conclusion</label>
              <textarea
                rows={3}
                value={report.conclusion}
                onChange={(e) => updateField('conclusion', e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* Saved Reports Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Saved Lab Reports</h2>
            {!isAuthenticated ? (
              <p className="text-xs text-slate-400">
                Sign in to persist your experiment reports. PDF downloads always work directly without signing in.
              </p>
            ) : savedReports.length === 0 ? (
              <p className="text-xs text-slate-400">No reports saved yet.</p>
            ) : (
              <div className="space-y-2">
                {savedReports.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setReport(r.reportData)}
                    className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2.5 text-left hover:border-blue-500/40"
                  >
                    <p className="text-xs font-medium text-white truncate">{r.experimentName}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
