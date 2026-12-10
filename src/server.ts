import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { createAuth } from "./lib/auth";
import { getCfEnv } from "./lib/db/cf-env";
import {
  handleBookingMediaRequest,
  handlePublicFormsApiRequest,
} from "./lib/bookings/http-api";

type CfEnv = {
  DB?: D1Database;
  IMAGES?: R2Bucket;
  PDFS?: R2Bucket;
  ASSETS?: { fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> };
};

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

function handleAuthRequest(request: Request, cfEnv?: CfEnv): Promise<Response> | Response {
  const d1 = cfEnv?.DB ?? getCfEnv().DB;
  if (!d1) return new Response("Database not configured", { status: 503 });
  return createAuth(d1, request).handler(request);
}

async function handleMediaRequest(request: Request, cfEnv?: CfEnv): Promise<Response> {
  const url = new URL(request.url);
  const key = url.pathname.replace("/api/public/media/", "");
  if (!key) return new Response("Not found", { status: 404 });

  const isPdf = key.endsWith(".pdf");
  const env = cfEnv ?? getCfEnv();

  // 1. Try ASSETS binding first
  if (env.ASSETS) {
    try {
      const candidates = isPdf
        ? [key.startsWith("magazines/") ? `/${key}` : `/magazines/${key}`, `/${key}`]
        : [`/${key}`, `/magazines/${key}`];
      for (const c of candidates) {
        const assetUrl = new URL(c, request.url);
        const res = await env.ASSETS.fetch(assetUrl);
        if (res.ok && res.body) {
          const contentType =
            res.headers.get("content-type") ?? (isPdf ? "application/pdf" : "application/octet-stream");
          const headers: Record<string, string> = {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=31536000, immutable",
          };
          if (isPdf) headers["Content-Disposition"] = "inline";
          return new Response(res.body, { headers });
        }
      }
    } catch (e) {
      console.warn("ASSETS media lookup error:", e);
    }
  }

  // 2. Try R2 bucket fallback
  try {
    const bucket = isPdf ? (env.PDFS ?? env.IMAGES) : env.IMAGES;
    if (bucket) {
      let obj = await bucket.get(key);
      if (!obj && isPdf && env.IMAGES && bucket !== env.IMAGES) {
        obj = await env.IMAGES.get(key);
      }
      if (obj && obj.body) {
        const contentType =
          obj.httpMetadata?.contentType ?? (isPdf ? "application/pdf" : "application/octet-stream");
        const headers: Record<string, string> = {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
        };
        if (isPdf) headers["Content-Disposition"] = "inline";
        return new Response(obj.body as BodyInit, { headers });
      }
    }
  } catch (e) {
    console.warn("R2 media lookup error:", e);
  }

  return new Response("Not found", { status: 404 });
}

async function handleMagazineRequest(request: Request, cfEnv?: CfEnv): Promise<Response> {
  const url = new URL(request.url);
  const id = url.pathname.replace("/api/public/magazine/", "").split("/")[0]?.split("?")[0];
  if (!id) return new Response("Magazine ID required", { status: 400 });

  const isDownload = url.searchParams.get("download") === "1";
  const env = cfEnv ?? getCfEnv();
  const d1 = env.DB;
  if (!d1) return new Response("Database not configured", { status: 503 });

  const row = await d1
    .prepare("SELECT id, title, pdf_url FROM magazines WHERE id = ? LIMIT 1")
    .bind(id)
    .first<{ id: string; title: string; pdf_url: string | null }>();

  if (!row || !row.pdf_url) {
    return new Response("Magazine or PDF not found", { status: 404 });
  }

  if (row.pdf_url.startsWith("http://") || row.pdf_url.startsWith("https://")) {
    return Response.redirect(row.pdf_url, 302);
  }

  const rawKey = row.pdf_url.replace("/api/public/media/", "").replace(/^\/+/, "");
  const cleanTitle = row.title ? row.title.replace(/[/\\?%*:|"<>]/g, "_") : "magazine";
  const filename = `${cleanTitle}.pdf`;
  const disposition = isDownload
    ? `attachment; filename="${encodeURIComponent(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`
    : `inline; filename="${encodeURIComponent(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

  // 1. Try ASSETS binding first (Cloudflare Workers Assets)
  if (env.ASSETS) {
    try {
      const candidates = [
        rawKey.startsWith("magazines/") ? `/${rawKey}` : `/magazines/${rawKey}`,
        `/${rawKey}`,
      ];
      for (const c of candidates) {
        const assetUrl = new URL(c, request.url);
        const res = await env.ASSETS.fetch(assetUrl);
        if (res.ok && res.body) {
          return new Response(res.body, {
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": disposition,
              "Cache-Control": "public, max-age=300, must-revalidate",
            },
          });
        }
      }
    } catch (e) {
      console.warn("ASSETS lookup error:", e);
    }
  }

  // 2. Try R2 bucket fallback
  try {
    const bucket = env.PDFS ?? env.IMAGES;
    if (bucket) {
      let obj = await bucket.get(rawKey);
      if (!obj && env.IMAGES && bucket !== env.IMAGES) {
        obj = await env.IMAGES.get(rawKey);
      }
      if (obj && obj.body) {
        return new Response(obj.body as BodyInit, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": disposition,
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
    }
  } catch (e) {
    console.warn("R2 lookup error:", e);
  }

  return new Response(`PDF "${rawKey}" not found in storage or assets`, {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    if (env && typeof env === "object") {
      (globalThis as Record<string, unknown>)["__CF_ENV__"] = env;
    }

    const url = new URL(request.url);

    const cfEnv = (env && typeof env === "object" ? env : getCfEnv()) as CfEnv;

    // Dedicated seminar domains: automatically route to the latest active registration form
    const hostname = url.hostname.toLowerCase();
    const isSeminarSubdomain = hostname === "seminar.imamshahwaliullahbd.com";
    const isPayamDomain =
      hostname === "payameinsaniyatbd.org" || hostname === "www.payameinsaniyatbd.org";

    const isPassthroughPath =
      url.pathname.startsWith("/register/") ||
      url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/_server") ||
      url.pathname.startsWith("/assets/") ||
      url.pathname.startsWith("/images/") ||
      /\.[a-zA-Z0-9]{1,8}$/.test(url.pathname);

    if (
      (isSeminarSubdomain && (url.pathname === "/" || url.pathname === "")) ||
      (isPayamDomain && !isPassthroughPath)
    ) {
      let targetSlug = "intellectual-seminar-2026";
      try {
        if (cfEnv.DB) {
          const activeForm = await cfEnv.DB.prepare(
            "SELECT slug FROM booking_forms WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1"
          ).first<{ slug: string }>();
          if (activeForm?.slug) {
            targetSlug = activeForm.slug;
          }
        }
      } catch (e) {
        console.warn("Seminar subdomain lookup fallback:", e);
      }
      const targetOrigin =
        hostname === "www.payameinsaniyatbd.org" ? "https://payameinsaniyatbd.org" : url.origin;
      return Response.redirect(new URL(`/register/${targetSlug}`, targetOrigin).toString(), 302);
    }

    // Handle API routes directly — TanStack Start's createServerFileRoute
    // does not exist in the installed package, so these must be intercepted here.
    try {
      if (url.pathname.startsWith("/api/auth/") || url.pathname === "/api/auth") {
        return await handleAuthRequest(request, cfEnv);
      }
      if (url.pathname.startsWith("/api/public/media/")) {
        return await handleMediaRequest(request, cfEnv);
      }
      if (url.pathname.startsWith("/api/public/magazine/")) {
        return await handleMagazineRequest(request, cfEnv);
      }
      if (url.pathname.startsWith("/api/public/booking-media/")) {
        const d1 = cfEnv.DB;
        if (!d1) return new Response("Database not configured", { status: 503 });
        return await handleBookingMediaRequest(request, d1);
      }
      if (url.pathname.startsWith("/api/public/forms/")) {
        const d1 = cfEnv.DB;
        if (!d1) return new Response("Database not configured", { status: 503 });
        return await handlePublicFormsApiRequest(request, d1);
      }
    } catch (error) {
      console.error("API route error:", error);
      return new Response(
        JSON.stringify({
          error: "Internal server error",
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        }),
        { status: 500, headers: { "content-type": "application/json" } },
      );
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
