import { createApp } from './app.js';

const HOST = process.env.HOST ?? '0.0.0.0';

const ENVIRONMENTS = [
  { name: 'DEV', port: 4001, version: 'v2.5.0-dev.14' },
  { name: 'STAGE', port: 4002, version: 'v2.4.2-rc.3' },
  { name: 'PROD', port: 4003, version: 'v2.4.1' },
];

for (const target of ENVIRONMENTS) {
  const app = createApp({ appEnv: target.name, appVersion: target.version });
  app.listen(target.port, HOST, () => {
    console.log(
      `[${target.name}] Checkout API listening on http://${HOST}:${target.port} (${target.version})`
    );
  });
}
