// Shared config — literal strings only, no template-built class names, so
// styles resolve without a JIT compiler.

export const PAGE_SIZE = 500;

export const PROJECT_ENV_CONFIG = {
  Vendis: {
    prod: {
      label: "Production",
      domain: "https://shop.vendis.com.au",
      poolId: "gpool812642",
      ascentColor: "#E53999",
      projectPk: 1720,
      token: "",
    },
    uat: {
      label: "UAT",
      domain: "https://uat.vendis.com.au",
      poolId: "gpoole048a3",
      ascentColor: "#FB8C00",
      projectPk: 1720,
      token: "",
    },
    staging: {
      label: "Staging",
      domain: "https://staging.vendis.com.au",
      poolId: "gpoold4a251",
      ascentColor: "#757575",
      projectPk: 1720,
      token: "",
    },
  },

  Ryse: {
    beta: {
      label: "Staging",
      domain: "https://staging.ryse.today",
      poolId: "gpool00b953",
      ascentColor: "#72B77A",
      projectPk: 1868,
      token: "PrRJGrrLC4kCyGaNIQQbAS2DBLaPZk",
    },
    prod: {
      label: "Production",
      domain: "https://ryse.today",
      poolId: "gpool281c99",
      ascentColor: "#E53920",
      projectPk: 1868,
      token: "NJkXpJEvGSJjD5SBzx1lX1Ol9zlmrN",
    },
  },

  "RyZe Fund": {
    beta: {
      label: "Beta",
      domain: "https://ryze.granitestack.io",
      poolId: "gpool900acf",
      ascentColor: "#6B3FEE",
      projectPk: 1885,
      token: "nfLtc8pPO1kcOLaieaJt3gbCkh4P4m",
    },
  },

  Hoozoo: {
    beta: {
      label: "Beta",
      domain: "https://beta.hoozoo.com",
      poolId: "gpool436869",
      ascentColor: "#1976D2",
      projectPk: 1453,
      token: "",
    },
  },

  "Compliance Hero": {
    beta: {
      label: "Beta",
      domain: "https://gpool8811cb.granitestack.io",
      poolId: "gpool8811cb",
      ascentColor: "#00A6B2",
      projectPk: 1487,
      token: "",
    },
  },

  "Worksana (Jobtraks)": {
    prod: {
      label: "Production",
      domain: "https://jobtraks.com",
      poolId: "gpoolc071e7",
      ascentColor: "#09819A",
      projectPk: 1422,
      token: "",
    },
    beta: {
      label: "Beta",
      domain: "https://jobtracks-beta.granitestack.io",
      poolId: "gpoola27509",
      ascentColor: "#09819A",
      projectPk: 1422,
      token: "",
    },
  },
  Rochford: {
    beta: {
      label: "Beta",
      domain: "https://rochford-beta.granitestack.io",
      poolId: "gpoolc352e3",
      ascentColor: "#800080",
      projectPk: 1608,
      token: "",
    },
  },
  "Indigo Hub": {
    beta: {
      label: "Beta",
      domain: "https://hub.indigofinance.com.au",
      poolId: "gpool414599",
      ascentColor: "#320071",
      projectPk: 759,
      token: "",
    },
  },
  PlanAVenture: {
    beta: {
      label: "Beta",
      domain: "https://planaventure-beta.granitestack.io",
      poolId: "gpool427713",
      ascentColor: "#0c79f9",
      projectPk: 1839,
      token: "",
    },
  },
  IKeep: {
    beta: {
      label: "Beta",
      domain: "https://gpool4af1e3.granitestack.io",
      poolId: "gpool4af1e3",
      ascentColor: "#0c79f0",
      projectPk: 1948,
      token: "",
    },
  },
  Experity: {
    beta: {
      label: "Beta",
      domain: "https://gpool9cec50.granitestack.io/",
      poolId: "gpool9cec50",
      ascentColor: "#E59999",
      projectPk: 1952,
      token: "tlSE3drn0mDrPRQP4zDm7IvZhojkFB",
    },
  },
  KhouriCare: {
    staging: {
      label: "Beta",
      domain: "https://gpool4702f4.granitestack.io/",
      poolId: "gpool4702f4",
      ascentColor: "#E63999",
      projectPk: 1911,
      token: "",
    },
  },
};

// Lambda / log-group targets — add a new log group by adding another entry
// here. Everything that renders the picker (grid sizing, buttons, query
// param) reads from this list.
export function getLogGroups(project, environment) {
  const activeEnvConfig =
    PROJECT_ENV_CONFIG[project]?.[environment] ||
    PROJECT_ENV_CONFIG.Vendis.prod;
  const ecsPool = activeEnvConfig?.poolId || "gpool900acf";

  return [
    { value: "sync", label: "sync" },
    { value: "source", label: "source" },
    { value: "webapi_handler", label: "webapi_handler" },
    { value: "konect", label: "konect" },
    { value: `/ecs/${ecsPool}-backend`, label: "ECS" },
  ];
}

export const RANGE_GROUPS = [
  {
    label: "Minutes",
    options: [
      { value: "1m", label: "1m" },
      { value: "2m", label: "2m" },
      { value: "5m", label: "5m" },
      { value: "10m", label: "10m" },
      { value: "15m", label: "15m" },
      { value: "30m", label: "30m" },
    ],
  },
  {
    label: "Hours+",
    options: [
      { value: "1h", label: "1h" },
      { value: "12h", label: "12h" },
      { value: "1d", label: "1d" },
    ],
  },
];

export function getProjectApiBase(project, environment) {
  const selectedProject =
    PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis;
  const envConfig =
    selectedProject[environment] ||
    Object.values(selectedProject)[0] ||
    PROJECT_ENV_CONFIG.Vendis.prod;
  return (envConfig.domain || "https://ryze.granitestack.io").replace(
    /\/$/,
    "",
  );
}
