import { z } from "@hono/zod-openapi";

const vinField = z.string().trim().min(1).openapi({ example: "1HGBH41JXMN109186" });

export const VinParamSchema = z
  .object({
    vin: vinField.openapi({
      param: { name: "vin", in: "path" },
      description: "Vehicle identification number (matched case-insensitively)",
    }),
  })
  .openapi("VinParams");

export const VehicleInputSchema = z
  .object({
    vin: vinField,
    manufacturerName: z.string().trim().min(1).openapi({ example: "Honda" }),
    description: z.string().trim().min(1).openapi({ example: "Reliable commuter sedan" }),
    horsePower: z.number().int().positive().openapi({ example: 158 }),
    modelName: z.string().trim().min(1).openapi({ example: "Civic" }),
    modelYear: z.number().int().min(1886).openapi({ example: 2021 }),
    purchasePrice: z.number().finite().nonnegative().openapi({ example: 24999.99 }),
    fuelType: z.string().trim().min(1).openapi({ example: "gasoline" }),
  })
  .openapi("VehicleInput");

export const VehicleSchema = VehicleInputSchema.extend({
  id: z.number().int().positive().openapi({ example: 1 }),
}).openapi("Vehicle");

export const ErrorBadRequestSchema = z
  .object({
    error: z.string().openapi({ example: "Invalid JSON body" }),
  })
  .openapi("ErrorBadRequest");

export const ValidationErrorsSchema = z
  .object({
    errors: z.unknown().openapi({ example: { fieldErrors: {} } }),
  })
  .openapi("ValidationErrors");

export const ErrorNotFoundSchema = z
  .object({
    error: z.string().openapi({ example: "Vehicle not found" }),
  })
  .openapi("ErrorNotFound");

const jsonVehicleInput = {
  content: {
    "application/json": {
      schema: VehicleInputSchema,
    },
  },
  required: true,
};

const jsonError400 = {
  content: { "application/json": { schema: ErrorBadRequestSchema } },
  description: "Bad Request",
};

const jsonError422 = {
  content: { "application/json": { schema: ValidationErrorsSchema } },
  description: "Unprocessable Entity",
};

const jsonError404 = {
  content: { "application/json": { schema: ErrorNotFoundSchema } },
  description: "Not Found",
};

export const listVehiclesRoute = {
  method: "get" as const,
  path: "/vehicle",
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.array(VehicleSchema),
        },
      },
      description: "List all vehicles",
    },
  },
};

export const createVehicleRoute = {
  method: "post" as const,
  path: "/vehicle",
  request: { body: jsonVehicleInput },
  responses: {
    201: {
      content: { "application/json": { schema: VehicleSchema } },
      description: "Created",
    },
    400: jsonError400,
    422: jsonError422,
  },
};

export const getVehicleRoute = {
  method: "get" as const,
  path: "/vehicle/{vin}",
  request: { params: VinParamSchema },
  responses: {
    200: {
      content: { "application/json": { schema: VehicleSchema } },
      description: "Vehicle found",
    },
    404: jsonError404,
  },
};

export const updateVehicleRoute = {
  method: "put" as const,
  path: "/vehicle/{vin}",
  request: {
    params: VinParamSchema,
    body: jsonVehicleInput,
  },
  responses: {
    200: {
      content: { "application/json": { schema: VehicleSchema } },
      description: "Updated",
    },
    400: jsonError400,
    404: jsonError404,
    422: jsonError422,
  },
};

export const deleteVehicleRoute = {
  method: "delete" as const,
  path: "/vehicle/{vin}",
  request: { params: VinParamSchema },
  responses: {
    204: { description: "Deleted" },
    404: jsonError404,
  },
};
