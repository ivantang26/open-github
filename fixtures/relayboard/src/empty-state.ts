export function emptyState(ticketCount: number): string {
  return ticketCount === 0 ? 'No tickets.' : '';
}
