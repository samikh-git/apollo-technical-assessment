import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { openApiDocumentConfig } from "../../src/openapi/config";

describe("OpenAPI document", () => {
  const app = createApp();
  const doc = app.getOpenAPI31Document(openApiDocumentConfig);

  it("uses OpenAPI 3.1", () => {
    expect(doc.openapi).toBe("3.1.0");
  });

  it("documents all vehicle CRUD operations", () => {
    expect(doc.paths?.["/vehicle"]?.get).toBeDefined();
    expect(doc.paths?.["/vehicle"]?.post).toBeDefined();
    expect(doc.paths?.["/vehicle/{vin}"]?.get).toBeDefined();
    expect(doc.paths?.["/vehicle/{vin}"]?.put).toBeDefined();
    expect(doc.paths?.["/vehicle/{vin}"]?.delete).toBeDefined();
  });

  it("includes success and error response codes", () => {
    const create = doc.paths?.["/vehicle"]?.post?.responses;
    expect(create?.["201"]).toBeDefined();
    expect(create?.["400"]).toBeDefined();
    expect(create?.["422"]).toBeDefined();

    const read = doc.paths?.["/vehicle/{vin}"]?.get?.responses;
    expect(read?.["200"]).toBeDefined();
    expect(read?.["404"]).toBeDefined();

    const remove = doc.paths?.["/vehicle/{vin}"]?.delete?.responses;
    expect(remove?.["204"]).toBeDefined();
    expect(remove?.["404"]).toBeDefined();
  });

  it("registers Vehicle and VehicleInput component schemas", () => {
    const schemas = doc.components?.schemas ?? {};
    expect(schemas.Vehicle).toBeDefined();
    expect(schemas.VehicleInput).toBeDefined();
  });
});
