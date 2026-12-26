/**
 * Menyalakan LaundryKu di Windows tanpa Docker dan tanpa pnpm: database, Redis, web, dan worker.
 * Memakai program PostgreSQL dan Redis (Laragon) yang sudah terpasang, tetapi datanya terpisah di
 * folder .local/, jadi database lain di laptop ini tidak tersentuh. Pakai: klik dua kali mulai.cmd.
 */
import { spawn, spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const data = path.join(root, ".local");
const PG_HOME = "C:\\Program Files\\PostgreSQL";
const REDIS_HOME = "C:\\laragon\\bin\\redis";
const WEB = "http://localhost:3000";

let stopDatabase = () => {};
let stopRedis = () => {};

function fail(message) {
  console.error(`\n[GAGAL] ${message}\n`);
  stopRedis();
  stopDatabase();
  process.exit(1);
}
const say = (message) => console.log(`[LaundryKu] ${message}`);

function isOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => resolve(socket.destroy() && true));
    socket.once("error", () => resolve(false));
  });
}
async function waitFor(port, name) {
  for (let i = 0; i < 60; i++) {
    if (await isOpen(port)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  fail(`${name} tidak menyala. Lihat catatan di folder .local/`);
}

/** Folder versi terbaru di dalam `parent` yang berisi `file`. */
function findTool(parent, file, name) {
  const dirs = existsSync(parent)
    ? readdirSync(parent).sort((a, b) =>
        b.localeCompare(a, undefined, { numeric: true }),
      )
    : [];
  const dir = dirs.find((d) => existsSync(path.join(parent, d, file)));
  if (!dir) fail(`${name} tidak ditemukan di ${parent}`);
  return path.join(parent, dir, path.dirname(file));
}

function run(file, args, options = {}) {
  const result = spawnSync(file, args, { stdio: "inherit", ...options });
  if (result.status !== 0) {
    fail(`Perintah gagal: ${path.basename(file)} ${args[0]}`);
  }
}
const node = (...args) => run(process.execPath, args);

if (!process.env.DATABASE_URL || !process.env.REDIS_URL) {
  fail("File .env belum ada atau belum lengkap. Salin dari .env.example.");
}
if (!existsSync("node_modules")) fail("Jalankan dulu: corepack pnpm install");
if (await isOpen(3000)) {
  fail(`Port 3000 sudah dipakai. Mungkin LaundryKu sudah menyala: ${WEB}`);
}
const db = new URL(process.env.DATABASE_URL);
const redisPort = Number(new URL(process.env.REDIS_URL).port || 6379);
const dbPort = Number(db.port || 5432);
mkdirSync(data, { recursive: true });

// Hanya mematikan database milik folder .local/, juga yang tertinggal dari pemakaian sebelumnya.
const pg = path.join(data, "postgres");
function stopOwnDatabase() {
  if (!existsSync(path.join(pg, "postmaster.pid"))) return;
  const bin = findTool(PG_HOME, "bin\\pg_ctl.exe", "PostgreSQL");
  spawnSync(
    path.join(bin, "pg_ctl.exe"),
    ["-D", pg, "-m", "fast", "-w", "stop"],
    { stdio: "ignore" },
  );
}
stopDatabase = stopOwnDatabase;
if (await isOpen(dbPort)) {
  say(`Database sudah menyala di port ${dbPort}`);
} else {
  const bin = findTool(PG_HOME, "bin\\pg_ctl.exe", "PostgreSQL");
  const env = {
    ...process.env,
    PGPASSWORD: decodeURIComponent(db.password),
  };
  if (!existsSync(path.join(pg, "PG_VERSION"))) {
    say("Menyiapkan database untuk pertama kali...");
    const passwordFile = path.join(data, "pw.tmp");
    writeFileSync(passwordFile, env.PGPASSWORD);
    try {
      run(
        path.join(bin, "initdb.exe"),
        [
          ...["-D", pg, "-U", db.username, "-E", "UTF8", "--locale=C"],
          ...["-A", "scram-sha-256", `--pwfile=${passwordFile}`],
        ],
        { stdio: ["ignore", "ignore", "inherit"] },
      );
    } finally {
      rmSync(passwordFile, { force: true });
    }
  }
  // Keluaran diabaikan: server mewarisi pipa, sehingga pg_ctl tidak pernah selesai.
  run(
    path.join(bin, "pg_ctl.exe"),
    [
      ...["-D", pg, "-l", path.join(data, "postgres.log"), "-w"],
      ...["-o", `-p ${dbPort} -h localhost`, "start"],
    ],
    { stdio: "ignore" },
  );
  await waitFor(dbPort, "Database");
  const connection = ["-h", "localhost", "-p", `${dbPort}`, "-U", db.username];
  for (const name of [db.pathname.slice(1), "laundryku_test"]) {
    // Gagal berarti sudah ada; kalau sebab lain, migrasi di bawah yang akan melapor.
    spawnSync(path.join(bin, "createdb.exe"), [...connection, name], {
      stdio: "ignore",
      env,
    });
  }
  say(`Database menyala di port ${dbPort}`);
}

const redisDir = path.join(data, "redis");
function stopOwnRedis() {
  const bin = findTool(REDIS_HOME, "redis-cli.exe", "Redis (Laragon)");
  spawnSync(
    path.join(bin, "redis-cli.exe"),
    ["-p", `${redisPort}`, "shutdown"],
    { stdio: "ignore" },
  );
}
if (existsSync(redisDir)) stopRedis = stopOwnRedis;
if (await isOpen(redisPort)) {
  say(`Redis sudah menyala di port ${redisPort}`);
} else {
  const bin = findTool(REDIS_HOME, "redis-server.exe", "Redis (Laragon)");
  mkdirSync(redisDir, { recursive: true });
  const log = openSync(path.join(data, "redis.log"), "a");
  spawn(
    path.join(bin, "redis-server.exe"),
    [
      ...["--port", `${redisPort}`, "--bind", "127.0.0.1"],
      ...["--appendonly", "yes", "--maxmemory-policy", "noeviction"],
    ],
    {
      cwd: redisDir,
      stdio: ["ignore", log, log],
      detached: true,
      windowsHide: true,
    },
  ).unref();
  closeSync(log);
  await waitFor(redisPort, "Redis");
  stopRedis = stopOwnRedis;
  say(`Redis menyala di port ${redisPort}`);
}

let children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  say("Mematikan...");
  for (const child of children) child.kill();
  stopRedis();
  stopDatabase();
  process.exit(code);
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
  process.on(signal, () => stop());
}

const prisma = "node_modules/prisma/build/index.js";
const tsx = "node_modules/tsx/dist/cli.mjs";
process.env.PRISMA_HIDE_UPDATE_MESSAGE = "1"; // sengaja ditahan di v7, lihat CLAUDE.md
say("Memperbarui tabel...");
node(prisma, "migrate", "deploy");
node(tsx, "prisma/seed.ts");
node(tsx, "prisma/demo.ts");

children = [
  ["node_modules/next/dist/bin/next", "dev", "-p", "3000"],
  [tsx, "src/worker/index.ts"],
].map((args) => {
  const child = spawn(process.execPath, args, { stdio: "inherit" });
  child.on("exit", (code) => {
    // Ditunda: Ctrl+C diterima semua proses sekaligus, dan itu bukan kegagalan.
    setTimeout(() => {
      if (stopping) return;
      console.error(`[GAGAL] ${args[0]} berhenti (${code})`);
      stop(1);
    }, 500);
  });
  return child;
});

for (let i = 0; i < 120 && !stopping; i++) {
  const ok = await fetch(`${WEB}/masuk`).then(
    (r) => r.ok,
    () => false,
  );
  if (ok) {
    say(`Siap dibuka: ${WEB}/masuk`);
    say("Pilih akun demo di halaman masuk. Tekan Ctrl+C untuk mematikan.");
    if (process.argv.includes("--buka")) {
      spawn("cmd", ["/c", "start", "", `${WEB}/masuk`], { stdio: "ignore" });
    }
    break;
  }
  await new Promise((r) => setTimeout(r, 500));
}
