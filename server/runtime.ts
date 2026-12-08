export interface RuntimeConfig {
  port: number;
}

export function loadRuntimeConfig(
  env: NodeJS.ProcessEnv,
  nodeVersion: string,
): RuntimeConfig {
  const nodeMajor = Number(nodeVersion.split('.')[0]);
  if (!Number.isInteger(nodeMajor) || nodeMajor < 22 || nodeMajor >= 23) {
    throw new Error(
      `Unsupported Node.js runtime ${nodeVersion}; this release supports Node.js 22.x only.`,
    );
  }

  const nodeEnv = env.NODE_ENV?.trim();
  if (nodeEnv !== undefined && !['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production when set.');
  }

  const rawPort = env.PORT?.trim();
  const port = rawPort ? Number(rawPort) : 3000;
  if (
    (rawPort !== undefined && !/^\d+$/.test(rawPort))
    || !Number.isSafeInteger(port)
    || port < 1
    || port > 65535
  ) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  for (const key of ['DB_PATH', 'EXPORT_STORAGE_DIR'] as const) {
    const value = env[key];
    if (value !== undefined && value.trim().length === 0) {
      throw new Error(`${key} must not be empty when set.`);
    }
  }

  return { port };
}

// Optional settings and defaults:
// PORT=3000; DB_PATH defaults to data/warehouse.sqlite;
// EXPORT_STORAGE_DIR defaults to a private directory under the user's home.
// NODE_ENV selects development middleware or production dist serving.
// OPTICSTOCK_API_ONLY and OPTICSTOCK_SKIP_INITIAL_FX_SYNC are test-harness switches.
export const runtimeConfig = loadRuntimeConfig(process.env, process.versions.node);
