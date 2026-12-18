// skadoosh play server: serves the built app and a small leaderboard API backed by SQLite.
//
// No settings and no dependencies: it listens on 8080, serves ../dist, and keeps its database
// in /data/skadoosh.db. Mount a volume at /data to keep the leaderboard across restarts; without
// one, the leaderboard lives in memory and starts empty on each start.
//
// Players are guests: the first visit picks a name and a country and gets a random token that
// stays in the browser. There are no accounts and no passwords, so scores are kept honest only
// by simple limits (sizes, rates, and how far a score may jump), not by proof.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const COUNTRIES = new Set(
  JSON.parse(readFileSync(join(here, "countries.json"), "utf8")),
);

export const LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 20,
  SCORE_MAX: 2_000_000,
  LEVEL_MAX: 999,
  POINTS_MAX: 50_000_000,
  /** Rank points can't climb more than this in one run on the board. */
  POINTS_STEP: 25_000,
  /** Seconds between two runs from one guest. */
  RUN_GAP: 2,
  /** New guests per address per hour. */
  GUESTS_PER_HOUR: 30,
  BODY_MAX: 2048,
  BOARD_ROWS: 50,
};

const DAY = 24 * 60 * 60 * 1000;

// ── Database ───────────────────────────────────────────────────────────────

async function openDatabase(dataDir) {
  // Loaded here so the warning about SQLite being new in Node shows once, at start.
  const { DatabaseSync } = await import("node:sqlite");
  let file = ":memory:";
  if (dataDir) {
    try {
      mkdirSync(dataDir, { recursive: true });
      file = join(dataDir, "skadoosh.db");
      const db = new DatabaseSync(file);
      db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 2000;");
      return { db, file };
    } catch (error) {
      console.warn(
        `Can't write to ${dataDir} (${error.code ?? error.message}). ` +
          "The leaderboard will be kept in memory until the server stops. " +
          "Mount a volume at /data to keep it.",
      );
      file = ":memory:";
    }
  }
  return { db: new DatabaseSync(file), file };
}

function migrate(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS guests (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0,
      rank TEXT,
      created_at INTEGER NOT NULL,
      active_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS runs (
      id INTEGER PRIMARY KEY,
      guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
      game TEXT NOT NULL,
      score INTEGER NOT NULL,
      level INTEGER NOT NULL,
      at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS runs_game_score ON runs (game, score DESC);
    CREATE INDEX IF NOT EXISTS runs_guest ON runs (guest_id, game);
    CREATE INDEX IF NOT EXISTS guests_points ON guests (points DESC);
  `);
}

// ── Checks ─────────────────────────────────────────────────────────────────

const hash = (token) => createHash("sha256").update(token).digest("hex");

/** A tidy display name: letters, digits, spaces and a few marks, 2 to 20 long. */
export function cleanName(value) {
  if (typeof value !== "string") return null;
  const name = value
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .'_-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return name.length >= LIMITS.NAME_MIN && name.length <= LIMITS.NAME_MAX
    ? name
    : null;
}

export function cleanCountry(value) {
  return typeof value === "string" && COUNTRIES.has(value.toUpperCase())
    ? value.toUpperCase()
    : null;
}

const GAME_ID = /^[a-z][a-z0-9-]{1,23}$/;
const wholeIn = (value, max) =>
  Number.isInteger(value) && value >= 0 && value <= max;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ── API ────────────────────────────────────────────────────────────────────

function api(db, now = () => Date.now()) {
  const q = {
    insertGuest: db.prepare(
      "INSERT INTO guests (id, token_hash, name, country, created_at, active_at) VALUES (?, ?, ?, ?, ?, ?)",
    ),
    guestByToken: db.prepare("SELECT * FROM guests WHERE token_hash = ?"),
    renameGuest: db.prepare(
      "UPDATE guests SET name = ?, country = ? WHERE id = ?",
    ),
    lastRun: db.prepare("SELECT MAX(at) AS at FROM runs WHERE guest_id = ?"),
    insertRun: db.prepare(
      "INSERT INTO runs (guest_id, game, score, level, at) VALUES (?, ?, ?, ?, ?)",
    ),
    setPoints: db.prepare(
      "UPDATE guests SET points = ?, rank = ?, active_at = ? WHERE id = ?",
    ),
    best: db.prepare(
      "SELECT MAX(score) AS best FROM runs WHERE guest_id = ? AND game = ?",
    ),
    deleteGuest: db.prepare("DELETE FROM guests WHERE id = ?"),
  };
  const created = new Map();

  function guestFrom(req) {
    const token = /^Bearer ([a-f0-9]{64})$/.exec(
      req.headers.authorization ?? "",
    )?.[1];
    const guest = token ? q.guestByToken.get(hash(token)) : undefined;
    if (!guest) throw new HttpError(401, "Unknown guest");
    return guest;
  }

  const view = (g) => ({ id: g.id, name: g.name, country: g.country });

  function newGuest(body, address) {
    const hour = Math.floor(now() / 3_600_000);
    const key = `${address}:${hour}`;
    const count = (created.get(key) ?? 0) + 1;
    if (count > LIMITS.GUESTS_PER_HOUR)
      throw new HttpError(429, "Too many new guests from here, try later");
    if (created.size > 10_000) created.clear();
    created.set(key, count);
    const name = cleanName(body.name);
    const country = cleanCountry(body.country);
    if (!name) throw new HttpError(400, "Names are 2 to 20 letters or digits");
    if (!country) throw new HttpError(400, "Pick a country from the list");
    const id = randomUUID();
    const token = randomBytes(32).toString("hex");
    const at = now();
    q.insertGuest.run(id, hash(token), name, country, at, at);
    return { ...view({ id, name, country }), token };
  }

  function updateGuest(req, body) {
    const guest = guestFrom(req);
    const name = body.name === undefined ? guest.name : cleanName(body.name);
    const country =
      body.country === undefined ? guest.country : cleanCountry(body.country);
    if (!name) throw new HttpError(400, "Names are 2 to 20 letters or digits");
    if (!country) throw new HttpError(400, "Pick a country from the list");
    q.renameGuest.run(name, country, guest.id);
    return view({ ...guest, name, country });
  }

  function forgetGuest(req) {
    const guest = guestFrom(req);
    q.deleteGuest.run(guest.id);
    return { ok: true };
  }

  function addRun(req, body) {
    const guest = guestFrom(req);
    const { game, score, level, points, rank } = body;
    if (typeof game !== "string" || !GAME_ID.test(game))
      throw new HttpError(400, "Unknown game");
    if (!wholeIn(score, LIMITS.SCORE_MAX))
      throw new HttpError(400, "Bad score");
    if (!wholeIn(level, LIMITS.LEVEL_MAX))
      throw new HttpError(400, "Bad level");
    if (!wholeIn(points, LIMITS.POINTS_MAX))
      throw new HttpError(400, "Bad points");
    const at = now();
    const last = q.lastRun.get(guest.id)?.at;
    if (last && at - last < LIMITS.RUN_GAP * 1000)
      throw new HttpError(429, "Slow down a little");
    q.insertRun.run(guest.id, game, score, level, at);
    // Rank points only go up, and only so far per run, however much the browser claims.
    q.setPoints.run(
      Math.max(
        guest.points,
        Math.min(points, guest.points + LIMITS.POINTS_STEP),
      ),
      typeof rank === "string" ? rank.slice(0, 24) : guest.rank,
      at,
      guest.id,
    );
    return { ok: true, best: q.best.get(guest.id, game).best };
  }

  function board(url, req) {
    const game = url.searchParams.get("game") ?? "all";
    const country = url.searchParams.get("country") ?? "all";
    const range = url.searchParams.get("range") ?? "all";
    if (game !== "all" && !GAME_ID.test(game))
      throw new HttpError(400, "Unknown game");
    const where = [];
    const args = [];
    const since =
      range === "day" ? now() - DAY : range === "week" ? now() - 7 * DAY : 0;
    if (country !== "all") {
      const cc = cleanCountry(country);
      if (!cc) throw new HttpError(400, "Unknown country");
      where.push("g.country = ?");
      args.push(cc);
    }
    let me = null;
    try {
      me = guestFrom(req);
    } catch {
      // Anyone can read the board.
    }

    // One row per guest: their best score in the game, or their rank points overall.
    let sql;
    if (game === "all") {
      where.push("g.points > 0", "g.active_at >= ?");
      args.push(since);
      sql = `SELECT g.id, g.name, g.country, g.rank, g.points AS value
             FROM guests g WHERE ${where.join(" AND ")}`;
    } else {
      where.unshift("r.game = ?", "r.at >= ?");
      args.unshift(game, since);
      sql = `SELECT g.id, g.name, g.country, g.rank, MAX(r.score) AS value
             FROM runs r JOIN guests g ON g.id = r.guest_id
             WHERE ${where.join(" AND ")} GROUP BY g.id`;
    }
    const ranked = `SELECT *, RANK() OVER (ORDER BY value DESC) AS place FROM (${sql})`;
    const rows = db
      .prepare(`${ranked} ORDER BY place, name LIMIT ${LIMITS.BOARD_ROWS}`)
      .all(...args);
    const total = db
      .prepare(`SELECT COUNT(*) AS n FROM (${sql})`)
      .get(...args).n;
    const mine = me
      ? db.prepare(`SELECT * FROM (${ranked}) WHERE id = ?`).get(...args, me.id)
      : undefined;
    const shape = (r) => ({
      place: r.place,
      name: r.name,
      country: r.country,
      rank: r.rank,
      value: r.value,
      me: me ? r.id === me.id : false,
    });
    return { rows: rows.map(shape), total, me: mine ? shape(mine) : null };
  }

  return { newGuest, updateGuest, forgetGuest, addRun, board };
}

// ── Static files ───────────────────────────────────────────────────────────

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};
const SQUEEZE = new Set([
  ".html",
  ".js",
  ".css",
  ".json",
  ".webmanifest",
  ".svg",
  ".txt",
]);

const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'",
};

/** Reads every built file into memory once, with a gzipped copy of the text ones. */
function loadFiles(distDir) {
  const files = new Map();
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else {
        const body = readFileSync(path);
        const ext = extname(name);
        files.set("/" + relative(distDir, path).split(sep).join("/"), {
          body,
          gzip: SQUEEZE.has(ext) && body.length > 1024 ? gzipSync(body) : null,
          type: TYPES[ext] ?? "application/octet-stream",
          immutable: path.includes(`${sep}assets${sep}`),
        });
      }
    }
  };
  if (existsSync(distDir)) walk(distDir);
  return files;
}

// ── Server ─────────────────────────────────────────────────────────────────

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > LIMITS.BODY_MAX) {
        reject(new HttpError(413, "Too big"));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks)) : {});
      } catch {
        reject(new HttpError(400, "Send JSON"));
      }
    });
    req.on("error", reject);
  });
}

/** Builds the server. `dataDir` null keeps the database in memory, as the tests do. */
export async function createApp({ distDir, dataDir = null, now } = {}) {
  const { db, file } = await openDatabase(dataDir);
  migrate(db);
  const routes = api(db, now);
  const files = loadFiles(distDir);

  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { ...HEADERS, ...headers });
    res.end(body);
  };
  const json = (res, status, value) =>
    send(res, status, JSON.stringify(value), {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    try {
      if (path === "/healthz")
        return send(res, 200, "ok\n", { "Content-Type": "text/plain" });

      if (path.startsWith("/api/")) {
        const address = req.socket.remoteAddress ?? "?";
        const method = req.method;
        if (path === "/api/guests" && method === "POST")
          return json(res, 201, routes.newGuest(await readBody(req), address));
        if (path === "/api/guests/me" && method === "PUT")
          return json(res, 200, routes.updateGuest(req, await readBody(req)));
        if (path === "/api/guests/me" && method === "DELETE")
          return json(res, 200, routes.forgetGuest(req));
        if (path === "/api/runs" && method === "POST")
          return json(res, 201, routes.addRun(req, await readBody(req)));
        if (path === "/api/leaderboard" && method === "GET")
          return json(res, 200, routes.board(url, req));
        throw new HttpError(404, "No such endpoint");
      }

      if (req.method !== "GET" && req.method !== "HEAD")
        return send(res, 405, "", { Allow: "GET, HEAD" });
      // The app routes with the URL hash, so any other path gets the page itself.
      const file = files.get(path) ?? files.get("/index.html");
      if (!file)
        return send(res, 404, "Not built yet\n", {
          "Content-Type": "text/plain",
        });
      const zipped =
        file.gzip && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
      send(
        res,
        200,
        req.method === "HEAD" ? "" : zipped ? file.gzip : file.body,
        {
          "Content-Type": file.type,
          "Cache-Control": file.immutable
            ? "public, max-age=31536000, immutable"
            : "no-cache",
          Vary: "Accept-Encoding",
          ...(zipped ? { "Content-Encoding": "gzip" } : {}),
        },
      );
    } catch (error) {
      if (error instanceof HttpError)
        json(res, error.status, { error: error.message });
      else {
        console.error(error);
        json(res, 500, { error: "Something went wrong" });
      }
    }
  });

  return {
    server,
    file,
    close: () =>
      new Promise((resolve) =>
        server.close(() => {
          db.close();
          resolve();
        }),
      ),
  };
}

// Run directly: node server/server.mjs  (for a local try: --port 5181 --data ./.data)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (name, fallback) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : fallback;
  };
  const port = Number(arg("port", "8080"));
  const app = await createApp({
    distDir: join(here, "..", "dist"),
    dataDir: arg("data", "/data"),
  });
  app.server.listen(port, () =>
    console.log(
      `skadoosh is on http://localhost:${port} (leaderboard: ${app.file})`,
    ),
  );
  const stop = () => app.close().then(() => process.exit(0));
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
