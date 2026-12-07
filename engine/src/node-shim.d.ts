// Minimal ambient declarations for the Node APIs this package's own files call that
// model/src/node-shim.d.ts does not already declare (model's own imports reuse that file).

declare module "node:child_process" {
  interface ExecFileSyncOptions {
    encoding?: "utf8";
  }
  export function execFileSync(cmd: string, args: readonly string[], options?: ExecFileSyncOptions): string;
}

declare module "node:fs" {
  export function writeFileSync(path: string, data: string): void;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
}

declare module "node:os" {
  export function tmpdir(): string;
}
