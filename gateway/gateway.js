import http from 'node:http';
import { pathToFileURL } from 'node:url';

export const DEFAULT_ROUTES = {
  dev: process.env.DEV_TARGET || 'http://127.0.0.1:4001',
  stage: process.env.STAGE_TARGET || 'http://127.0.0.1:4002',
  prod: process.env.PROD_TARGET || 'http://127.0.0.1:4003',
  backend: process.env.BACKEND_TARGET || 'http://127.0.0.1:3001',
};

/**
 * Resolves the target environment and upstream path from a request URL or Referer header.
 * @param {string} reqUrl
 * @param {string} [referer]
 * @param {Record<string, string>} [routes]
 * @returns {{ env: string, targetBase: string, targetPath: string } | null}
 */
export function resolveTarget(reqUrl, referer, routes = DEFAULT_ROUTES) {
  const match = reqUrl.match(/^\/(dev|stage|prod|backend)(\/.*|$)/);
  if (match) {
    return {
      env: match[1],
      targetBase: routes[match[1]],
      targetPath: match[2] || '/',
    };
  }

  // Fallback for browser asset/API requests triggered from /<env>/ pages
  if (referer) {
    try {
      const refPath = new URL(referer).pathname;
      const refMatch = refPath.match(/^\/(dev|stage|prod|backend)(\/|$)/);
      if (refMatch) {
        return {
          env: refMatch[1],
          targetBase: routes[refMatch[1]],
          targetPath: reqUrl,
        };
      }
    } catch {
      // Ignore malformed referer
    }
  }

  return null;
}

/**
 * Creates the HTTP reverse-proxy gateway server.
 * @param {Record<string, string>} [routes]
 */
export function createGatewayServer(routes = DEFAULT_ROUTES) {
  return http.createServer(async (req, res) => {
    const reqUrl = req.url || '/';

    if (reqUrl === '/' || reqUrl === '/health') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      return res.end(
        JSON.stringify(
          {
            status: 'ok',
            gateway: 'ecommerce-checkout-gateway',
            routes: {
              dev: `/dev/* -> ${routes.dev}/*`,
              stage: `/stage/* -> ${routes.stage}/*`,
              prod: `/prod/* -> ${routes.prod}/*`,
              backend: `/backend/* -> ${routes.backend}/*`,
            },
          },
          null,
          2
        )
      );
    }

    const resolved = resolveTarget(reqUrl, req.headers.referer, routes);
    if (!resolved) {
      res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
      return res.end(
        JSON.stringify({
          error: 'Prefix path with /dev, /stage, /prod, or /backend',
          example: '/prod/health',
        })
      );
    }

    const targetUrl = `${resolved.targetBase}${resolved.targetPath}`;
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

    const headers = { ...req.headers };
    delete headers.host;
    delete headers['content-length'];

    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : body,
      });

      const outHeaders = {};
      upstream.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'transfer-encoding') {
          outHeaders[key] = value;
        }
      });

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.writeHead(upstream.status, outHeaders);
      res.end(buf);
    } catch (err) {
      res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error: `Upstream ${resolved.env} unavailable`,
          detail: err.message,
        })
      );
    }
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const PORT = Number(process.env.GATEWAY_PORT || 8080);
  const HOST = process.env.HOST || '0.0.0.0';
  const server = createGatewayServer(DEFAULT_ROUTES);

  server.listen(PORT, HOST, () => {
    console.log(`[GATEWAY] Listening on http://${HOST}:${PORT}`);
    console.log(`  /dev/*     -> ${DEFAULT_ROUTES.dev}/*`);
    console.log(`  /stage/*   -> ${DEFAULT_ROUTES.stage}/*`);
    console.log(`  /prod/*    -> ${DEFAULT_ROUTES.prod}/*`);
    console.log(`  /backend/* -> ${DEFAULT_ROUTES.backend}/*`);
  });
}
