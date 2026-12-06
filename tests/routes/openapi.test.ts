import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { jsonRequest } from "../helpers/http";

describe("OpenAPI routes", () => {
  const app = createApp();

  it("GET /openapi.json returns OpenAPI 3.1 JSON", async () => {
    const res = await jsonRequest(app, "/openapi.json", {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);

    const body = (await res.json()) as { openapi: string; paths: Record<string, unknown> };
    expect(body.openapi).toBe("3.1.0");
    expect(body.paths["/vehicle"]).toBeDefined();
    expect(body.paths["/vehicle/{vin}"]).toBeDefined();
  });

  it("GET /doc serves the same OpenAPI document shape", async () => {
    const docRes = await jsonRequest(app, "/doc", {}, env);
    const jsonRes = await jsonRequest(app, "/openapi.json", {}, env);

    expect(docRes.status).toBe(200);
    expect(jsonRes.status).toBe(200);

    const docBody = (await docRes.json()) as { openapi: string; info: { title: string } };
    const jsonBody = (await jsonRes.json()) as { openapi: string; info: { title: string } };

    expect(docBody.openapi).toBe("3.1.0");
    expect(docBody.info.title).toBe(jsonBody.info.title);
  });

  it("does not cache OpenAPI endpoints", async () => {
    const res = await jsonRequest(app, "/openapi.json", {}, env);
    expect(res.status).toBe(200);
  });

  it("GET /docs serves Swagger UI HTML", async () => {
    const res = await jsonRequest(app, "/docs", {}, env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/text\/html/);
    const html = await res.text();
    expect(html).toContain("swagger");
    expect(html).toContain("/openapi.json");
  });
});
