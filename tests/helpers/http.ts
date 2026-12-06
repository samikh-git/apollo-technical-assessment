import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import type { createApp } from "../../src/app";

export const BASE_URL = "http://example.com";

type App = ReturnType<typeof createApp>;

export async function jsonRequest(
  app: App,
  path: string,
  init: RequestInit & { method?: string } = {},
  env: Cloudflare.Env,
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const ctx = createExecutionContext();
  const response = await app.request(`${BASE_URL}${path}`, { ...init, headers }, env, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

export async function postVehicle(app: App, env: Cloudflare.Env, body: unknown): Promise<Response> {
  return jsonRequest(
    app,
    "/vehicle",
    {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
    env,
  );
}

export async function putVehicle(
  app: App,
  env: Cloudflare.Env,
  vin: string,
  body: unknown,
): Promise<Response> {
  return jsonRequest(
    app,
    `/vehicle/${encodeURIComponent(vin)}`,
    {
      method: "PUT",
      body: typeof body === "string" ? body : JSON.stringify(body),
    },
    env,
  );
}
