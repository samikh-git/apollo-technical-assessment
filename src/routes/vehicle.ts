import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  invalidateVehicleCaches,
  readCachedGetResponse,
  storeCachedGetResponse,
  vehicleItemPath,
} from "../cache/vehicle-cache";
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

export function registerVehicleRoutes(app: OpenAPIHono<{ Bindings: Cloudflare.Env }>) {
  const listRoute = createRoute(listVehiclesRoute);
  app.openapi(listRoute, async (c) => {
    const cached = await readCachedGetResponse(c, "/vehicle");
    if (cached) {
      return cached as never;
    }

    const data = await vehiclesDb.list(c.env.DB);
    const response = c.json(data, 200);
    return storeCachedGetResponse(c, "/vehicle", response) as never;
  });

  const postRoute = createRoute(createVehicleRoute);
  app.openapi(postRoute, async (c) => {
    const body = c.req.valid("json");

    try {
      const created = await vehiclesDb.insert(c.env.DB, body);
      await invalidateVehicleCaches(c);
      return c.json(created, 201);
    } catch (error) {
      if (isUniqueViolation(error)) {
        return c.json(
          {
            errors: {
              formErrors: [] as string[],
              fieldErrors: { vin: ["A vehicle with this VIN already exists"] },
            },
          },
          422,
        ) as never;
      }
      throw error;
    }
  });

  const getRoute = createRoute(getVehicleRoute);
  app.openapi(getRoute, async (c) => {
    const { vin } = c.req.valid("param");
    const path = vehicleItemPath(vin);
    const cached = await readCachedGetResponse(c, path);
    if (cached) {
      return cached as never;
    }

    const vehicle = await vehiclesDb.getByVin(c.env.DB, vin);
    if (!vehicle) {
      return c.json({ error: "Vehicle not found" }, 404);
    }

    const response = c.json(vehicle, 200);
    return storeCachedGetResponse(c, path, response) as never;
  });

  const putRoute = createRoute(updateVehicleRoute);
  app.openapi(putRoute, async (c) => {
    const { vin } = c.req.valid("param");
    const body = c.req.valid("json");

    if (normalizeVin(body.vin) !== normalizeVin(vin)) {
      return c.json(
        {
          errors: {
            formErrors: [] as string[],
            fieldErrors: { vin: ["Body VIN must match path VIN"] },
          },
        },
        422,
      ) as never;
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
