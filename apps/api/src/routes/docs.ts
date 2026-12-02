import { Router, type Request, type Response } from "express";
import { generateOpenAPISpec } from "../lib/openapi";

const router = Router();

/**
 * GET /docs
 * Serve Swagger UI para documentação da API
 */
router.get("/", (_req: Request, res: Response) => {
  const spec = generateOpenAPISpec();
  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Guru's Educa API - Documentação</title>
  <link rel="stylesheet" type="text/css" href="https://unpkg.com/swagger-ui-dist@5.9.0/swagger-ui.css" />
  <style>
    html { box-sizing: border-box; overflow: -moz-scrollbars-vertical; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.9.0/swagger-ui-bundle.js" crossorigin></script>
  <script src="https://unpkg.com/swagger-ui-dist@5.9.0/swagger-ui-standalone-preset.js" crossorigin></script>
  <script>
    window.onload = () => {
      const ui = SwaggerUIBundle({
        spec: ${JSON.stringify(spec)},
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        plugins: [
          SwaggerUIBundle.plugins.DownloadUrl
        ],
        layout: "StandaloneLayout",
        defaultModelsExpandDepth: 2,
        defaultModelExpandDepth: 2,
        displayRequestDuration: true,
        filter: true,
        showExtensions: true,
        showCommonExtensions: true,
        syntaxHighlight: {
          activate: true,
          theme: "monokai"
        }
      });
      window.ui = ui;
    };
  </script>
</body>
</html>
  `;
  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

/**
 * GET /docs.json
 * Retorna especificação OpenAPI em JSON
 */
router.get("/json", (_req: Request, res: Response) => {
  const spec = generateOpenAPISpec();
  res.json(spec);
});

/**
 * GET /docs.yaml
 * Retorna especificação OpenAPI em YAML
 */
router.get("/yaml", (_req: Request, res: Response) => {
  const spec = generateOpenAPISpec();
  const yaml = require("js-yaml").dump(spec);
  res.setHeader("Content-Type", "application/yaml");
  res.send(yaml);
});

export default router;