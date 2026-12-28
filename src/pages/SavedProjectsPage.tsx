import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Code2, Copy, Download, Pencil, Play, Search, Trash2, Upload } from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import {
  createCircuit,
  deleteCircuit,
  extractApiError,
  fetchCircuits,
  updateCircuit,
} from '../services/api';
import { CIRCUIT_PRESETS } from '../services/circuitPresets';
import { exportCircuitJson, parseImportedCircuitJson } from '../services/circuitExport';
import { useAuth } from '../hooks/useAuth';
import type { SavedCircuitRecord } from '../types/electronics';

export function SavedProjectsPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [circuits, setCircuits] = useState<SavedCircuitRecord[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inspectJson, setInspectJson] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError('');
    try {
      const list = await fetchCircuits();
      setCircuits(list);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return circuits;
    return circuits.filter(
      (c) =>
        c.circuitName.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [circuits, query]);

  const handleDelete = async (id: number) => {
    try {
      await deleteCircuit(id);
      setCircuits((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleDuplicate = async (item: SavedCircuitRecord) => {
    try {
      const created = await createCircuit({
        circuitName: `${item.circuitName} (Copy)`,
        description: item.description,
        circuitJson: item.circuitJson,
      });
      setCircuits((prev) => [created, ...prev]);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleRenameSubmit = async (item: SavedCircuitRecord) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await updateCircuit(item.id, {
        circuitName: trimmed,
        description: item.description,
        circuitJson: item.circuitJson,
      });
      setCircuits((prev) => prev.map((c) => (c.id === item.id ? updated : c)));
      setRenamingId(null);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      const { name, circuit } = parseImportedCircuitJson(await file.text());
      if (isAuthenticated) {
        const created = await createCircuit({
          circuitName: name,
          description: 'Imported from JSON file.',
          circuitJson: circuit,
        });
        setCircuits((prev) => [created, ...prev]);
      } else {
        navigate('/designer', { state: { circuit, circuitName: name } });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import JSON.');
    }
  };

  return (
    <AppShell
      title="Saved Projects"
      subtitle="Manage schematics stored in your SQLite database or open built-in lab templates"
      actions={
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJson(file);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
          <Link
            to="/designer"
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            New Circuit
          </Link>
        </div>
      }
    >
      {!isAuthenticated ? (
        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-8 text-center space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Sign in to access personal saved circuits</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Create a local student account to store, edit, and delete your circuit diagrams in SQLite. You can still launch any built-in lab preset below immediately.
          </p>
          <div className="flex justify-center gap-3">
            <Link to="/login" className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500">
              Sign In
            </Link>
            <Link to="/register" className="rounded-lg border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800">
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved circuits…"
              className="w-full rounded-lg border border-slate-700 bg-[#0D1322] pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-400">Loading saved projects…</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-8 text-center">
              <p className="text-sm text-slate-400">No saved circuits yet.</p>
              <Link to="/designer" className="mt-3 inline-block text-xs font-medium text-cyan-400 hover:text-cyan-300">
                Open Circuit Designer to save your first circuit
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 flex flex-col justify-between space-y-4">
                  <div>
                    {renamingId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRenameSubmit(item);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                          className="flex-1 rounded border border-blue-500 bg-[#0B1020] px-2 py-1 text-sm text-white focus:outline-none"
                        />
                        <button
                          onClick={() => void handleRenameSubmit(item)}
                          className="rounded bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <h3 className="font-display text-base font-semibold text-white">{item.circuitName}</h3>
                    )}
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                      {item.description || 'Saved circuit schematic'}
                    </p>
                    <p className="mt-2 font-mono text-[11px] text-slate-500">
                      {item.circuitJson.components.length} parts · {item.circuitJson.connections.length} wires ·{' '}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
                    <button
                      onClick={() =>
                        navigate('/designer', {
                          state: {
                            circuit: item.circuitJson,
                            circuitId: item.id,
                            circuitName: item.circuitName,
                          },
                        })
                      }
                      className="rounded-lg bg-blue-600/20 border border-blue-500/40 px-2.5 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-600/30"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() =>
                        navigate('/simulator', {
                          state: {
                            mode: 'dc',
                            circuit: item.circuitJson,
                            circuitId: item.id,
                            circuitName: item.circuitName,
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <Play className="h-3 w-3" />
                      Sim
                    </button>
                    <button
                      onClick={() => {
                        setRenamingId(item.id);
                        setRenameDraft(item.circuitName);
                      }}
                      title="Rename circuit"
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void handleDuplicate(item)}
                      title="Duplicate circuit"
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => exportCircuitJson(item.circuitJson, item.circuitName)}
                      title="Export JSON"
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-cyan-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setInspectJson(JSON.stringify(item.circuitJson, null, 2))}
                      title="View JSON netlist"
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      title="Delete circuit"
                      className="ml-auto rounded-lg border border-slate-700 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Built-in Reference Templates */}
      <div className="mt-8 space-y-4">
        <h2 className="font-display text-base font-semibold text-white">Reference Lab Templates</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {CIRCUIT_PRESETS.map((preset) => (
            <div key={preset.id} className="rounded-xl border border-slate-800 bg-[#0D1322] p-4 flex flex-col justify-between space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">{preset.name}</h3>
                <p className="mt-1 text-xs text-slate-400">{preset.description}</p>
              </div>
              <button
                onClick={() =>
                  navigate('/designer', {
                    state: { circuit: preset.circuit, circuitName: preset.name },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50"
              >
                Open in Designer
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* JSON Netlist Modal */}
      {inspectJson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-[#0D1322] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-white">Circuit JSON Netlist</h3>
              <button
                onClick={() => setInspectJson(null)}
                className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                Close
              </button>
            </div>
            <pre className="max-h-96 overflow-auto rounded-lg border border-slate-800 bg-[#070B14] p-4 font-mono text-xs text-cyan-300">
              {inspectJson}
            </pre>
          </div>
        </div>
      )}
    </AppShell>
  );
}
