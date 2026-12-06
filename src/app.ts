import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import { registerVehicleRoutes } from "./routes/vehicle";
import { openApiDocumentConfig } from "./openapi/config";

export function createApp() {
  const app = new OpenAPIHono<{ Bindings: Cloudflare.Env }>({
    defaultHook: (result, c) => {
      if (!result.success) {
        return c.json({ errors: result.error.flatten() }, 422);
      }
    },
  });

  app.onError((err, c) => {
    // Hono's built-in validator throws HTTPException(400) for malformed JSON bodies.
    if (err instanceof HTTPException) {
      return c.json({ error: err.message || "Request error" }, err.status);
    }

    if (err instanceof SyntaxError) {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    console.error(err);
    return c.json({ error: "Internal server error" }, 500);
  });

  app.notFound((c) => c.json({ error: "Not found" }, 404));

  registerVehicleRoutes(app);

  app.doc31("/doc", openApiDocumentConfig);
  app.get("/openapi.json", (c) =>
    c.json(app.getOpenAPI31Document(openApiDocumentConfig), 200, {
      "Cache-Control": "no-store",
    }),
  );
  app.get(
    "/docs",
    swaggerUI({
      url: "/openapi.json",
    }),
  );

  return app;
}
