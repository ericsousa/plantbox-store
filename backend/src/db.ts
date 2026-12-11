// Conexão compartilhada com o PostgreSQL (Neon) usando Pool de conexões.
// Importante: crie um único Pool fora das rotas para reaproveitar conexões
// (essencial tanto em servidor local quanto em Vercel Serverless).

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    console.warn('[DB] Aviso: DATABASE_URL não está definida no .env.');
}

// Em produção/Neon (nuvem), o banco exige SSL. Em localhost, não.
const usarSsl = Boolean(connectionString && !connectionString.includes('localhost'));

export const pool = new Pool({
    connectionString,
    ssl: usarSsl ? { rejectUnauthorized: false } : false,
    // Mantém o número de conexões enxuto por instância (ideal com o Pooler do Neon)
    max: 5,
});
