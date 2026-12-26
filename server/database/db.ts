import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AuthUser } from '../core/security.ts';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'electromind.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS circuits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    circuit_name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    circuit_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS simulations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    circuit_id INTEGER,
    analysis_type TEXT NOT NULL,
    input_parameters TEXT NOT NULL,
    results TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (circuit_id) REFERENCES circuits(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS ai_conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    question TEXT NOT NULL,
    topic TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS lab_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    experiment_name TEXT NOT NULL,
    report_data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export function getUserByEmail(email: string): {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
} | null {
  const row = db
    .prepare('SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = ?')
    .get(email.toLowerCase());
  if (!row) return null;
  return {
    id: Number(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at),
  };
}

export function createUser(fullName: string, email: string, passwordHash: string): AuthUser {
  const now = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO users (full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
    .run(fullName.trim(), email.toLowerCase().trim(), passwordHash, now);
  return {
    id: Number(result.lastInsertRowid),
    fullName: fullName.trim(),
    email: email.toLowerCase().trim(),
    createdAt: now,
  };
}

export function updateUserFullName(userId: number, fullName: string): AuthUser | null {
  db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName.trim(), userId);
  const row = db
    .prepare('SELECT id, full_name, email, created_at FROM users WHERE id = ?')
    .get(userId);
  if (!row) return null;
  return {
    id: Number(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    createdAt: String(row.created_at),
  };
}

export function createSession(userId: number, tokenHash: string, expiresAt: string): void {
  const now = new Date().toISOString();
  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    userId,
    tokenHash,
    expiresAt,
    now
  );
}

export function deleteSession(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function getSessionUserByTokenHash(tokenHash: string): AuthUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);
  if (!row) return null;
  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    deleteSession(tokenHash);
    return null;
  }
  return {
    id: Number(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    createdAt: String(row.created_at),
  };
}

export function saveSimulationRecord(
  userId: number | null,
  circuitId: number | null,
  analysisType: string,
  inputParameters: unknown,
  results: unknown
): void {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO simulations (user_id, circuit_id, analysis_type, input_parameters, results, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    userId,
    circuitId,
    analysisType,
    JSON.stringify(inputParameters),
    JSON.stringify(results),
    now
  );
}

export function saveTutorConversation(
  userId: number | null,
  question: string,
  topic: string,
  answer: string
): void {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO ai_conversations (user_id, question, topic, answer, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, question, topic, answer, now);
}
