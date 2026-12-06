import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono } from "@hono/zod-openapi";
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
    if (err instanceof SyntaxError) {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.toLowerCase().includes("json")) {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    console.error(err);
    return c.json({ error: "Internal server error" }, 500);
  });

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
      "Cache-Control": "no-store",
    }),
  );

  return app;
}
