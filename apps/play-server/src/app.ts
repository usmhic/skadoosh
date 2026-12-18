import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { toNodeHandler } from "better-auth/node";
import { createApi, HttpError, LIMITS } from "./api";
import { createAuth } from "./auth";
import { openDatabase } from "./db";
import type { Env } from "./env";
import { HEADERS, loadFiles } from "./static";

function readBody(req: IncomingMessage, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > max) {
        reject(new HttpError(413, "Too big"));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function readJson(
  req: IncomingMessage,
): Promise<Record<string, unknown>> {
  const raw = await readBody(req, LIMITS.BODY_MAX);
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === "object")
      return value as Record<string, unknown>;
  } catch {
    // Falls through to the error below.
  }
  throw new HttpError(400, "Send JSON");
}

/** Builds the server: the games, sign-in under /api/auth, and the leaderboard API. */
export async function createApp(
  env: Env,
  options: { migrationsFolder: string; now?: () => number },
) {
  const { sql, db } = await openDatabase(
    env.databaseUrl,
    options.migrationsFolder,
  );
  const auth = createAuth(env, db, sql);
  const authHandler = toNodeHandler(auth);
  const api = createApi(auth, sql, options.now);
  const files = loadFiles(env.distDir);

  const send = (
    res: ServerResponse,
    status: number,
    body: string | Buffer,
    headers: Record<string, string> = {},
  ) => {
    res.writeHead(status, { ...HEADERS, ...headers });
    res.end(body);
  };
  const json = (res: ServerResponse, status: number, value: unknown) =>
    send(res, status, JSON.stringify(value), {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    const method = req.method ?? "GET";
    try {
      if (path === "/healthz") {
        await sql`select 1`;
        return send(res, 200, "ok\n", { "Content-Type": "text/plain" });
      }
      if (path.startsWith("/api/auth/")) {
        for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
        return await authHandler(req, res);
      }
      if (path.startsWith("/api/")) {
        if (path === "/api/me" && method === "GET")
          return json(res, 200, await api.me(req));
        if (path === "/api/me" && method === "PUT")
          return json(res, 200, await api.updateMe(req, await readJson(req)));
        if (path === "/api/me" && method === "DELETE")
          return json(res, 200, await api.deleteMe(req));
        if (path === "/api/me/claim" && method === "POST")
          return json(res, 200, await api.claim(req, await readJson(req)));
        if (path === "/api/me/progress" && method === "GET")
          return json(res, 200, await api.getProgress(req));
        if (path === "/api/me/progress" && method === "PUT")
          return json(
            res,
            200,
            await api.putProgress(
              req,
              await readBody(req, LIMITS.PROGRESS_MAX),
            ),
          );
        if (path === "/api/runs" && method === "POST")
          return json(res, 201, await api.addRun(req, await readJson(req)));
        if (path === "/api/leaderboard" && method === "GET")
          return json(res, 200, await api.board(url, req));
        if (path === "/api/config" && method === "GET")
          return json(res, 200, {
            providers: [
              ...(env.google ? ["google"] : []),
              ...(env.apple ? ["apple"] : []),
            ],
          });
        throw new HttpError(404, "No such endpoint");
      }

      if (method !== "GET" && method !== "HEAD")
        return send(res, 405, "", { Allow: "GET, HEAD" });
      // The app routes with the URL hash, so any other path gets the page itself.
      const file = files.get(path) ?? files.get("/index.html");
      if (!file)
        return send(res, 404, "Not built yet\n", {
          "Content-Type": "text/plain",
        });
      const zipped =
        file.gzip && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
      send(res, 200, method === "HEAD" ? "" : zipped ? file.gzip! : file.body, {
        "Content-Type": file.type,
        "Cache-Control": file.immutable
          ? "public, max-age=31536000, immutable"
          : "no-cache",
        Vary: "Accept-Encoding",
        ...(zipped ? { "Content-Encoding": "gzip" } : {}),
      });
    } catch (error) {
      if (res.headersSent) return res.end();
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
    sql,
    auth,
    close: () =>
      new Promise<void>((resolve) =>
        server.close(() => {
          void sql.end({ timeout: 2 }).then(() => resolve());
        }),
      ),
  };
}
