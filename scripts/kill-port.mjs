import { execSync } from "node:child_process";

const portArg = process.argv[2];
const port = Number(portArg);

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  process.exit(0);
}

function tryExec(command) {
  try {
    return execSync(command, { stdio: ["ignore", "pipe", "pipe"] }).toString("utf8");
  } catch {
    return "";
  }
}

function unique(numbers) {
  return [...new Set(numbers)];
}

function killPid(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (pid === process.pid) return;

  if (process.platform === "win32") {
    tryExec(`taskkill /PID ${pid} /F`);
  } else {
    tryExec(`kill -9 ${pid}`);
  }
}

function pidsOnPortWindows(p) {
  const out = tryExec("netstat -ano -p tcp");
  if (!out) return [];

  const pids = [];
  const lines = out.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (!/^TCP\s+/i.test(trimmed)) continue;

    // Example:
    // TCP    0.0.0.0:3000     0.0.0.0:0      LISTENING       1234
    const parts = trimmed.split(/\s+/);
    if (parts.length < 5) continue;
    const localAddress = parts[1] ?? "";
    const state = parts[3] ?? "";
    const pidStr = parts[4] ?? "";

    if (!/LISTENING/i.test(state)) continue;
    if (!localAddress.endsWith(`:${p}`)) continue;

    const pid = Number(pidStr);
    if (Number.isInteger(pid)) pids.push(pid);
  }

  return unique(pids);
}

function pidsOnPortUnix(p) {
  const out = tryExec(`lsof -ti tcp:${p}`);
  if (!out) return [];

  const pids = out
    .split(/\r?\n/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

  return unique(pids);
}

const pids = process.platform === "win32" ? pidsOnPortWindows(port) : pidsOnPortUnix(port);
for (const pid of pids) killPid(pid);

