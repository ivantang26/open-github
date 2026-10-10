import { spawn } from 'node:child_process';
export async function runNode(script: string, args: string[] = [], options: { env?: NodeJS.ProcessEnv; output?: (chunk: string) => void } = {}) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { env: options.env || process.env, stdio: options.output ? ['ignore', 'pipe', 'pipe'] : 'inherit', windowsHide: true });
    child.stdout?.on('data', bytes => options.output?.(String(bytes))); child.stderr?.on('data', bytes => options.output?.(String(bytes)));
    child.on('error', reject); child.on('exit', (code, signal) => code === 0 ? resolve() : reject(new Error(`${script} failed (${code ?? signal}).`)));
  });
}
export async function runNpm(args: string[], output?: (chunk: string) => void) {
  if (!process.env.npm_execpath) throw new Error('Run this tool through its documented npm script.');
  return runNode(process.env.npm_execpath, args, { output });
}
