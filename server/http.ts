import type { IncomingMessage, ServerResponse } from "node:http";
import { handleSession, sessionCookies } from "./session.js";
import { Busy } from "./capacity.js";
import { schedule } from "./service.js";
import { type Run } from "./store.js";

export function handler(
  run: Run,
  local = false,
  publish?: (shops: string[]) => Promise<void>,
) {
  return async (
    req: IncomingMessage & { body?: unknown },
    res: ServerResponse,
  ) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (code: number, obj: unknown) => {
      res.statusCode = code;
      res.end(JSON.stringify(obj));
    };
    try {
      const token = req.headers.authorization?.replace(/^Bearer /, "") || "";
      if (
        req.method === "GET" &&
        process.env.CRON_SECRET &&
        token === process.env.CRON_SECRET
      ) {
        return send(200, await schedule(run, publish));
      }
      if (
        req.method !== "POST" ||
        !req.headers["content-type"]?.startsWith("application/json") ||
        req.headers.origin !==
          (local
            ? "http://127.0.0.1:" + process.env.PORT
            : process.env.APP_ORIGIN)
      )
        return send(403, { error: "Access denied" });
      let data = req.body;
      if (!data) {
        let buffer = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          buffer += part;
          if (buffer.length > 3200000)
            return send(413, { error: "Batch too large" });
        }
        data = JSON.parse(buffer);
      }
      const body =
        typeof data === "string"
          ? JSON.parse(data)
          : (data as Record<string, unknown>);
      if (body.action === "config")
        return send(
          200,
          local
            ? { local: true }
            : {
                url: process.env.SUPABASE_URL,

                push: process.env.VAPID_PUBLIC_KEY,
                phone: process.env.SMS_ENABLED === "true",
              },
        );
      const ip = String(
        req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress,
      );
      return send(
        200,
        await handleSession(
          run,
          sessionCookies(req, res, local),
          body,
          token,
          ip,
          local,
        ),
      );
    } catch (error) {
      if (error instanceof Busy) {
        res.setHeader("Retry-After", "1");
        return send(503, {
          busy: true,
          error: "Service busy. Try again shortly.",
        });
      }
      const message = error instanceof Error ? error.message : "";
      const known =
        /^(Choose a different password|Access denied|Verify |Link expired|Invalid credentials|Sign in again|Already reported|Cloud shop differs|Check |Try again|Cannot register|Transaction already|Cloud restored|Add a response|Issue unavailable|Inactive account|Invalid backup|Use a manual)/;
      console.warn(
        "DairyLedger request failed",
        error instanceof Error ? error.name : "request",
      );
      return send(400, {
        error: known.test(message)
          ? message
          : "Could not complete this request. Check the details and retry.",
      });
    }
  };
}
