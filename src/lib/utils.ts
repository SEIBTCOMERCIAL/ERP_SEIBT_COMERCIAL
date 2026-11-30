import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | null | undefined, currency: "BRL" | "USD" = "BRL"): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(value);
}

const FUSO = "America/Sao_Paulo";
const SO_DATA = /^\d{4}-\d{2}-\d{2}$/;

/** "27/11/2026". Data sem horário ("2026-11-27") é mostrada como está (não volta um dia pelo fuso);
 *  data com horário é mostrada no horário de São Paulo. */
export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  if (typeof date === "string" && SO_DATA.test(date)) return date.split("-").reverse().join("/");
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: FUSO }).format(d);
}

/** "27/11/2026 às 14:30" no horário de São Paulo. */
export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  if (typeof date === "string" && SO_DATA.test(date)) return formatDate(date);
  const d = new Date(date);
  if (isNaN(d.getTime())) return "—";
  const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: FUSO }).format(d);
  return `${formatDate(d)} às ${hora}`;
}

export function formatCNPJ(cnpj: string | null | undefined): string {
  if (!cnpj) return "—";
  const cleaned = cnpj.replace(/\D/g, "");
  if (cleaned.length !== 14) return cnpj;
  return cleaned.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}
