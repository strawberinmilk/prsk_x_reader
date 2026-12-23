import { copyFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs';
import { dirname, join } from 'path';

/**
 * DBファイルのバックアップと synchronize 設定の解決を司るユーティリティ
 *
 * 背景: 以前は synchronize: true 固定で、エンティティ定義の変更時に
 *  キャラ設定や会話履歴が入ったDBが自動で書き換えられてしまう。
 *  マイグレーション移行までの安全弁として、
 *   - 環境変数で synchronize を切れるようにする
 *   - 起動時に DB のスナップショットを取っておく
 *  を行う。
 *
 * バックアップの失敗は致命的ではないため、このモジュールは例外を投げず、
 *  結果（成功／スキップ／警告）を返すだけで呼び出し側に判断を委ねる。
 */
export const MEMORY_DATABASE = ':memory:';

/** DBファイルと同一ディレクトリ配下に世代管理するバックアップを置く */
const BACKUP_DIR_NAME = 'backups';
const BACKUP_FILE_PREFIX = 'database-';
const BACKUP_FILE_SUFFIX = '.db';
/** 残しておくバックアップの世代数（既定値） */
const DEFAULT_BACKUP_KEEP = 5;
const DB_SYNCHRONIZE_ENV = 'DB_SYNCHRONIZE';
const DB_BACKUP_KEEP_ENV = 'DB_BACKUP_KEEP';
const TRUE_LITERALS = ['true', '1', 'yes', 'y'];

export type BackupStatus = 'created' | 'skipped';

export interface BackupResult {
  /** created: コピーを取得できた / skipped: 取得しなかった */
  status: BackupStatus;
  /** skipped 時の理由、または後片付け（古い世代の削除）に失敗した際の警告 */
  reason?: string;
  /** バックアップファイルのパス（created 時のみ） */
  backupPath?: string;
  /** バックアップ自体は成功したが後片付けに失敗した場合の警告 */
  warnings: string[];
}

/**
 * DB_SYNCHRONIZE で synchronize の有効／無効を決める
 *  - 未設定・空文字は無効（issue #25: マイグレーション管理のため既定は無効）
 *  - true / 1 / yes / y（大小区別なし）を明示した時だけ有効
 *  - false / 0 / off / no は無効
 */
export function resolveSynchronize(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env[DB_SYNCHRONIZE_ENV];
  if (raw === undefined || raw.trim() === '') {
    return false;
  }
  return TRUE_LITERALS.includes(raw.trim().toLowerCase());
}

/** DB_BACKUP_KEEP で残す世代数を決める（不正な値は既定値にフォールバック） */
export function resolveBackupKeep(env: Record<string, string | undefined> = process.env): number {
  const raw = env[DB_BACKUP_KEEP_ENV];
  if (raw === undefined) {
    return DEFAULT_BACKUP_KEEP;
  }
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed <= 0 || !Number.isInteger(parsed)) {
    return DEFAULT_BACKUP_KEEP;
  }
  return parsed;
}

/** タイムスタンプ（yyyyMMdd-HHmmss）。ファイル名として整列順に時系列となる */
function formatTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/**
 * バックアップディレクトリから古い世代を削除し、keep を超えないようにする
 */
export function pruneBackups(dir: string, keep: number): string[] {
  const names = readdirSync(dir)
    .filter((name) => name.startsWith(BACKUP_FILE_PREFIX) && name.endsWith(BACKUP_FILE_SUFFIX))
    .sort();
  const excess = names.slice(0, Math.max(names.length - keep, 0));
  const warnings: string[] = [];
  for (const name of excess) {
    try {
      unlinkSync(join(dir, name));
      const walPath = join(dir, `${name}-wal`);
      if (existsSync(walPath)) {
        unlinkSync(walPath);
      }
    } catch (error) {
      warnings.push(`バックアップの削除に失敗しました (${name}): ${describeError(error)}`);
    }
  }
  return warnings;
}

/**
 * DBファイルの起動時バックアップを取る
 *  - `:memory:` はスキップ
 *  - ファイルがまだ存在しない（初回起動）場合はスキップ
 *  - WAL / shm が残っている場合は同じ basename で一緒にコピーする
 *    （起動直前に書き込みが残っていた場合も復元できるように）
 */
export function backupDatabaseFile(dbPath: string, now: Date = new Date()): BackupResult {
  if (dbPath === MEMORY_DATABASE) {
    return { status: 'skipped', reason: 'インメモリDBのためバックアップをスキップ', warnings: [] };
  }
  if (!existsSync(dbPath)) {
    return { status: 'skipped', reason: 'DBファイルがまだ存在しないためスキップ', warnings: [] };
  }

  const dir = join(dirname(dbPath), BACKUP_DIR_NAME);
  const backupPath = join(dir, `${BACKUP_FILE_PREFIX}${formatTimestamp(now)}${BACKUP_FILE_SUFFIX}`);
  const warnings: string[] = [];

  try {
    mkdirSync(dir, { recursive: true });
    copyFileSync(dbPath, backupPath);
    const walPath = `${dbPath}-wal`;
    if (existsSync(walPath)) {
      copyFileSync(walPath, `${backupPath}-wal`);
    }
  } catch (error) {
    return { status: 'skipped', reason: `バックアップに失敗しました: ${describeError(error)}`, warnings };
  }

  try {
    warnings.push(...pruneBackups(dir, resolveBackupKeep()));
  } catch (error) {
    // 後片付けの失敗でバックアップ取得自体を無効にはしない
    warnings.push(`古いバックアップの整理に失敗しました: ${describeError(error)}`);
  }

  return { status: 'created', backupPath, warnings };
}
