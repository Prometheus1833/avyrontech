import { execFileSync } from 'node:child_process';
import { statfsSync } from 'node:fs';
import { freemem } from 'node:os';
import { isAbsolute, basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

const limits = {
  encoding: 'utf8',
  timeout: 15000,
  maxBuffer: 256 * 1024,
  windowsHide: true,
  stdio: ['pipe', 'pipe', 'pipe'],
};

// Local operator policy only. Never accept device names, program paths or commands from a task.
export function checkAndroid({ adb, serials }, call = execFileSync) {
  if (
    typeof adb !== 'string' ||
    !isAbsolute(adb) ||
    !['adb', 'adb.exe'].includes(basename(adb)) ||
    !Array.isArray(serials) ||
    serials.length < 1 ||
    serials.length > 12 ||
    new Set(serials).size !== serials.length ||
    !serials.every((s) => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s))
  )
    throw Error('invalid_usb_policy');
  function run(args) {
    return call(adb, ['-H', '127.0.0.1', '-P', '5037', ...args], limits).trim();
  }
  try {
    const devices = run(['devices', '-l'])
      .split(/\r?\n/)
      .slice(1)
      .map((s) => s.trim().split(/\s+/));
    const used = new Set();
    for (const serial of serials) {
      const match = devices.filter((row) => row[0] === serial);
      if (match.length !== 1 || match[0][1] !== 'device') throw Error();
      const fields = match[0].slice(2);
      const id = fields.find((field) => /^transport_id:[1-9]\d*$/.test(field));
      if (!id || used.has(id)) throw Error();
      used.add(id);
      // Some Windows drivers omit usb: from the long listing. -d selects a single USB transport.
      const selector = fields.some((field) => /^usb:.+/.test(field)) ? ['-t', id.slice(13)] : ['-d'];
      if (run([...selector, 'get-serialno']) !== serial || run([...selector, 'get-state']) !== 'device')
        throw Error();
    }
    return { ready: serials.length };
  } catch {
    throw Error('usb_unavailable');
  }
}

function powershell(command, input = '') {
  const program = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return execFileSync(program, ['-NoProfile', '-NonInteractive', '-Command', command], {
    ...limits,
    input,
    timeout: 45000,
  }).trim();
}

function windowsVolume({ driveLetter, expectedDiskId, clients, projects }) {
  if (!/^[D-Z]$/.test(driveLetter) || !expectedDiskId || !Array.isArray(clients) || !Array.isArray(projects))
    throw Error('invalid_volume_policy');
  const script = fileURLToPath(new URL('./windows/OperationsNode.ps1', import.meta.url));
  const command = `
    $ErrorActionPreference='Stop'
    $p=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::ReadLine())) | ConvertFrom-Json
    $v=& $p.script -Mode VerifyWorkspace -DriveLetter $p.driveLetter -ExpectedDiskId $p.expectedDiskId -Clients $p.clients -Projects $p.projects
    if ($v.Verified -ne $true) { throw 'unavailable' }
    (Get-Volume -DriveLetter $p.driveLetter).SizeRemaining
  `;
  const input =
    Buffer.from(JSON.stringify({ script, driveLetter, expectedDiskId, clients, projects })).toString(
      'base64',
    ) + '\n';
  const output = powershell(command, input);
  if (!/^\d+$/.test(output.trim())) throw Error('unverified_volume');
  return Number(output.trim());
}

export function inspectHost({ android, windows, workspace } = {}) {
  try {
    let freeBytes;
    if (process.platform === 'win32') freeBytes = windowsVolume(windows);
    else if (process.platform === 'darwin' && isAbsolute(workspace)) {
      const fs = statfsSync(workspace);
      freeBytes = fs.bavail * fs.bsize;
    } else throw Error();
    if (!Number.isSafeInteger(freeBytes) || freeBytes < 0) throw Error();
    return { freeBytes, ramFree: freemem(), androidReady: android ? checkAndroid(android).ready : null };
  } catch {
    throw Error('host_unavailable');
  }
}

// A missing dependency fences pending work locally even if the coordinator is unreachable.
export function guardedExecutor(executor, inspect) {
  async function ready(token) {
    let status;
    try {
      status = await inspect();
    } catch {
      await executor.unavailable(token);
      throw Error('host_unavailable');
    }
    const result = await executor.heartbeat(token, status.freeBytes, { ramFree: status.ramFree });
    if (result?.available !== true) throw Error('host_unavailable');
    return status;
  }
  const guarded = { ready };
  for (const name of ['claim', 'progress', 'complete', 'reportError', 'requestApproval']) {
    guarded[name] = async (token, ...args) => {
      await ready(token);
      return executor[name](token, ...args);
    };
  }
  return guarded;
}

// A finite foreground session. Run one task at a time. Stop on errors or lost authorization.
export async function runHost({ executor, token, policy, cycles = 1, signal, preview }) {
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > 480) throw Error('invalid_duration');
  const guarded = guardedExecutor(executor, () => inspectHost(policy));
  for (let i = 0; i < cycles; i++) {
    if (i) await wait(60000, undefined, { signal });
    signal?.throwIfAborted();
    if (preview) {
      const { reviewPreview } = await import('./playwright-review.mjs');
      await reviewPreview({
        executor: guarded,
        token,
        project: preview.project,
        html: preview.html,
        css: preview.css,
      });
    } else await guarded.ready(token);
  }
}

function inventory() {
  if (process.platform === 'win32') {
    const data = powershell(`
      $ErrorActionPreference='Stop'
      $usb=@(Get-Disk | Where-Object { $_.BusType -eq 'USB' -and !$_.IsSystem -and !$_.IsBoot -and !$_.IsOffline })
      $possible=@($usb | Where-Object { $_.Size -ge 950000000000 -and $_.Size -le 1050000000000 })
      [pscustomobject]@{externalUsbDisks=$usb.Count;approxOneTB=$possible.Count} | ConvertTo-Json -Compress
    `);
    const { externalUsbDisks, approxOneTB } = JSON.parse(data);
    if (![externalUsbDisks, approxOneTB].every(Number.isSafeInteger)) throw Error();
    return { host: 'Windows', externalUsbDisks, approxOneTB, verified: false };
  }
  if (process.platform !== 'darwin') throw Error();
  const status = inspectHost({ workspace: process.cwd() });
  const disks = execFileSync('/usr/sbin/diskutil', ['list', '-plist', 'external', 'physical'], limits);
  const info = JSON.parse(
    execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '-'], { ...limits, input: disks }),
  );
  return {
    host: 'macOS',
    workspaceAboveFloor: status.freeBytes >= 512 * 1024 * 1024,
    externalPhysicalDisks: info.WholeDisks.length,
  };
}

if (import.meta.main) {
  try {
    const mode = process.argv[2];
    let report;
    if (mode === 'inspect') report = { ...inventory(), android: 'not_tested', remote: 'not_tested' };
    else if (mode === 'verify' && !process.stdin.isTTY) {
      const chunks = [];
      let size = 0;
      for await (const chunk of process.stdin) {
        size += chunk.length;
        if (size > 65536) throw Error();
        chunks.push(chunk);
      }
      const policy = JSON.parse(
        Buffer.concat(chunks)
          .toString('utf8')
          .replace(/^\uFEFF/, ''),
      );
      const { freeBytes, androidReady } = inspectHost(policy);
      report = { workspaceAboveFloor: freeBytes >= 512 * 1024 * 1024, androidReady, remote: 'not_tested' };
    } else throw Error();
    console.log(JSON.stringify(report));
  } catch {
    console.error('inspection_unavailable');
    process.exitCode = 1;
  }
}
