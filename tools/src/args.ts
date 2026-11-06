/** Minimal `--name value` argument parser for the tools. */
export function intArg(argv: readonly string[], name: string, fallback: number): number {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return fallback;
  const v = Number(argv[i + 1]);
  if (!Number.isInteger(v)) throw new Error(`--${name} expects an integer`);
  return v;
}
