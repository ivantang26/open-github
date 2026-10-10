// Compatibility profile for the original RelayBoard demonstration.
export type LegacyCase = { name: string; module: string; method: string; args: unknown[]; expected?: string; contains?: string };
export function relayboardCases(kinds: string[], nonce: string): LegacyCase[] {
  const ticket = (title: string) => [{ id: 'RB-1', title, status: 'open' }];
  const cases: LegacyCase[] = [];
  const csv = (name: string, args: unknown[], expected: string) => cases.push({ name, module: 'export', method: 'exportTickets', args, expected });
  csv('Existing column order is preserved', [ticket(nonce)], `RB-1,${nonce},open`);
  csv('No tickets returns an empty export by default', [[]], '');
  if (kinds.includes('csv-escaping')) {
    csv('Commas are enclosed in quotes', [ticket(`${nonce}, world`)], `RB-1,"${nonce}, world",open`);
    csv('Embedded quotes are escaped exactly once', [ticket(`${nonce} "hello"`)], `RB-1,"${nonce} ""hello""",open`);
    csv('Newlines remain inside a quoted field', [ticket(`${nonce}\nLine 2`)], `RB-1,"${nonce}\nLine 2",open`);
    csv('Carriage returns are escaped', [ticket(`${nonce}\rb`)], `RB-1,"${nonce}\rb",open`);
  }
  if (kinds.includes('csv-header')) {
    csv('Headers are opt-in, never implicit', [ticket(nonce), { includeHeader: false }], `RB-1,${nonce},open`);
    csv('Optional header follows the column order', [ticket(nonce), { includeHeader: true }], `id,title,status\nRB-1,${nonce},open`);
    csv('An empty export can include a header', [[], { includeHeader: true }], 'id,title,status');
  }
  if (kinds.includes('csv-escaping') && kinds.includes('csv-header')) csv('Headers and escaping compose without double escaping', [ticket(`${nonce}, "B"`), { includeHeader: true }], `id,title,status\nRB-1,"${nonce}, ""B""",open`);
  if (kinds.includes('empty-state')) {
    cases.push({ name: 'Empty board offers a concrete next action', module: 'empty-state', method: 'emptyState', args: [0], contains: 'create your first ticket' });
    cases.push({ name: 'Non-empty boards do not show the empty state', module: 'empty-state', method: 'emptyState', args: [1], expected: '' });
  }
  return cases;
}
