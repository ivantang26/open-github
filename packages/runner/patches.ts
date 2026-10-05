import type { TaskKind } from '../domain/types';

const types = `export interface Ticket {\n  id: string;\n  title: string;\n  status: string;\n}\n\n`;
const escape = `function escapeCell(value: string): string {\n  return /[",\\r\\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;\n}\n\n`;
export const patches: Record<TaskKind, Record<string, string>> = {
  'csv-escaping': { 'src/export.ts': types + escape + `export function exportTickets(tickets: Ticket[]): string {\n  return tickets.map(ticket => [ticket.id, ticket.title, ticket.status].map(escapeCell).join(',')).join('\\n');\n}\n` },
  'csv-header': { 'src/export.ts': types + `export function exportTickets(tickets: Ticket[], options: { includeHeader?: boolean } = {}): string {\n  const rows = tickets.map(ticket => [ticket.id, ticket.title, ticket.status].join(','));\n  return [...(options.includeHeader ? ['id,title,status'] : []), ...rows].join('\\n');\n}\n` },
  'empty-state': { 'src/empty-state.ts': `export function emptyState(ticketCount: number): string {\n  return ticketCount === 0 ? 'Your board is a blank canvas. Create your first ticket to get started.' : '';\n}\n` },
};
export const resolvedCSV = types + escape + `export function exportTickets(tickets: Ticket[], options: { includeHeader?: boolean } = {}): string {\n  const rows = tickets.map(ticket => [ticket.id, ticket.title, ticket.status].map(escapeCell).join(','));\n  return [...(options.includeHeader ? ['id,title,status'] : []), ...rows].join('\\n');\n}\n`;
