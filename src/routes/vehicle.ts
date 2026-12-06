import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { invalidateVehicleCaches, vehicleGetCache } from "../cache/vehicle-cache";
import * as vehiclesDb from "../db/vehicles";
import { normalizeVin } from "../lib/vin";
import {
  createVehicleRoute,
  deleteVehicleRoute,
  getVehicleRoute,
  listVehiclesRoute,
  updateVehicleRoute,
} from "../schemas/vehicle";

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes("UNIQUE constraint failed") ||
      error.message.includes("SQLITE_CONSTRAINT"))
  );
}

const JSON_CONTENT_TYPE = /^application\/(?:[\w.+-]+\+)?json\s*(?:;|$)/i;

export function registerVehicleRoutes(app: OpenAPIHono<{ Bindings: Cloudflare.Env }>) {
  // 400 vs 422 boundary: anything that is not a JSON object is "not a representation of a
  // Vehicle" and gets 400 here; a JSON object with bad fields falls through to Zod and gets 422.
  // The Content-Type check matters because the zod-openapi validator silently skips non-JSON
  // bodies, which would otherwise surface as a 422 listing every field as "Required".
  app.use("/vehicle/*", async (c, next) => {
    if (c.req.method !== "POST" && c.req.method !== "PUT") {
      return next();
    }

    const contentType = c.req.header("Content-Type") ?? "";
    if (!JSON_CONTENT_TYPE.test(contentType)) {
      return c.json({ error: "Content-Type must be application/json" }, 400);
    }

    let body: unknown;
    try {
      // Hono caches the parsed body, so the route validator reuses this parse.
      body = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return c.json({ error: "Request body must be a JSON object representing a vehicle" }, 400);
    }

    return next();
  });

  app.use("/vehicle", vehicleGetCache);
  app.use("/vehicle/:vin", vehicleGetCache);

  const listRoute = createRoute(listVehiclesRoute);
  app.openapi(listRoute, async (c) => {
    const vehicles = await vehiclesDb.list(c.env.DB);
    return c.json(vehicles, 200);
  });

  const postRoute = createRoute(createVehicleRoute);
  app.openapi(postRoute, async (c) => {
    const body = c.req.valid("json");

    try {
      const created = await vehiclesDb.insert(c.env.DB, body);
      await invalidateVehicleCaches(c);
      return c.json(created, 201, { Location: `/vehicle/${encodeURIComponent(created.vin)}` });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return c.json(
          {
            errors: {
              formErrors: [],
              fieldErrors: { vin: ["A vehicle with this VIN already exists"] },
            },
          },
          422,
        );
      }
      throw error;
    }
  });

  const getRoute = createRoute(getVehicleRoute);
  app.openapi(getRoute, async (c) => {
    const { vin } = c.req.valid("param");
    const vehicle = await vehiclesDb.getByVin(c.env.DB, vin);
    if (!vehicle) {
      return c.json({ error: "Vehicle not found" }, 404);
    }

    return c.json(vehicle, 200);
  });

  const putRoute = createRoute(updateVehicleRoute);
  app.openapi(putRoute, async (c) => {
    const { vin } = c.req.valid("param");
    const body = c.req.valid("json");

    if (normalizeVin(body.vin) !== normalizeVin(vin)) {
      return c.json(
        {
          errors: {
            formErrors: [],
            fieldErrors: { vin: ["Body VIN must match path VIN"] },
          },
        },
        422,
      );
    }

    const updated = await vehiclesDb.updateByVin(c.env.DB, vin, body);
    if (!updated) {
      return c.json({ error: "Vehicle not found" }, 404);
    }

    await invalidateVehicleCaches(c, vin);
    return c.json(updated, 200);
  });

  const deleteRoute = createRoute(deleteVehicleRoute);
  app.openapi(deleteRoute, async (c) => {
    const { vin } = c.req.valid("param");
    const deleted = await vehiclesDb.deleteByVin(c.env.DB, vin);
    if (!deleted) {
      return c.json({ error: "Vehicle not found" }, 404);
    }

    await invalidateVehicleCaches(c, vin);
    return c.body(null, 204);
  });
}
