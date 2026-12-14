/* ==========================================================================
   PlantBox Docs — Módulo 4: Back-end Express 5 e Banco de Dados (Arquivo por Arquivo)
   ========================================================================== */
(function () {
  const DOCS = window.PLANTBOX_DOCS;

  DOCS.pages.push(
    /* ----------------------------------------------------------------------
       PÁGINA: EXPRESS 5, MIDDLEWARES & INFRA (server.ts, db.ts, auth.ts)
       ---------------------------------------------------------------------- */
    {
      id: 'backend-arquitetura',
      group: 'backend',
      shortTitle: 'server.ts, db.ts & auth.ts',
      title: 'Back-end Arquivo por Arquivo: server.ts, db.ts e middlewares/auth.ts',
      readTime: '6 min de leitura',
      keywords: 'express server.ts db.ts pool middleware autenticar somenteAdmin jwt bcryptjs cors erro 401 403 vercel serverless',
      lead: 'Código completo e explicado de toda a infraestrutura do back-end: inicialização do Express 5, pool PostgreSQL e os porteiros de autenticação JWT.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li><code>server.ts</code> monta o app Express (<code>cors</code>, <code>express.json</code>, 3 roteadores e tratador global de erros) e funciona tanto local (<code>app.listen</code>) quanto na Vercel (<code>export default app</code>).</li>
            <li><code>db.ts</code> cria um único <code>Pool</code> (até 5 conexões) reutilizado por todas as rotas e integrado com <code>@vercel/functions</code>.</li>
            <li><code>middlewares/auth.ts</code> exporta os dois porteiros: <code>autenticar</code> (valida Bearer JWT → <code>401</code>) e <code>somenteAdmin</code> (valida <code>isAdmin</code> → <code>403</code>).</li>
          </ul>
        </div>

        <h2>Ciclo de Vida de uma Requisição no Express</h2>
        <div class="diagram-card">
          <svg class="diagram-svg" viewBox="0 0 760 112" width="760" height="112" role="img" aria-label="Pipeline de middlewares do Express">
            <defs>
              <marker id="arr3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
              </marker>
            </defs>
            <rect x="8" y="24" width="122" height="60" rx="9" fill="var(--bg)" stroke="#0284c7" stroke-width="1.5"/>
            <text x="69" y="50" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">1. Globais</text>
            <text x="69" y="68" text-anchor="middle" font-size="10" fill="#64748b">cors + json()</text>

            <line x1="130" y1="54" x2="158" y2="54" stroke="#0284c7" stroke-width="1.8" marker-end="url(#arr3)"/>

            <rect x="160" y="24" width="136" height="60" rx="9" fill="rgba(217,119,6,0.1)" stroke="#d97706" stroke-width="1.5"/>
            <text x="228" y="50" text-anchor="middle" font-size="11.5" font-weight="700" fill="#d97706">2. autenticar</text>
            <text x="228" y="68" text-anchor="middle" font-size="10" fill="#64748b">Valida JWT (ou 401)</text>

            <line x1="296" y1="54" x2="324" y2="54" stroke="#0284c7" stroke-width="1.8" marker-end="url(#arr3)"/>

            <rect x="326" y="24" width="146" height="60" rx="9" fill="rgba(217,119,6,0.1)" stroke="#d97706" stroke-width="1.5"/>
            <text x="399" y="50" text-anchor="middle" font-size="11.5" font-weight="700" fill="#d97706">3. somenteAdmin</text>
            <text x="399" y="68" text-anchor="middle" font-size="10" fill="#64748b">Checa role (ou 403)</text>

            <line x1="472" y1="54" x2="500" y2="54" stroke="#0284c7" stroke-width="1.8" marker-end="url(#arr3)"/>

            <rect x="502" y="24" width="118" height="60" rx="9" fill="rgba(16,185,129,0.1)" stroke="#10b981" stroke-width="1.5"/>
            <text x="561" y="50" text-anchor="middle" font-size="11.5" font-weight="700" fill="currentColor">4. Rota</text>
            <text x="561" y="68" text-anchor="middle" font-size="10" fill="#64748b">SQL + res.json</text>

            <line x1="620" y1="54" x2="646" y2="54" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#arr3)"/>

            <rect x="648" y="24" width="104" height="60" rx="9" fill="rgba(220,38,38,0.08)" stroke="#dc2626" stroke-width="1.4"/>
            <text x="700" y="50" text-anchor="middle" font-size="11" font-weight="700" fill="#dc2626">Erro Global</text>
            <text x="700" y="68" text-anchor="middle" font-size="10" fill="#64748b">400 / 500 JSON</text>
          </svg>
          <p class="diagram-caption">No Express 5, exceções lançadas em funções <code>async</code> vão automaticamente para o middleware de erro global (sem precisar de <code>try/catch</code> em cada rota).</p>
        </div>

        <h2>1. Arquivo <code>server.ts</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">backend/src/server.ts</span>
          <span class="file-banner-role">Entrada da API + Erro Global + Serverless</span>
        </div>

        <pre><code data-lang="ts" data-file="backend/src/server.ts">import 'dotenv/config'; // Carrega o .env (precisa ser o primeiro import!)
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { pool } from './db';
import { authRouter } from './routes/auth.routes';
import { produtosRouter } from './routes/produtos.routes';
import { pedidosRouter } from './routes/pedidos.routes';

const app = express();

// Middlewares globais: rodam em TODA requisição antes das rotas
app.use(cors());         // Libera o Angular (outra porta/domínio) a chamar a API
app.use(express.json()); // Faz parse do JSON no corpo de POST/PUT

// Healthchecks (verificação rápida de API e banco)
app.get('/api/health', (_req, res) =&gt; {
  res.json({ ok: true });
});

app.get('/api/health/db', async (_req, res) =&gt; {
  const result = await pool.query('SELECT NOW() AS agora');
  res.json({ ok: true, banco: 'conectado', agora: result.rows[0].agora });
});

// Roteadores por domínio
app.use('/api/auth', authRouter);
app.use('/api/produtos', produtosRouter);
app.use('/api/pedidos', pedidosRouter);

// Middleware de erro global (identificado pelo Express por ter 4 parâmetros!)
app.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) =&gt; {
  // JSON malformado enviado no corpo da requisição → 400 em vez de 500
  if (
    erro instanceof SyntaxError &amp;&amp;
    'status' in erro &amp;&amp;
    (erro as { status?: number; type?: string }).status === 400 &amp;&amp;
    (erro as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
    return;
  }

  const codigo = erro instanceof Error &amp;&amp; 'code' in erro ? erro.code : undefined;
  console.error('[API] Falha ao processar requisição.', codigo ?? 'sem código');
  res.status(500).json({ erro: 'Erro interno no servidor' });
});

// Exporta para rodar como Serverless Function na Vercel
export default app;

// Só abre a porta HTTP quando estiver rodando localmente (fora da Vercel e fora de testes)
if (!process.env.VERCEL &amp;&amp; process.env.NODE_ENV !== 'test') {
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, () =&gt; {
    console.log(\`API rodando em http://localhost:\${PORT}\`);
  });
}</code></pre>

        <ul>
          <li><span class="line-ref">1</span> <code>import 'dotenv/config'</code> vem antes de <code>import { pool } from './db'</code> porque o <code>db.ts</code> já lê <code>process.env.DATABASE_URL</code> assim que é importado!</li>
          <li><span class="line-ref">31–46</span> O Express reconhece um tratador global de erros pela assinatura de <strong>4 argumentos</strong> <code>(erro, req, res, next)</code>. Repare que ele nunca vaza stack traces nem senhas do banco para o cliente.</li>
          <li><span class="line-ref">52</span> O <code>if (!process.env.VERCEL &amp;&amp; process.env.NODE_ENV !== 'test')</code> permite testar a API em memória (<code>npm test</code>) e publicar na Vercel sem conflito de porta.</li>
        </ul>

        <h2>2. Arquivo <code>middlewares/auth.ts</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">backend/src/middlewares/auth.ts</span>
          <span class="file-banner-role">Segurança JWT (401 vs 403)</span>
        </div>

        <pre><code data-lang="ts" data-file="backend/src/middlewares/auth.ts">import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface UsuarioToken {
  id: number;
  isAdmin: boolean;
}

// Confere o token enviado no header "Authorization: Bearer &lt;token&gt;"
export function autenticar(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  // 401 = não sabemos quem é o usuário
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ erro: 'Faça login para continuar' });
    return;
  }

  if (!process.env.JWT_SECRET) {
    console.error('[AUTH] JWT_SECRET não está definido.');
    res.status(500).json({ erro: 'Erro interno no servidor' });
    return;
  }

  try {
    const token = header.slice(7); // Remove "Bearer "
    // verify confere assinatura e validade; token falso ou vencido cai no catch
    const usuario = jwt.verify(token, process.env.JWT_SECRET) as UsuarioToken;
    res.locals.usuario = usuario;  // Passa { id, isAdmin } para a próxima função
    next();
  } catch {
    res.status(401).json({ erro: 'Sessão expirada, faça login de novo' });
  }
}

// Só deixa passar administradores (sempre encadeado DEPOIS de autenticar)
// 403 = sabemos quem é o usuário, mas ele não tem permissão
export function somenteAdmin(_req: Request, res: Response, next: NextFunction) {
  if (!res.locals.usuario?.isAdmin) {
    res.status(403).json({ erro: 'Acesso permitido só para administradores' });
    return;
  }
  next();
}</code></pre>

        <div class="callout tip">
          <p class="callout-title">🔑 Diferença clássica: 401 vs 403</p>
          <p><strong><code>401 Unauthorized</code></strong> = "Quem é você?" (sem token ou token vencido). <strong><code>403 Forbidden</code></strong> = "Sei quem você é, mas você não pode entrar aqui" (cliente tentando alterar o catálogo).</p>
        </div>

        <h2>3. Arquivo <code>db.ts</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">backend/src/db.ts</span>
          <span class="file-banner-role">Pool PostgreSQL (pg) + Vercel</span>
        </div>

        <pre><code data-lang="ts" data-file="backend/src/db.ts">import { attachDatabasePool } from '@vercel/functions/db-connections';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.warn('[DB] DATABASE_URL não está definida.');
}

export const pool = new Pool({
  connectionString,
  enableChannelBinding: true, // Segurança extra suportada pelo Neon
  max: 5,                     // Máximo de 5 conexões simultâneas por instância
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 5000,
});

// Evita derrubar o servidor se o Neon encerrar uma conexão ociosa
pool.on('error', (erro) =&gt; {
  const codigo = 'code' in erro ? erro.code : undefined;
  console.error('[DB] Conexão ociosa encerrada.', codigo ?? 'sem código');
});

if (process.env.VERCEL) {
  attachDatabasePool(pool);
}</code></pre>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA: TODAS AS ROTAS DA API (auth, produtos, pedidos)
       ---------------------------------------------------------------------- */
    {
      id: 'backend-rotas',
      group: 'backend',
      shortTitle: 'Rotas da API (3 arquivos)',
      title: 'Back-end Arquivo por Arquivo: auth, produtos e pedidos (.routes.ts)',
      tag: 'Core',
      readTime: '8 min de leitura',
      keywords: 'auth.routes.ts produtos.routes.ts pedidos.routes.ts transacao acid BEGIN COMMIT ROLLBACK FOR UPDATE centavos json_agg 23503 23505',
      lead: 'Tabela completa dos 11 endpoints e o código inteiro explicado dos 3 arquivos de rotas — incluindo hash bcrypt, CRUD protegido e a transação ACID de checkout.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li><strong><code>auth.routes.ts</code>:</strong> cadastro (<code>201</code> / <code>409</code>) e login (<code>200</code> / <code>401</code>) com <code>bcryptjs</code> e JWT válido por 1 dia.</li>
            <li><strong><code>produtos.routes.ts</code>:</strong> <code>GET</code> público + <code>POST/PUT/DELETE</code> só admin; converte <code>preco::float</code> e trata erro FK <code>23503</code> → <code>409</code>.</li>
            <li><strong><code>pedidos.routes.ts</code>:</strong> <code>POST /api/pedidos</code> com transação (<code>BEGIN</code> + <code>FOR UPDATE</code> + centavos + <code>COMMIT</code>) e <code>GET /meus</code> em 1 query via <code>json_agg</code>.</li>
          </ul>
        </div>

        <h2>Catálogo Completo dos 11 Endpoints</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Método</th>
                <th>Rota</th>
                <th>Proteção</th>
                <th>O que faz / Status HTTP</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span class="http-badge http-get">GET</span></td>
                <td><code>/api/health</code> e <code>/api/health/db</code></td>
                <td>Público</td>
                <td>Verifica se API e PostgreSQL Neon estão no ar (<code>200</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-post">POST</span></td>
                <td><code>/api/auth/cadastro</code></td>
                <td>Público</td>
                <td>Cria usuário <code>cliente</code> + devolve JWT (<code>201</code>, <code>400</code>, <code>409</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-post">POST</span></td>
                <td><code>/api/auth/login</code></td>
                <td>Público</td>
                <td>Valida e-mail e senha com <code>bcrypt</code> + devolve JWT (<code>200</code>, <code>401</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-get">GET</span></td>
                <td><code>/api/produtos</code></td>
                <td>Público</td>
                <td>Lista todos os produtos ordenados por <code>id</code> (<code>200</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-get">GET</span></td>
                <td><code>/api/produtos/:id</code></td>
                <td>Público</td>
                <td>Busca 1 produto por ID positivo (<code>200</code>, <code>400</code>, <code>404</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-post">POST</span></td>
                <td><code>/api/produtos</code></td>
                <td>Admin</td>
                <td>Cria produto no catálogo (<code>201</code>, <code>400</code>, <code>401</code>, <code>403</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-put">PUT</span></td>
                <td><code>/api/produtos/:id</code></td>
                <td>Admin</td>
                <td>Atualiza nome, preço, imagem e estoque (<code>200</code>, <code>400</code>, <code>404</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-delete">DELETE</span></td>
                <td><code>/api/produtos/:id</code></td>
                <td>Admin</td>
                <td>Exclui produto (<code>204</code>) ou <code>409</code> se já foi vendido (código PG <code>23503</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-post">POST</span></td>
                <td><code>/api/pedidos</code></td>
                <td>Autenticado</td>
                <td>Valida estoque, cria pedido + itens e baixa estoque em transação (<code>201</code>, <code>409</code>).</td>
              </tr>
              <tr>
                <td><span class="http-badge http-get">GET</span></td>
                <td><code>/api/pedidos/meus</code></td>
                <td>Autenticado</td>
                <td>Histórico de compras do usuário do token com itens aninhados (<code>200</code>).</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Arquivo <code>auth.routes.ts</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">backend/src/routes/auth.routes.ts</span>
          <span class="file-banner-role">Cadastro + Login + bcrypt + JWT</span>
        </div>

        <pre><code data-lang="ts" data-file="backend/src/routes/auth.routes.ts">import jwt from 'jsonwebtoken';
import { pool } from '../db';
import bcrypt from 'bcryptjs';
import { Router } from 'express';

export const authRouter = Router();

function gerarToken(usuario: any) {
  return jwt.sign(
    { id: usuario.id, isAdmin: usuario.role === 'admin' },
    process.env.JWT_SECRET!,
    { expiresIn: '1d' },
  );
}

// Nunca devolve senha_hash para o navegador!
function paraJson(usuario: any) {
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, isAdmin: usuario.role === 'admin' };
}

// POST /api/auth/cadastro
authRouter.post('/cadastro', async (req, res) =&gt; {
  const { nome, email, senha } = req.body ?? {};
  const nomeLimpo = typeof nome === 'string' ? nome.trim() : '';
  const emailNormalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const senhaTexto = typeof senha === 'string' ? senha : '';

  if (!nomeLimpo || !emailNormalizado || !senhaTexto.trim()) {
    res.status(400).json({ erro: 'Preencha nome, e-mail e senha' });
    return;
  }

  const existente = await pool.query('select id from usuarios where email = $1', [emailNormalizado]);
  if (existente.rowCount) {
    res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
    return;
  }

  const senhaHash = await bcrypt.hash(senhaTexto, 10);

  try {
    const { rows } = await pool.query(
      'insert into usuarios (nome, email, senha_hash) values ($1, $2, $3) returning *',
      [nomeLimpo, emailNormalizado, senhaHash],
    );
    res.status(201).json({ token: gerarToken(rows[0]), usuario: paraJson(rows[0]) });
  } catch (erro: any) {
    // Trata condição de corrida caso dois cadastros com mesmo e-mail cheguem juntos
    if (erro?.code === '23505') {
      res.status(409).json({ erro: 'Este e-mail já está cadastrado' });
      return;
    }
    throw erro;
  }
});

// POST /api/auth/login
authRouter.post('/login', async (req, res) =&gt; {
  const { email, senha } = req.body ?? {};
  const emailNormalizado = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const senhaTexto = typeof senha === 'string' ? senha : '';

  if (!emailNormalizado || !senhaTexto) {
    res.status(400).json({ erro: 'Informe e-mail e senha' });
    return;
  }

  const { rows } = await pool.query('select * from usuarios where email = $1', [emailNormalizado]);
  const usuario = rows[0];

  // Mesma mensagem para e-mail ou senha errados: não revela qual dos dois falhou
  if (!usuario || !(await bcrypt.compare(senhaTexto, usuario.senha_hash))) {
    res.status(401).json({ erro: 'E-mail ou senha incorretos' });
    return;
  }

  res.json({ token: gerarToken(usuario), usuario: paraJson(usuario) });
});</code></pre>

        <h2>2. Arquivo <code>produtos.routes.ts</code> (Código Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">backend/src/routes/produtos.routes.ts</span>
          <span class="file-banner-role">CRUD Completo + Proteção FK 23503</span>
        </div>

        <pre><code data-lang="ts" data-file="backend/src/routes/produtos.routes.ts">import { Router } from 'express';
import { pool } from '../db';
import { autenticar, somenteAdmin } from '../middlewares/auth';

export const produtosRouter = Router();

// preco::float converte NUMERIC (texto no pg) para número JSON; imagem_url vira camelCase
const CAMPOS = 'id, nome, preco::float as preco, imagem_url as "imagemUrl", estoque';
const MAX_INT4 = 2_147_483_647;

function lerIdPositivo(valor: unknown): number | null {
  if (typeof valor !== 'string' || !/^\\d+$/.test(valor)) return null;
  const id = Number(valor);
  return Number.isSafeInteger(id) &amp;&amp; id &gt; 0 &amp;&amp; id &lt;= MAX_INT4 ? id : null;
}

function validar(body: any): string | null {
  if (typeof body?.nome !== 'string' || !body.nome.trim()) return 'Informe o nome';
  if (typeof body.preco !== 'number' || !Number.isFinite(body.preco) || body.preco &lt; 0) return 'Preço inválido';
  if (typeof body.estoque !== 'number' || !Number.isInteger(body.estoque) || body.estoque &lt; 0 || body.estoque &gt; MAX_INT4) {
    return 'Estoque inválido';
  }
  if (body.imagemUrl !== undefined &amp;&amp; body.imagemUrl !== null &amp;&amp; typeof body.imagemUrl !== 'string') {
    return 'URL da imagem inválida';
  }
  return null;
}

// GET /api/produtos (público)
produtosRouter.get('/', async (_req, res) =&gt; {
  const { rows } = await pool.query(\`select \${CAMPOS} from produtos order by id\`);
  res.json(rows);
});

// GET /api/produtos/:id (público)
produtosRouter.get('/:id', async (req, res) =&gt; {
  const id = lerIdPositivo(req.params.id);
  if (id === null) { res.status(400).json({ erro: 'ID inválido' }); return; }

  const { rows } = await pool.query(\`select \${CAMPOS} from produtos where id = $1\`, [id]);
  if (!rows[0]) { res.status(404).json({ erro: 'Produto não encontrado' }); return; }
  res.json(rows[0]);
});

// POST /api/produtos (só admin)
produtosRouter.post('/', autenticar, somenteAdmin, async (req, res) =&gt; {
  const erro = validar(req.body);
  if (erro) { res.status(400).json({ erro }); return; }

  const nome = req.body.nome.trim();
  const { preco, estoque } = req.body;
  const imagemUrl = typeof req.body.imagemUrl === 'string' ? req.body.imagemUrl.trim() : '';

  const { rows } = await pool.query(
    \`insert into produtos (nome, preco, imagem_url, estoque) values ($1, $2, $3, $4) returning \${CAMPOS}\`,
    [nome, preco, imagemUrl, estoque],
  );
  res.status(201).json(rows[0]);
});

// PUT /api/produtos/:id (só admin)
produtosRouter.put('/:id', autenticar, somenteAdmin, async (req, res) =&gt; {
  const id = lerIdPositivo(req.params.id);
  if (id === null) { res.status(400).json({ erro: 'ID inválido' }); return; }
  const erro = validar(req.body);
  if (erro) { res.status(400).json({ erro }); return; }

  const nome = req.body.nome.trim();
  const { preco, estoque } = req.body;
  const imagemUrl = typeof req.body.imagemUrl === 'string' ? req.body.imagemUrl.trim() : '';
  const { rows } = await pool.query(
    \`update produtos set nome = $1, preco = $2, imagem_url = $3, estoque = $4 where id = $5 returning \${CAMPOS}\`,
    [nome, preco, imagemUrl, estoque, id],
  );
  if (!rows[0]) { res.status(404).json({ erro: 'Produto não encontrado' }); return; }
  res.json(rows[0]);
});

// DELETE /api/produtos/:id (só admin)
produtosRouter.delete('/:id', autenticar, somenteAdmin, async (req, res) =&gt; {
  const id = lerIdPositivo(req.params.id);
  if (id === null) { res.status(400).json({ erro: 'ID inválido' }); return; }

  try {
    const resultado = await pool.query('delete from produtos where id = $1', [id]);
    if (!resultado.rowCount) { res.status(404).json({ erro: 'Produto não encontrado' }); return; }
    res.status(204).send();
  } catch (erro: any) {
    // 23503 = violação de chave estrangeira (produto já aparece em itens_pedido)
    if (erro.code === '23503') {
      res.status(409).json({ erro: 'Este produto já foi vendido e não pode ser excluído. Zere o estoque.' });
      return;
    }
    throw erro;
  }
});</code></pre>

        <h2>3. Arquivo <code>pedidos.routes.ts</code> (Transação ACID + <code>json_agg</code>)</h2>
        <div class="file-banner">
          <span class="file-banner-path">backend/src/routes/pedidos.routes.ts</span>
          <span class="file-banner-role">Transação PostgreSQL + Histórico em 1 Query</span>
        </div>

        <ol class="step-list">
          <li><strong>Validar e consolidar antes do banco:</strong> rejeita carrinho vazio, IDs/quantidades inválidas e soma quantidades de IDs repetidos em um <code>Map&lt;produtoId, qtdTotal&gt;</code> sem desperdiçar conexão do pool.</li>
          <li><strong>Abrir transação na conexão dedicada:</strong> <code>const client = await pool.connect()</code> + <code>BEGIN</code>.</li>
          <li><strong>Travar linhas com <code>FOR UPDATE</code>:</strong> <code>ORDER BY id FOR UPDATE</code> impede que duas compras simultâneas vendam o mesmo último item em estoque (e ordena por <code>id</code> para evitar deadlock).</li>
          <li><strong>Calcular total em centavos:</strong> <code>Math.round(parseFloat(p.preco) * 100) * qtd</code> evita erro de ponto flutuante (<code>0.1 + 0.2</code>).</li>
          <li><strong>Gravar tudo e dar <code>COMMIT</code>:</strong> insere <code>pedidos</code>, insere <code>itens_pedido</code> com o preço congelado, reduz <code>produtos.estoque</code>, confirma e libera o <code>client.release()</code> no <code>finally</code>.</li>
        </ol>

        <pre><code data-lang="ts" data-file="backend/src/routes/pedidos.routes.ts">import { Router } from 'express';
import { pool } from '../db';
import { autenticar } from '../middlewares/auth';

export const pedidosRouter = Router();

type ProdutoDoBanco = { id: number; nome: string; preco: string; estoque: number };

// POST /api/pedidos -&gt; Cria o pedido do usuário logado
pedidosRouter.post('/', autenticar, async (req, res) =&gt; {
  const usuarioId: number = res.locals.usuario.id;
  const itens = req.body?.itens;

  if (!Array.isArray(itens) || itens.length === 0) {
    res.status(400).json({ erro: 'Envie ao menos um item no pedido' });
    return;
  }

  // Junta itens repetidos: produtoId -&gt; quantidade total
  const MAX_INT4 = 2_147_483_647;
  const qtdPorProduto = new Map&lt;number, number&gt;();
  for (const item of itens) {
    const produtoId = typeof item?.produtoId === 'boolean' ? NaN : Number(item?.produtoId);
    const quantidade = typeof item?.quantidade === 'boolean' ? NaN : Number(item?.quantidade);
    if (!Number.isInteger(produtoId) || produtoId &lt;= 0 || produtoId &gt; MAX_INT4 ||
        !Number.isInteger(quantidade) || quantidade &lt;= 0 || quantidade &gt; MAX_INT4) {
      res.status(400).json({ erro: 'Item inválido: produtoId e quantidade devem ser inteiros positivos' });
      return;
    }
    const totalItem = (qtdPorProduto.get(produtoId) ?? 0) + quantidade;
    if (totalItem &gt; MAX_INT4) {
      res.status(400).json({ erro: 'Quantidade total do item excede o limite permitido' });
      return;
    }
    qtdPorProduto.set(produtoId, totalItem);
  }
  const ids = [...qtdPorProduto.keys()];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Trava as linhas dos produtos envolvidos até COMMIT/ROLLBACK
    const { rows: produtos } = await client.query&lt;ProdutoDoBanco&gt;(
      'SELECT id, nome, preco, estoque FROM produtos WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
      [ids],
    );

    if (produtos.length !== ids.length) {
      const encontrados = produtos.map((p) =&gt; p.id);
      const faltando = ids.find((id) =&gt; !encontrados.includes(id));
      await client.query('ROLLBACK');
      res.status(404).json({ erro: 'Produto não encontrado', produtoId: faltando });
      return;
    }

    let totalCentavos = 0;
    for (const p of produtos) {
      const qtd = qtdPorProduto.get(p.id)!;
      if (p.estoque &lt; qtd) {
        await client.query('ROLLBACK');
        res.status(409).json({ erro: \`Estoque insuficiente de \${p.nome}\`, produtoId: p.id, disponivel: p.estoque });
        return;
      }
      totalCentavos += Math.round(parseFloat(p.preco) * 100) * qtd;
    }
    const total = totalCentavos / 100;

    const { rows: [pedido] } = await client.query&lt;{ id: number; status: string; criado_em: Date }&gt;(
      'INSERT INTO pedidos (usuario_id, total) VALUES ($1, $2) RETURNING id, status, criado_em',
      [usuarioId, total],
    );

    for (const p of produtos) {
      const qtd = qtdPorProduto.get(p.id)!;
      await client.query(
        'INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario) VALUES ($1, $2, $3, $4)',
        [pedido.id, p.id, qtd, p.preco],
      );
      await client.query('UPDATE produtos SET estoque = estoque - $1 WHERE id = $2', [qtd, p.id]);
    }

    await client.query('COMMIT');
    res.status(201).json({ id: pedido.id, total, status: pedido.status, criadoEm: pedido.criado_em });
  } catch (erro) {
    await client.query('ROLLBACK').catch(() =&gt; {});
    throw erro;
  } finally {
    client.release();
  }
});

// GET /api/pedidos/meus -&gt; histórico do usuário logado com itens já agrupados em JSON
const SQL_MEUS_PEDIDOS = \`
  SELECT p.id, p.total::float AS total, p.status, p.criado_em AS "criadoEm",
         json_agg(json_build_object(
           'produtoId', i.produto_id, 'nome', pr.nome, 'imagemUrl', pr.imagem_url,
           'quantidade', i.quantidade, 'precoUnitario', i.preco_unitario::float
         ) ORDER BY i.id) AS itens
  FROM pedidos p
  JOIN itens_pedido i ON i.pedido_id = p.id
  JOIN produtos pr ON pr.id = i.produto_id
  WHERE p.usuario_id = $1
  GROUP BY p.id
  ORDER BY p.criado_em DESC, p.id DESC
\`;

pedidosRouter.get('/meus', autenticar, async (_req, res) =&gt; {
  const { rows } = await pool.query(SQL_MEUS_PEDIDOS, [res.locals.usuario.id]);
  res.json(rows);
});</code></pre>
      `,
    },

    /* ----------------------------------------------------------------------
       PÁGINA: BANCO DE DADOS (POSTGRESQL / NEON)
       ---------------------------------------------------------------------- */
    {
      id: 'banco-de-dados',
      group: 'database',
      shortTitle: 'PostgreSQL, schema & seed',
      title: 'Banco de Dados: PostgreSQL (Neon), schema.sql e seed.sql',
      readTime: '5 min de leitura',
      keywords: 'banco de dados postgresql neon schema.sql seed.sql usuarios produtos pedidos itens_pedido fk pk restrict cascade indices',
      lead: 'Diagrama ER, explicação de cada tabela e coluna, regras de integridade no SQL e os scripts completos schema.sql e seed.sql.',
      html: `
        <div class="tldr-box">
          <p class="tldr-title">⚡ Em 30 segundos</p>
          <ul>
            <li>Banco relacional <strong>PostgreSQL no Neon</strong> com <strong>4 tabelas</strong>: <code>usuarios</code>, <code>produtos</code>, <code>pedidos</code> e <code>itens_pedido</code>.</li>
            <li>Integridade garantida no próprio banco: <code>CHECK (preco &gt;= 0)</code>, <code>CHECK (estoque &gt;= 0)</code>, <code>UNIQUE (email)</code>, <code>ON DELETE RESTRICT</code> e <code>ON DELETE CASCADE</code>.</li>
            <li><code>seed.sql</code> cadastra as 6 plantas iniciais de forma idempotente (pode rodar várias vezes sem duplicar).</li>
          </ul>
        </div>

        <h2>Diagrama Entidade-Relacionamento (ER)</h2>
        <div class="diagram-card">
          <svg class="diagram-svg" viewBox="0 0 760 320" width="760" height="320" role="img" aria-label="Diagrama ER das 4 tabelas da PlantBox">
            <rect x="16" y="20" width="210" height="150" rx="10" fill="var(--bg)" stroke="#7c3aed" stroke-width="1.6"/>
            <rect x="16" y="20" width="210" height="30" rx="10" fill="rgba(124,58,237,0.16)"/>
            <text x="121" y="40" text-anchor="middle" font-size="12.5" font-weight="800" fill="#7c3aed">USUARIOS</text>
            <text x="28" y="70" font-size="11.5" font-family="monospace" fill="currentColor">PK  id (SERIAL)</text>
            <text x="28" y="88" font-size="11.5" font-family="monospace" fill="currentColor">    nome (VARCHAR 120)</text>
            <text x="28" y="106" font-size="11.5" font-family="monospace" fill="currentColor">UK  email (VARCHAR 180)</text>
            <text x="28" y="124" font-size="11.5" font-family="monospace" fill="currentColor">    senha_hash (TEXT)</text>
            <text x="28" y="142" font-size="11.5" font-family="monospace" fill="currentColor">    role ('cliente'|'admin')</text>
            <text x="28" y="160" font-size="11.5" font-family="monospace" fill="#64748b">    criado_em (TIMESTAMPTZ)</text>

            <rect x="280" y="20" width="215" height="132" rx="10" fill="var(--bg)" stroke="#0284c7" stroke-width="1.6"/>
            <rect x="280" y="20" width="215" height="30" rx="10" fill="rgba(2,132,199,0.15)"/>
            <text x="387" y="40" text-anchor="middle" font-size="12.5" font-weight="800" fill="#0284c7">PEDIDOS</text>
            <text x="292" y="70" font-size="11.5" font-family="monospace" fill="currentColor">PK  id (SERIAL)</text>
            <text x="292" y="88" font-size="11.5" font-family="monospace" fill="#7c3aed">FK  usuario_id → usuarios</text>
            <text x="292" y="106" font-size="11.5" font-family="monospace" fill="currentColor">    total (NUMERIC 10,2)</text>
            <text x="292" y="124" font-size="11.5" font-family="monospace" fill="currentColor">    status ('FINALIZADO')</text>
            <text x="292" y="142" font-size="11.5" font-family="monospace" fill="#64748b">    criado_em (TIMESTAMPTZ)</text>

            <rect x="280" y="188" width="225" height="120" rx="10" fill="var(--bg)" stroke="#10b981" stroke-width="1.6"/>
            <rect x="280" y="188" width="225" height="30" rx="10" fill="rgba(16,185,129,0.16)"/>
            <text x="392" y="208" text-anchor="middle" font-size="12.5" font-weight="800" fill="#059669">ITENS_PEDIDO</text>
            <text x="292" y="236" font-size="11.5" font-family="monospace" fill="currentColor">PK  id (SERIAL)</text>
            <text x="292" y="254" font-size="11.5" font-family="monospace" fill="#0284c7">FK  pedido_id → pedidos</text>
            <text x="292" y="272" font-size="11.5" font-family="monospace" fill="#d97706">FK  produto_id → produtos</text>
            <text x="292" y="290" font-size="11.5" font-family="monospace" fill="currentColor">    quantidade · preco_unit</text>

            <rect x="546" y="156" width="200" height="150" rx="10" fill="var(--bg)" stroke="#d97706" stroke-width="1.6"/>
            <rect x="546" y="156" width="200" height="30" rx="10" fill="rgba(217,119,6,0.15)"/>
            <text x="646" y="176" text-anchor="middle" font-size="12.5" font-weight="800" fill="#d97706">PRODUTOS</text>
            <text x="558" y="206" font-size="11.5" font-family="monospace" fill="currentColor">PK  id (SERIAL)</text>
            <text x="558" y="224" font-size="11.5" font-family="monospace" fill="currentColor">    nome (VARCHAR 150)</text>
            <text x="558" y="242" font-size="11.5" font-family="monospace" fill="currentColor">    preco (NUMERIC 10,2)</text>
            <text x="558" y="260" font-size="11.5" font-family="monospace" fill="currentColor">    imagem_url (TEXT)</text>
            <text x="558" y="278" font-size="11.5" font-family="monospace" fill="currentColor">    estoque (INTEGER &gt;=0)</text>
            <text x="558" y="296" font-size="11.5" font-family="monospace" fill="#64748b">    criado_em (TIMESTAMPTZ)</text>

            <line x1="226" y1="86" x2="280" y2="86" stroke="#7c3aed" stroke-width="2"/>
            <text x="253" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7c3aed">1 : N</text>
            <line x1="387" y1="152" x2="387" y2="188" stroke="#0284c7" stroke-width="2"/>
            <text x="412" y="174" font-size="10.5" font-weight="700" fill="#0284c7">1 : N</text>
            <line x1="546" y1="266" x2="505" y2="266" stroke="#d97706" stroke-width="2"/>
            <text x="526" y="256" text-anchor="middle" font-size="10.5" font-weight="700" fill="#d97706">1 : N</text>
          </svg>
          <p class="diagram-caption"><code>ITENS_PEDIDO</code> resolve o relacionamento N:N entre <code>PEDIDOS</code> e <code>PRODUTOS</code> e guarda o <code>preco_unitario</code> congelado da venda.</p>
        </div>

        <h2>Decisões de Modelagem</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Decisão</th>
                <th>Motivo técnico</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Cliente e Admin em <code>usuarios</code></strong></td>
                <td>A coluna <code>role</code> (<code>CHECK (role IN ('cliente', 'admin'))</code>) evita duplicar login/cadastro. Todo usuário novo nasce como <code>cliente</code>.</td>
              </tr>
              <tr>
                <td><strong><code>preco_unitario</code> em <code>itens_pedido</code></strong></td>
                <td>Congela o preço da época da compra: alterar o preço de uma planta hoje nunca muda o histórico de vendas antigas.</td>
              </tr>
              <tr>
                <td><strong><code>ON DELETE RESTRICT</code></strong></td>
                <td>Em <code>usuario_id</code> e <code>produto_id</code>: protege o histórico impedindo excluir produto já vendido (gera erro <code>23503</code> → HTTP <code>409</code>).</td>
              </tr>
              <tr>
                <td><strong><code>ON DELETE CASCADE</code></strong></td>
                <td>Em <code>pedido_id</code>: se um pedido for apagado diretamente no banco, seus itens são removidos juntos sem deixar órfãos.</td>
              </tr>
              <tr>
                <td><strong>Índices dedicados</strong></td>
                <td><code>idx_pedidos_usuario_id (usuario_id, criado_em DESC)</code> acelera diretamente a tela <strong>Meus Pedidos</strong>.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h2>1. Arquivo <code>database/schema.sql</code> (Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">database/schema.sql</span>
          <span class="file-banner-role">DDL — Tabelas, Restrições e Índices</span>
        </div>

        <pre><code data-lang="sql" data-file="database/schema.sql">CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'cliente' CHECK (role IN ('cliente', 'admin')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS produtos (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(150) NOT NULL,
  preco NUMERIC(10, 2) NOT NULL CHECK (preco &gt;= 0),
  imagem_url TEXT NOT NULL DEFAULT '',
  estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque &gt;= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pedidos (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  total NUMERIC(10, 2) NOT NULL CHECK (total &gt;= 0),
  status VARCHAR(30) NOT NULL DEFAULT 'FINALIZADO',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS itens_pedido (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
  quantidade INTEGER NOT NULL CHECK (quantidade &gt; 0),
  preco_unitario NUMERIC(10, 2) NOT NULL CHECK (preco_unitario &gt;= 0)
);

CREATE INDEX IF NOT EXISTS idx_pedidos_usuario_id
  ON pedidos (usuario_id, criado_em DESC);

CREATE INDEX IF NOT EXISTS idx_itens_pedido_pedido_id
  ON itens_pedido (pedido_id);</code></pre>

        <h2>2. Arquivo <code>database/seed.sql</code> (Completo)</h2>
        <div class="file-banner">
          <span class="file-banner-path">database/seed.sql</span>
          <span class="file-banner-role">Carga Inicial Idempotente (6 Plantas)</span>
        </div>

        <pre><code data-lang="sql" data-file="database/seed.sql">INSERT INTO produtos (nome, preco, imagem_url, estoque)
SELECT v.nome, v.preco, v.imagem_url, v.estoque
FROM (
  VALUES
    ('Samambaia', 29.90, 'https://placehold.co/300x200?text=Samambaia', 12),
    ('Suculenta', 14.90, 'https://placehold.co/300x200?text=Suculenta', 30),
    ('Jiboia', 24.90, 'https://placehold.co/300x200?text=Jiboia', 8),
    ('Orquídea', 69.90, 'https://placehold.co/300x200?text=Orquidea', 5),
    ('Cacto', 19.90, 'https://placehold.co/300x200?text=Cacto', 20),
    ('Espada-de-São-Jorge', 39.90, 'https://placehold.co/300x200?text=Espada', 15)
) AS v(nome, preco, imagem_url, estoque)
WHERE NOT EXISTS (
  SELECT 1 FROM produtos p WHERE p.nome = v.nome
);

-- Depois de cadastrar um usuário em /login, promova-o para admin rodando:
-- UPDATE usuarios SET role = 'admin' WHERE email = 'seu-email@exemplo.com';</code></pre>
      `,
    }
  );
})();
