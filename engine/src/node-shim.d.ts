// Minimal ambient declarations for the Node APIs this package's own files call that
// model/src/node-shim.d.ts does not already declare (model's own imports reuse that file).

declare module "node:child_process" {
  interface ExecFileSyncOptions {
    encoding?: "utf8";
  }
  export function execFileSync(cmd: string, args: readonly string[], options?: ExecFileSyncOptions): string;

  interface Pipe {
    setEncoding(encoding: "utf8"): Pipe;
    on(event: "data", listener: (chunk: string) => void): Pipe;
  }
  interface SpawnOptions {
    stdio: readonly ("ignore" | "pipe" | "inherit" | number)[];
    env?: Record<string, string | undefined>;
  }
  interface ChildProcess {
    readonly stdout: Pipe;
    readonly stderr: Pipe;
    kill(signal?: string): boolean;
    on(event: "close", listener: (status: number | null) => void): void;
  }
  export function spawn(cmd: string, args: readonly string[], options: SpawnOptions): ChildProcess;
  export type { ChildProcess };
  export function spawnSync(cmd: string, args: readonly string[], options: SpawnOptions): { status: number | null };
}

declare module "node:fs" {
  export function writeFileSync(path: string, data: string): void;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function realpathSync(path: string): string;
  export function openSync(path: string, flags: "a"): number;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
}

declare module "node:os" {
  export function tmpdir(): string;
  export function getPriority(): number;
  export function setPriority(priority: number): void;
}

interface ProcessWritable {
  write(chunk: string): boolean;
}

declare function setTimeout(callback: (value: unknown) => void, ms: number): unknown;

declare const process: {
  readonly argv: string[];
  readonly env: Record<string, string | undefined>;
  on(signal: string, listener: () => void): void;
  kill(pid: number, signal: 0): true;
  readonly stdout: ProcessWritable;
  readonly stderr: ProcessWritable;
  exitCode: number | undefined;
  exit(code?: number): never;
  memoryUsage(): { rss: number; heapUsed: number; heapTotal: number; external: number; arrayBuffers: number };
};
