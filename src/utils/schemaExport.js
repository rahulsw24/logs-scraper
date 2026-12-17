// Builds downloadable schema snapshots (SQL / DBML / JSON / CSV) from the
// content-type metadata loaded on the Tables Info page.

export const EXPORT_FORMATS = [
  { value: 'sql', label: 'SQL (CREATE TABLE)', ext: 'sql', mime: 'application/sql' },
  { value: 'dbml', label: 'DBML (dbdiagram.io)', ext: 'dbml', mime: 'text/plain' },
  { value: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { value: 'csv', label: 'CSV (one row per field)', ext: 'csv', mime: 'text/csv' },
];

// Foreign keys come back from the API in a few shapes — normalise to a label.
export function foreignKeyLabel(fk) {
  if (fk === null || fk === undefined || fk === '' || fk === false) return '';
  if (typeof fk === 'string' || typeof fk === 'number') return String(fk);
  if (typeof fk === 'object') {
    return String(fk.table_name || fk.model || fk.name || fk.entity_name || JSON.stringify(fk));
  }
  return String(fk);
}

// Finds the loaded table a foreign key points at, if any.
export function resolveForeignTable(fk, tables) {
  const label = foreignKeyLabel(fk).trim().toLowerCase();
  if (!label) return null;
  return (
    tables.find((t) =>
      [
        t.table_name,
        t.model,
        t.alias_name,
        t.entity_name,
        t.app_label && t.model ? `${t.app_label}.${t.model}` : null,
        t.app_label && t.model ? `${t.app_label}_${t.model}` : null,
      ]
        .filter(Boolean)
        .some((candidate) => String(candidate).toLowerCase() === label)
    ) || null
  );
}

const SQL_TYPE_MAP = {
  autofield: 'SERIAL',
  bigautofield: 'BIGSERIAL',
  smallautofield: 'SMALLSERIAL',
  charfield: 'VARCHAR(255)',
  slugfield: 'VARCHAR(50)',
  emailfield: 'VARCHAR(254)',
  urlfield: 'VARCHAR(200)',
  textfield: 'TEXT',
  integerfield: 'INTEGER',
  smallintegerfield: 'SMALLINT',
  bigintegerfield: 'BIGINT',
  positiveintegerfield: 'INTEGER',
  positivesmallintegerfield: 'SMALLINT',
  positivebigintegerfield: 'BIGINT',
  floatfield: 'DOUBLE PRECISION',
  decimalfield: 'NUMERIC',
  booleanfield: 'BOOLEAN',
  nullbooleanfield: 'BOOLEAN',
  datefield: 'DATE',
  datetimefield: 'TIMESTAMP',
  timefield: 'TIME',
  durationfield: 'INTERVAL',
  uuidfield: 'UUID',
  jsonfield: 'JSONB',
  binaryfield: 'BYTEA',
  filefield: 'VARCHAR(100)',
  imagefield: 'VARCHAR(100)',
  foreignkey: 'INTEGER',
  onetoonefield: 'INTEGER',
  string: 'VARCHAR(255)',
  str: 'VARCHAR(255)',
  int: 'INTEGER',
  integer: 'INTEGER',
  number: 'NUMERIC',
  float: 'DOUBLE PRECISION',
  bool: 'BOOLEAN',
  boolean: 'BOOLEAN',
  date: 'DATE',
  datetime: 'TIMESTAMP',
  json: 'JSONB',
  dict: 'JSONB',
  list: 'JSONB',
  array: 'JSONB',
  uuid: 'UUID',
};

function rawTypeOf(field) {
  return String(field.actual_type || field.type || '').trim();
}

function sqlTypeFor(field) {
  const raw = rawTypeOf(field);
  const key = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (SQL_TYPE_MAP[key]) return SQL_TYPE_MAP[key];
  const simple = String(field.type || '').toLowerCase().replace(/[^a-z]/g, '');
  if (SQL_TYPE_MAP[simple]) return SQL_TYPE_MAP[simple];
  // Already looks like a SQL type (e.g. "varchar(255)", "timestamp with time zone")
  if (/^[a-z][a-z0-9 _(),]*$/i.test(raw)) return raw.toUpperCase();
  return 'TEXT';
}

const modelPath = (t) => [t.app_label, t.model].filter(Boolean).join('.');
const quoteIdent = (name) => `"${String(name).replace(/"/g, '""')}"`;
const sqlComment = (text) => String(text ?? '').replace(/\r?\n/g, ' ');
const sqlString = (text) => `'${String(text ?? '').replace(/'/g, "''")}'`;

function pkColumnOf(fields) {
  if (!fields) return null;
  if (fields.some((f) => f.name === 'id')) return 'id';
  if (fields.some((f) => f.name === 'pk')) return 'pk';
  return null;
}

function headerLines(meta, commentPrefix) {
  return [
    `${commentPrefix} Schema export — ${meta.project} / ${meta.environment}`,
    `${commentPrefix} Source: ${meta.apiBase}`,
    `${commentPrefix} Generated: ${meta.generatedAt}`,
    `${commentPrefix} Tables: ${meta.tables.length}`,
    ...(meta.failures.length
      ? [`${commentPrefix} WARNING: fields could not be loaded for ${meta.failures.length} table(s): ${meta.failures.map((f) => f.table_name).join(', ')}`]
      : []),
  ];
}

function buildSql(meta) {
  const { tables, fieldsByPk } = meta;
  const out = [...headerLines(meta, '--'), ''];
  const foreignKeys = [];

  tables.forEach((table) => {
    const fields = fieldsByPk[table.pk] || [];
    const pkCol = pkColumnOf(fields);
    out.push(`-- ${sqlComment(table.entity_name || table.table_name)} (content type #${table.pk}${modelPath(table) ? `, ${sqlComment(modelPath(table))}` : ''})`);

    if (fields.length === 0) {
      out.push(`-- (no field metadata available)`);
      out.push(`CREATE TABLE ${quoteIdent(table.table_name)} ();`, '');
      return;
    }

    const columnLines = fields.map((field) => {
      const parts = [`  ${quoteIdent(field.name)}`, sqlTypeFor(field)];
      if (field.name === pkCol) parts.push('PRIMARY KEY');
      const fk = foreignKeyLabel(field.foreign_key);
      if (fk) {
        const target = resolveForeignTable(field.foreign_key, tables);
        const targetPk = target ? pkColumnOf(fieldsByPk[target.pk]) : null;
        if (target && targetPk) {
          foreignKeys.push({ table: table.table_name, column: field.name, target: target.table_name, targetColumn: targetPk });
        }
      }
      return parts.join(' ');
    });

    out.push(`CREATE TABLE ${quoteIdent(table.table_name)} (`);
    columnLines.forEach((line, i) => {
      const field = fields[i];
      const fk = foreignKeyLabel(field.foreign_key);
      const comment = [rawTypeOf(field), fk ? `FK → ${fk}` : ''].filter(Boolean).join(' · ');
      out.push(`${line}${i < columnLines.length - 1 ? ',' : ''}${comment ? ` -- ${sqlComment(comment)}` : ''}`);
    });
    out.push(');');
    if (table.entity_name) {
      out.push(`COMMENT ON TABLE ${quoteIdent(table.table_name)} IS ${sqlString(table.entity_name)};`);
    }
    out.push('');
  });

  if (foreignKeys.length) {
    out.push('-- Foreign keys');
    foreignKeys.forEach((fk) => {
      out.push(
        `ALTER TABLE ${quoteIdent(fk.table)} ADD FOREIGN KEY (${quoteIdent(fk.column)}) REFERENCES ${quoteIdent(fk.target)} (${quoteIdent(fk.targetColumn)});`
      );
    });
    out.push('');
  }

  return out.join('\n');
}

function buildDbml(meta) {
  const { tables, fieldsByPk } = meta;
  const out = [...headerLines(meta, '//'), ''];
  const dbmlString = (s) => `'${String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const typeToken = (field) => {
    const t = sqlTypeFor(field).toLowerCase();
    return /^[a-z_][a-z0-9_]*(\([0-9, ]*\))?$/.test(t) ? t : `"${t}"`;
  };

  tables.forEach((table) => {
    const fields = fieldsByPk[table.pk] || [];
    const pkCol = pkColumnOf(fields);
    out.push(`Table ${quoteIdent(table.table_name)} {`);
    fields.forEach((field) => {
      const settings = [];
      if (field.name === pkCol) settings.push('pk');
      const fk = foreignKeyLabel(field.foreign_key);
      if (fk) {
        const target = resolveForeignTable(field.foreign_key, tables);
        const targetPk = target ? pkColumnOf(fieldsByPk[target.pk]) : null;
        if (target && targetPk) settings.push(`ref: > ${quoteIdent(target.table_name)}.${quoteIdent(targetPk)}`);
      }
      const note = [rawTypeOf(field), fk ? `FK → ${fk}` : ''].filter(Boolean).join(' · ');
      if (note) settings.push(`note: ${dbmlString(note)}`);
      out.push(`  ${quoteIdent(field.name)} ${typeToken(field)}${settings.length ? ` [${settings.join(', ')}]` : ''}`);
    });
    const tableNote = [table.entity_name, `content type #${table.pk}`, modelPath(table)]
      .filter(Boolean)
      .join(' · ');
    out.push(`  Note: ${dbmlString(tableNote)}`);
    out.push('}', '');
  });

  return out.join('\n');
}

function buildJson(meta) {
  const { tables, fieldsByPk } = meta;
  return JSON.stringify(
    {
      project: meta.project,
      environment: meta.environment,
      source: meta.apiBase,
      generated_at: meta.generatedAt,
      table_count: tables.length,
      failed_tables: meta.failures.map((f) => ({ pk: f.pk, table_name: f.table_name, error: f.error })),
      tables: tables.map((table) => ({
        ...table,
        fields: (fieldsByPk[table.pk] || []).map((field) => ({
          ...field,
          foreign_key_target: resolveForeignTable(field.foreign_key, tables)?.table_name || null,
        })),
      })),
    },
    null,
    2
  );
}

function buildCsv(meta) {
  const { tables, fieldsByPk } = meta;
  const cell = (value) => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = [[
    'table_pk', 'table_name', 'entity_name', 'alias_name', 'app_label', 'model',
    'field_name', 'type', 'actual_type', 'foreign_key',
  ]];
  tables.forEach((table) => {
    const base = [table.pk, table.table_name, table.entity_name, table.alias_name, table.app_label, table.model];
    const fields = fieldsByPk[table.pk] || [];
    if (fields.length === 0) {
      rows.push([...base, '', '', '', '']);
      return;
    }
    fields.forEach((field) => {
      rows.push([...base, field.name, field.type, field.actual_type, foreignKeyLabel(field.foreign_key)]);
    });
  });
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

const BUILDERS = { sql: buildSql, dbml: buildDbml, json: buildJson, csv: buildCsv };

export function buildSchemaExport(format, meta) {
  const builder = BUILDERS[format] || buildSql;
  const fmt = EXPORT_FORMATS.find((f) => f.value === format) || EXPORT_FORMATS[0];
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    content: builder(meta),
    mime: fmt.mime,
    filename: `${slug(meta.project)}-${slug(meta.environment)}-schema.${fmt.ext}`,
  };
}

export function downloadTextFile(filename, content, mime) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
