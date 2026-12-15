// Valida IDs, preços e estoques antes de enviá-los ao PostgreSQL, respeitando a faixa das colunas INTEGER e NUMERIC(10, 2).
export const MAX_INT4 = 2_147_483_647;
export const MAX_CENTAVOS = 9_999_999_999;

/** Identifica estoque inteiro não negativo dentro do limite da coluna INTEGER. */
export function estoqueValido(valor: unknown): valor is number {
    return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= MAX_INT4;
}

/** Converte o parâmetro textual da rota em um ID inteiro positivo compatível com a coluna do banco. */
export function lerIdPositivo(valor: unknown): number | null {
    if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null;
    const id = Number(valor);
    return Number.isSafeInteger(id) && id > 0 && id <= MAX_INT4 ? id : null;
}

/** Aceita preço não negativo dentro da faixa do banco, com precisão de centavos. */
export function precoValido(valor: unknown): valor is number {
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) return false;
    // A comparação com o valor convertido de volta em reais detecta frações de centavo.
    const centavos = Math.round(valor * 100);
    return centavos <= MAX_CENTAVOS && valor === centavos / 100;
}
