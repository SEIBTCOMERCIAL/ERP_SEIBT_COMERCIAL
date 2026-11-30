/**
 * Conexão com o banco usada pelas regras do servidor.
 * Os tipos gerados das tabelas (src/types/database.ts) cobrem só parte do banco, e o cliente tipado
 * deixa a verificação lenta demais em consultas com muitos filtros. Por isso a conexão fica genérica
 * AQUI (um único ponto) e cada módulo declara o formato das linhas que lê.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Banco = any;
