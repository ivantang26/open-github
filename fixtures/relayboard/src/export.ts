export interface Ticket {
  id: string;
  title: string;
  status: string;
}

export function exportTickets(tickets: Ticket[]): string {
  return tickets.map(ticket => [ticket.id, ticket.title, ticket.status].join(',')).join('\n');
}
