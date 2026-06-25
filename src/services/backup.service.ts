const BACKUP_VERSION = 1;

const TABLE_ORDER = [
  "settings",
  "users",
  "themes",
  "categories",
  "tags",
  "keywords",
  "posts",
  "post_tags",
  "post_keywords",
  "post_categories",
  "content_fields",
  "comments",
  "media",
  "navigations",
  "redirects",
] as const;

type TableName = (typeof TABLE_ORDER)[number];

export type BackupPayload = {
  version: number;
  exported_at: string;
  tables: Record<TableName, Record<string, unknown>[]>;
};

async function fetchAll(db: D1Database, table: string): Promise<Record<string, unknown>[]> {
  const { results } = await db.prepare(`SELECT * FROM ${table}`).all<Record<string, unknown>>();
  return results ?? [];
}

export async function exportBackup(db: D1Database): Promise<BackupPayload> {
  const tables = {} as BackupPayload["tables"];
  for (const table of TABLE_ORDER) {
    tables[table] = await fetchAll(db, table);
  }
  return {
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    tables,
  };
}

function validateBackup(data: unknown): BackupPayload {
  if (!data || typeof data !== "object") throw new Error("Invalid backup file");
  const payload = data as BackupPayload;
  if (!payload.tables || typeof payload.tables !== "object") {
    throw new Error("Invalid backup format");
  }
  return payload;
}

export async function importBackup(db: D1Database, data: unknown): Promise<{ counts: Record<string, number> }> {
  const payload = validateBackup(data);
  const counts: Record<string, number> = {};

  const deleteOrder: TableName[] = [
    "comments",
    "post_tags",
    "post_keywords",
    "post_categories",
    "content_fields",
    "media",
    "posts",
    "navigations",
    "redirects",
    "categories",
    "tags",
    "keywords",
    "themes",
    "settings",
    "users",
  ];

  const stmts = deleteOrder.map((t) => db.prepare(`DELETE FROM ${t}`));
  await db.batch(stmts);

  for (const table of TABLE_ORDER) {
    const rows = payload.tables[table] ?? [];
    if (rows.length === 0) {
      counts[table] = 0;
      continue;
    }
    const columns = Object.keys(rows[0]);
    const placeholders = columns.map(() => "?").join(", ");
    const insert = db.prepare(
      `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`
    );
    await db.batch(rows.map((row) => insert.bind(...columns.map((c) => row[c] ?? null))));
    counts[table] = rows.length;
  }

  return { counts };
}
