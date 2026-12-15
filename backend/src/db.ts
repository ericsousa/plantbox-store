// Pool do PostgreSQL compartilhado pelas rotas em cada instância da API.
// pool.query gerencia a conexão para uma consulta. Uma transação usa pool.connect e libera o cliente no finally.
import { attachDatabasePool } from '@vercel/functions/db-connections';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    console.warn('[DB] DATABASE_URL não está definida.');
}

export const pool = new Pool({
    connectionString,
    // O pg lê sslmode da URL. Para Neon, use verify-full; para banco local, disable.
    enableChannelBinding: true,
    // Limita as conexões por instância e define tempos para conexões ociosas ou indisponíveis.
    max: 5,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 5000,
});

// O pg descarta a conexão ociosa que falhou. O listener evita a queda do processo.
pool.on('error', (erro) => {
    const codigo = 'code' in erro ? erro.code : undefined;
    console.error('[DB] Conexão ociosa encerrada.', codigo ?? 'sem código');
});

if (process.env.VERCEL) {
    // Permite que as conexões ociosas sejam fechadas antes da suspensão da função.
    attachDatabasePool(pool);
}
