// Limites das colunas INTEGER e NUMERIC(10, 2) do PostgreSQL.
export const MAX_INT4 = 2_147_483_647;
export const MAX_CENTAVOS = 9_999_999_999;

export function estoqueValido(valor: unknown): valor is number {
    return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= MAX_INT4;
}

// O preço pode ser zero. Recusamos frações de centavo em vez de arredondar
// silenciosamente o valor informado no formulário.
export function precoValido(valor: unknown): valor is number {
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) return false;
    const centavos = Math.round(valor * 100);
    return centavos <= MAX_CENTAVOS && valor === centavos / 100;
}
