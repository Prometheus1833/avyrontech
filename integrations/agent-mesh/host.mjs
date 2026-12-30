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
// Windows reports the serial on the composite parent, not the WinUSB child.
// Only local operator bindings select roles. Transport IDs expire on reconnect.
const roles = new Map([
  ['AVY-LENOVO-CONTROL', { vid: '17EF', model: 'TB373FU', brand: /^lenovo$/i }],
  ['AVY-REDMI-CONTROL', { vid: '2717', model: '22011119UY', brand: /^(xiaomi|redmi)$/i }],
]);

function physicalUsb() {
  return JSON.parse(powershell(String.raw`
$ErrorActionPreference='Stop'
$devices=@(Get-CimInstance Win32_PnPEntity -Filter "PNPDeviceID LIKE 'USB%'" | Where-Object { $_.Status -eq 'OK' -and $_.ConfigManagerErrorCode -eq 0 })
$matchesUsb=@(foreach($child in $devices){
 if($child.Service -ne 'WinUSB' -or $child.PNPDeviceID -notmatch '^USB\\VID_([0-9A-F]{4})&PID_[0-9A-F]{4}&MI_[0-9A-F]{2}\\'){continue}
 $vid=$Matches[1]
 $parent=(Get-PnpDeviceProperty -InstanceId $child.PNPDeviceID -KeyName 'DEVPKEY_Device_Parent').Data
 $physical=@($devices | Where-Object {$_.PNPDeviceID -eq $parent -and $_.Service -eq 'usbccgp'})
 if($physical.Count -ne 1 -or $parent -notmatch '^USB\\VID_([0-9A-F]{4})&PID_[0-9A-F]{4}\\([A-Za-z0-9_-]+)$' -or $Matches[1] -ne $vid){continue}
 [pscustomobject]@{vid=$vid;serial=$Matches[2]}
})
ConvertTo-Json -InputObject $matchesUsb -Compress
`));
}

export function checkAndroid({ adb, serials, bindings }, call = execFileSync, inventory = physicalUsb) {
  if (
    typeof adb !== 'string' || !isAbsolute(adb) || !['adb', 'adb.exe'].includes(basename(adb)) ||
    !Array.isArray(serials) || serials.length < 1 || serials.length > 12 ||
    !serials.every(s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s)) ||
    new Set(serials.map(s => s.toUpperCase())).size !== serials.length ||
    (bindings !== undefined && (!Array.isArray(bindings) || bindings.length !== serials.length ||
      !bindings.every(b => b && roles.has(b.device) && b.model === roles.get(b.device).model && serials.includes(b.serial)) ||
      new Set(bindings.map(b => b.device)).size !== bindings.length ||
      new Set(bindings.map(b => b.serial)).size !== bindings.length))
  ) throw Error('invalid_usb_policy');
  function run(args) {
    return call(adb, ['-H', '127.0.0.1', '-P', '5037', ...args], limits).trim();
  }
  function list() {
    const lines = run(['devices','-l']).split(/\r?\n/);
    if (lines.shift().trim() !== 'List of devices attached') throw Error();
    return lines.filter(s => s.trim()).map(s => s.trim().split(/\s+/));
  }
  function resolve(rows, serial) {
    const matches = rows.filter(r => r[0] === serial);
    if (matches.length !== 1 || matches[0][1] !== 'device') throw Error();
    const fields = matches[0].slice(2);
    const ids = fields.filter(f => f.startsWith('transport_id:'));
    if (ids.length !== 1 || !/^transport_id:[1-9]\d*$/.test(ids[0]) ||
        rows.filter(r => r.includes(ids[0])).length !== 1) throw Error();
    return { id: ids[0].slice(13), fields };
  }
  try {
    const rows = list();
    const windows = process.platform === 'win32' || inventory !== physicalUsb;
    const parents = windows ? inventory() : [];
    const selected = serials.map(serial => {
      const {id,fields} = resolve(rows, serial);
      const binding = bindings?.find(b => b.serial === serial);
      let role = binding && roles.get(binding.device);
      if (windows) {
        const usb = parents.filter(p => p.serial.toUpperCase() === serial.toUpperCase());
        if (usb.length !== 1) throw Error();
        role ??= [...roles.values()].find(r => r.vid === usb[0].vid);
        if (!role || role.vid !== usb[0].vid) throw Error();
      } else if (!fields.some(f => /^usb:.+/.test(f))) throw Error();
      if (role && (fields.filter(f => f.startsWith('model:')).length !== 1 ||
          !fields.includes('model:' + role.model))) throw Error();
      return {id,serial,role};
    });
    for (const {id,serial,role} of selected) {
      const query = (...args) => run(['-t', id, ...args]);
      if (query('get-serialno') !== serial || query('get-state') !== 'device') throw Error();
      if (role && (query('shell','getprop','ro.product.model') !== role.model ||
          !role.brand.test(query('shell','getprop','ro.product.manufacturer')) ||
          !query('shell','getprop','sys.usb.state').split(',').includes('adb'))) throw Error();
      if (query('get-serialno') !== serial) throw Error();
    }
    const after = list();
    if (selected.some(d => resolve(after,d.serial).id !== d.id)) throw Error();
    return { ready: selected.length };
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
