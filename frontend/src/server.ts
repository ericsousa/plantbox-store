// Servidor Node do frontend Angular. Entrega os arquivos do build e encaminha as demais requisições ao Angular.
// A API REST da loja tem um ponto de entrada próprio em backend/src/server.ts.

import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Serve os arquivos do build em /browser com cache. As páginas ficam a cargo do Angular.
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Entrega a resposta criada pelo Angular ou chama next() para continuar no Express.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Abre a porta HTTP quando o módulo é o ponto de entrada ou é executado pelo PM2.
 * Usa a variável PORT, com 4000 como padrão.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Handler usado pelo Angular CLI durante o desenvolvimento e o build.
 */
export const reqHandler = createNodeRequestHandler(app);
