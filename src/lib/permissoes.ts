// Regras de acesso usadas pelas telas (o banco continua aplicando as próprias regras de acesso).

export interface PerfilAcesso { perfil: string; pode_configurar?: boolean | null }

/** Usuários, Configurações e Auditoria: administrador ou quem tem "Acesso às Configurações". */
export function podeConfigurar(u: PerfilAcesso | null | undefined): boolean {
  return Boolean(u && (u.perfil === "admin" || u.pode_configurar));
}
