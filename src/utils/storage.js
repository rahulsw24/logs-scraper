import { PROJECT_ENV_CONFIG } from '@/config/projects';

// Versioned localStorage keys (dark + sidebarCollapsed match existing keys)
export const STORAGE_KEYS = {
  dark: 'logs-console:dark',
  sidebarCollapsed: 'logs-console:sidebar-collapsed',
  appPrefs: 'logs-console:app-prefs:v1',
  logsPrefs: 'logs-console:logs-prefs:v1',
};

const VALID_PAGES = new Set(['logs', 'explorer', 'tables']);
const VALID_SEVERITIES = new Set([
  'all',
  'error',
  'source_data',
  'updated_data',
  'request_kwargs',
  'request_args',
  'start',
  'metric',
  'info',
]);
const VALID_SORT_ORDERS = new Set(['asc', 'desc']);
const VALID_TIMEZONES = new Set(['UTC', 'IST']);
const RANGE_UNIT_RE = /^[1-9]\d*[mhd]$/;
const DATETIME_LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;
const ECS_GROUP_RE = /^\/ecs\/.+-backend$/i;
const POSITIVE_INT_RE = /^[1-9]\d*$/;

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function safeReadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readStoredBool(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredBool(key, value) {
  try {
    localStorage.setItem(key, String(Boolean(value)));
  } catch {
    // ignore quota / storage access errors
  }
}

export function getValidDefaultProject() {
  const names = Object.keys(PROJECT_ENV_CONFIG);
  if (hasOwn(PROJECT_ENV_CONFIG, 'Vendis')) return 'Vendis';
  return names[0] || '';
}

export function isValidProject(project) {
  return typeof project === 'string' && hasOwn(PROJECT_ENV_CONFIG, project);
}

export function getValidEnvironment(project, candidateEnv) {
  const envMap = PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG[getValidDefaultProject()] || {};
  const available = Object.keys(envMap);
  if (typeof candidateEnv === 'string' && hasOwn(envMap, candidateEnv)) {
    return candidateEnv;
  }
  return available[0] || 'prod';
}

// ---------------------------------------------------------------------
// App-level preferences (last page, last project, per-project env map)
// ---------------------------------------------------------------------

export function loadAppPreferences() {
  const fallbackProject = getValidDefaultProject();
  const stored = safeReadJson(STORAGE_KEYS.appPrefs);

  const page = stored && stored.version === 1 && VALID_PAGES.has(stored.page)
    ? stored.page
    : 'logs';

  const project = stored && stored.version === 1 && isValidProject(stored.project)
    ? stored.project
    : fallbackProject;

  const projectEnvs = {};
  if (stored && stored.version === 1 && isPlainObject(stored.projectEnvs)) {
    Object.keys(PROJECT_ENV_CONFIG).forEach((projName) => {
      if (hasOwn(stored.projectEnvs, projName)) {
        const validEnv = getValidEnvironment(projName, stored.projectEnvs[projName]);
        projectEnvs[projName] = validEnv;
      }
    });
  }

  const environment = getValidEnvironment(project, projectEnvs[project]);
  projectEnvs[project] = environment;

  return { page, project, environment, projectEnvs };
}

export function saveAppPreferences({ page, project, projectEnvs }) {
  const safeProject = isValidProject(project) ? project : getValidDefaultProject();
  const safePage = VALID_PAGES.has(page) ? page : 'logs';
  const cleanEnvs = {};

  if (isPlainObject(projectEnvs)) {
    Object.keys(PROJECT_ENV_CONFIG).forEach((projName) => {
      if (hasOwn(projectEnvs, projName)) {
        cleanEnvs[projName] = getValidEnvironment(projName, projectEnvs[projName]);
      }
    });
  }

  safeWriteJson(STORAGE_KEYS.appPrefs, {
    version: 1,
    page: safePage,
    project: safeProject,
    projectEnvs: cleanEnvs,
  });
}

// ---------------------------------------------------------------------
// Per-project Logs screen preferences
// ---------------------------------------------------------------------

function isValidDatetimeLocal(value) {
  if (typeof value !== 'string' || !DATETIME_LOCAL_RE.test(value)) return false;
  const parsed = new Date(`${value}Z`);
  return !Number.isNaN(parsed.getTime());
}

export function defaultLogsPreferences(availableLogGroups = []) {
  return {
    logGroup: availableLogGroups[0]?.value || 'sync',
    rangeUnit: '12h',
    customStart: '',
    customEnd: '',
    customHoursInput: '2',
    searchTerm: '',
    severityFilter: 'all',
    sortOrder: 'asc',
    timestampTimezone: 'UTC',
  };
}

export function loadLogsPreferences(project, availableLogGroups = []) {
  const defaults = defaultLogsPreferences(availableLogGroups);
  if (!isValidProject(project)) return defaults;

  const envelope = safeReadJson(STORAGE_KEYS.logsPrefs);
  if (!envelope || envelope.version !== 1 || !isPlainObject(envelope.byProject)) {
    return defaults;
  }

  const raw = hasOwn(envelope.byProject, project) ? envelope.byProject[project] : null;
  if (!isPlainObject(raw)) return defaults;

  // Resolve logGroup (keeping custom groups, remapping stale ECS pool groups)
  let logGroup = defaults.logGroup;
  if (typeof raw.logGroup === 'string' && raw.logGroup.trim()) {
    const candidate = raw.logGroup.trim();
    const matchesCurrent = availableLogGroups.some((g) => g.value === candidate);
    if (!matchesCurrent && ECS_GROUP_RE.test(candidate)) {
      const currentEcs = availableLogGroups.find((g) => ECS_GROUP_RE.test(g.value));
      logGroup = currentEcs ? currentEcs.value : defaults.logGroup;
    } else {
      logGroup = candidate;
    }
  }

  const customStart = isValidDatetimeLocal(raw.customStart) ? raw.customStart : '';
  const customEnd = isValidDatetimeLocal(raw.customEnd) ? raw.customEnd : '';
  const hasValidCustomRange =
    Boolean(customStart && customEnd) &&
    new Date(`${customEnd}Z`).getTime() > new Date(`${customStart}Z`).getTime();

  let rangeUnit = defaults.rangeUnit;
  if (raw.rangeUnit === 'custom' && hasValidCustomRange) {
    rangeUnit = 'custom';
  } else if (typeof raw.rangeUnit === 'string' && RANGE_UNIT_RE.test(raw.rangeUnit)) {
    rangeUnit = raw.rangeUnit;
  }

  const customHoursInput =
    typeof raw.customHoursInput === 'string' && POSITIVE_INT_RE.test(raw.customHoursInput)
      ? raw.customHoursInput
      : defaults.customHoursInput;

  const searchTerm = typeof raw.searchTerm === 'string' ? raw.searchTerm : defaults.searchTerm;
  const severityFilter = VALID_SEVERITIES.has(raw.severityFilter)
    ? raw.severityFilter
    : defaults.severityFilter;
  const sortOrder = VALID_SORT_ORDERS.has(raw.sortOrder) ? raw.sortOrder : defaults.sortOrder;
  const timestampTimezone = VALID_TIMEZONES.has(raw.timestampTimezone)
    ? raw.timestampTimezone
    : defaults.timestampTimezone;

  return {
    logGroup,
    rangeUnit,
    customStart: hasValidCustomRange ? customStart : '',
    customEnd: hasValidCustomRange ? customEnd : '',
    customHoursInput,
    searchTerm,
    severityFilter,
    sortOrder,
    timestampTimezone,
  };
}

export function saveLogsPreferences(project, prefs) {
  if (!isValidProject(project) || !isPlainObject(prefs)) return;

  const existing = safeReadJson(STORAGE_KEYS.logsPrefs);
  const byProject =
    existing && existing.version === 1 && isPlainObject(existing.byProject)
      ? { ...existing.byProject }
      : {};

  // Drop entries for projects that no longer exist in config so storage stays tidy
  Object.keys(byProject).forEach((key) => {
    if (!hasOwn(PROJECT_ENV_CONFIG, key)) {
      delete byProject[key];
    }
  });

  byProject[project] = {
    logGroup: typeof prefs.logGroup === 'string' ? prefs.logGroup : '',
    rangeUnit: typeof prefs.rangeUnit === 'string' ? prefs.rangeUnit : '12h',
    customStart: typeof prefs.customStart === 'string' ? prefs.customStart : '',
    customEnd: typeof prefs.customEnd === 'string' ? prefs.customEnd : '',
    customHoursInput: typeof prefs.customHoursInput === 'string' ? prefs.customHoursInput : '2',
    searchTerm: typeof prefs.searchTerm === 'string' ? prefs.searchTerm : '',
    severityFilter: VALID_SEVERITIES.has(prefs.severityFilter) ? prefs.severityFilter : 'all',
    sortOrder: VALID_SORT_ORDERS.has(prefs.sortOrder) ? prefs.sortOrder : 'asc',
    timestampTimezone: VALID_TIMEZONES.has(prefs.timestampTimezone) ? prefs.timestampTimezone : 'UTC',
  };

  safeWriteJson(STORAGE_KEYS.logsPrefs, {
    version: 1,
    byProject,
  });
}
