import type { Perfil } from "@/types/database";

export interface NavItem {
  label: string;
  href: string;
  icon: string; // nome do ícone Lucide
  badge?: number;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  // undefined = visível para todos os perfis autenticados
  visibleFor?: Perfil[];
  requiresConfig?: boolean; // somente pode_configurar = true
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "INÍCIO",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
    ],
  },
  {
    label: "VENDAS",
    items: [
      { label: "Propostas", href: "/propostas", icon: "FileText" },
      { label: "Clientes", href: "/clientes", icon: "Building2" },
      { label: "Agenda", href: "/agenda", icon: "CalendarDays" },
      { label: "Leads", href: "/leads", icon: "UserPlus" },
    ],
  },
  {
    label: "CATÁLOGO",
    items: [
      { label: "Produtos",          href: "/produtos",                    icon: "Package" },
      { label: "Catálogo (Imprimir)", href: "/catalogo",                  icon: "BookOpen" },
      { label: "Reajuste",           href: "/reajuste",                    icon: "Tag" },
      { label: "Proposta Peças",    href: "/propostas/pecas/nova",        icon: "Wrench" },
      { label: "Proposta Máquina",  href: "/propostas/maquinas/nova",     icon: "Settings" },
    ],
  },
  {
    label: "GESTÃO",
    visibleFor: ["admin"],
    items: [
      { label: "Pedidos DEZ",     href: "/pedidos/reconciliar", icon: "ClipboardCheck" },
      { label: "Metas",           href: "/metas",               icon: "Target" },
      { label: "Relatórios",      href: "/relatorios",          icon: "BarChart3" },
      { label: "Representantes",  href: "/representantes",      icon: "UserCheck" },
      { label: "Frete",           href: "/frete",               icon: "Truck" },
    ],
  },
  {
    label: "ENGENHARIA",
    visibleFor: ["admin", "engenharia"],
    items: [
      { label: "Precificação",  href: "/precificacao", icon: "Zap" },
    ],
  },
  {
    label: "SISTEMA",
    visibleFor: ["admin"],
    requiresConfig: true,
    items: [
      { label: "Usuários", href: "/usuarios", icon: "Users" },
      { label: "Configurações", href: "/configuracoes", icon: "Settings" },
      { label: "Auditoria", href: "/auditoria", icon: "Shield" },
    ],
  },
];

export interface UsuarioMenu { perfil: Perfil; pode_configurar: boolean; paginas_visiveis?: string[] | null }

/** Grupos e itens do menu que o usuário vê: perfil do grupo, "Acesso às Configurações" e páginas escolhidas no cadastro
 *  (lista vazia = padrão do perfil). */
export function gruposVisiveis(usuario: UsuarioMenu, grupos: NavGroup[] = NAV_GROUPS): NavGroup[] {
  const pv = usuario.paginas_visiveis ?? [];
  return grupos
    .filter((group) => {
      if (group.requiresConfig && !usuario.pode_configurar) return false;
      if (group.visibleFor && !group.visibleFor.includes(usuario.perfil)) return false;
      if (pv.length > 0) return group.items.some((item) => pv.includes(item.href));
      return true;
    })
    .map((group) => ({
      ...group,
      items: pv.length > 0 ? group.items.filter((item) => pv.includes(item.href)) : group.items,
    }));
}
