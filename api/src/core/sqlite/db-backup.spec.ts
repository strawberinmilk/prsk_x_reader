import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { backupDatabaseFile, pruneBackups, resolveBackupKeep, resolveSynchronize } from './db-backup';

describe('resolveSynchronize', () => {
  afterEach(() => {
    delete process.env.DB_SYNCHRONIZE;
  });

  it('環境変数が未設定なら synchronize を無効にする（マイグレーション管理が既定）', () => {
    expect(resolveSynchronize({})).toBe(false);
  });

  it('空文字なら synchronize を無効にする', () => {
    expect(resolveSynchronize({ DB_SYNCHRONIZE: '' })).toBe(false);
    expect(resolveSynchronize({ DB_SYNCHRONIZE: '   ' })).toBe(false);
  });

  it.each(['false', 'FALSE', '0', 'off', 'OFF', 'no'])('"%s" を指定すると synchronize を無効にする', (value) => {
    expect(resolveSynchronize({ DB_SYNCHRONIZE: value })).toBe(false);
  });

  it.each(['true', 'TRUE', '1', 'yes', 'y', 'YES'])('"%s" を明示すると synchronize を有効にする', (value) => {
    expect(resolveSynchronize({ DB_SYNCHRONIZE: value })).toBe(true);
  });

  it.each(['enabled', 'on', 'trueish', 'abc'])('リテラル以外の値 "%s" は synchronize を無効にする', (value) => {
    expect(resolveSynchronize({ DB_SYNCHRONIZE: value })).toBe(false);
  });

  it('環境変数から解決できる', () => {
    process.env.DB_SYNCHRONIZE = 'false';
    expect(resolveSynchronize()).toBe(false);
  });
});

describe('resolveBackupKeep', () => {
  afterEach(() => {
    delete process.env.DB_BACKUP_KEEP;
  });

  it('未設定なら既定値5を残す', () => {
    expect(resolveBackupKeep({})).toBe(5);
  });

  it('正の整数を指定するとその世代数にする', () => {
    expect(resolveBackupKeep({ DB_BACKUP_KEEP: '3' })).toBe(3);
  });

  it.each(['0', '-1', '1.5', 'abc'])('不正な値 "%s" は既定値にフォールバックする', (value) => {
    expect(resolveBackupKeep({ DB_BACKUP_KEEP: value })).toBe(5);
  });
});

describe('backupDatabaseFile', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'sqlite-backup-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
    delete process.env.DB_BACKUP_KEEP;
  });

  it('既存DBファイルがあればタイムスタンプ付きコピーを作成する', () => {
    const dbPath = join(tempDir, 'database.db');
    writeFileSync(dbPath, 'sqlite-data');

    const result = backupDatabaseFile(dbPath, new Date(2024, 0, 2, 3, 4, 5));

    expect(result.status).toBe('created');
    expect(result.backupPath).toBeDefined();
    expect(result.backupPath).toMatch(/backups\/database-\d{8}-\d{6}\.db$/);
    expect(existsSync(result.backupPath as string)).toBe(true);
    expect(readFileSync(result.backupPath as string, 'utf8')).toBe('sqlite-data');
  });

  it('WALファイルがあれば同じ basename でコピーする', () => {
    const dbPath = join(tempDir, 'database.db');
    const walPath = `${dbPath}-wal`;
    writeFileSync(dbPath, 'sqlite-data');
    writeFileSync(walPath, 'wal-data');

    const result = backupDatabaseFile(dbPath);

    expect(result.status).toBe('created');
    expect(existsSync(`${result.backupPath}-wal`)).toBe(true);
    expect(readFileSync(`${result.backupPath}-wal`, 'utf8')).toBe('wal-data');
  });

  it(':memory: はスキップする', () => {
    const result = backupDatabaseFile(':memory:');

    expect(result.status).toBe('skipped');
    expect(result.reason).toContain('インメモリDB');
    expect(result.backupPath).toBeUndefined();
  });

  it('DBファイルがまだ存在しなければスキップする', () => {
    const result = backupDatabaseFile(join(tempDir, 'database.db'));

    expect(result.status).toBe('skipped');
    expect(result.reason).toContain('存在しない');
  });

  it('DB_BACKUP_KEEP の世代数まで古いバックアップを削除する', () => {
    const dbPath = join(tempDir, 'database.db');
    const backupDir = join(tempDir, 'backups');
    mkdirSync(backupDir);
    // 古い世代を3つ事前用意する
    for (const ts of ['20200101-000000', '20200102-000000', '20200103-000000']) {
      writeFileSync(join(backupDir, `database-${ts}.db`), 'old');
      writeFileSync(join(backupDir, `database-${ts}.db-wal`), 'old-wal');
    }
    writeFileSync(dbPath, 'sqlite-data');
    process.env.DB_BACKUP_KEEP = '2';

    const result = backupDatabaseFile(dbPath, new Date(2024, 0, 2, 3, 4, 5));

    expect(result.status).toBe('created');
    const remaining = readdirSync(backupDir).filter((name) => name.startsWith('database-') && !name.endsWith('-wal'));
    // 古い2件（20200101, 20200102）が削除され、20200103 と今回の分が残る
    expect(remaining).toEqual(['database-20200103-000000.db', 'database-20240102-030405.db']);
    // 削除されたバックアップのWALも一緒に消え、残る分（20200103）のWALは残る
    expect(existsSync(join(backupDir, 'database-20200101-000000.db-wal'))).toBe(false);
    expect(existsSync(join(backupDir, 'database-20200103-000000.db-wal'))).toBe(true);
  });
});

describe('pruneBackups', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'sqlite-prune-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('keep を超えないよう古いものから削除する', () => {
    const names = ['database-20200101-000000.db', 'database-20200102-000000.db', 'database-20200103-000000.db'];
    for (const name of names) {
      writeFileSync(join(tempDir, name), 'x');
    }

    const warnings = pruneBackups(tempDir, 2);

    expect(warnings).toEqual([]);
    expect(existsSync(join(tempDir, names[0]))).toBe(false);
    expect(existsSync(join(tempDir, names[1]))).toBe(true);
    expect(existsSync(join(tempDir, names[2]))).toBe(true);
  });

  it('keep がファイル数以上の場合は何も削除しない', () => {
    const name = 'database-20200101-000000.db';
    writeFileSync(join(tempDir, name), 'x');

    const warnings = pruneBackups(tempDir, 5);

    expect(warnings).toEqual([]);
    expect(existsSync(join(tempDir, name))).toBe(true);
  });
});
