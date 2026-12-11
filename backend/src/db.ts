// Conexão com o banco de dados PostgreSQL (hospedado no Neon).

import { Pool } from "pg";

// Pool = conjunto de conexões reaproveitadas com o banco
// Abrir uma conexão é lento; o pool mantém algumas abertas e as reutiliza a cada consulta
export const pool = new Pool({
    connectionString: process.env.DATABASE_URL, // endereço do banco, vindo do .env
    ssl: { rejectUnauthorized: false }, // o Neon exige conexão segura (SSL)
});
