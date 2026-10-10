import { fixtureFilesByTemplate } from '../cloud/fixture.generated';
import { patches, resolvedCSV } from '../runner/patches';
import { relayboardCases } from '../validation/relayboard';
import { parseProfile, type ProjectProfile } from './profile';

const relayKinds = ['csv-escaping', 'csv-header', 'empty-state'];
const baseline = relayboardCases([], '$NONCE');
const individual = relayKinds.flatMap(kind => relayboardCases([kind], '$NONCE').slice(2).map(c => ({ ...c, requires: [kind] })));
const known = new Set([...baseline, ...individual].map(c => c.name));
export const relayboard = parseProfile({
  schemaVersion: 1, id: 'relayboard', version: 1, name: 'RelayBoard', description: 'A little ticket board. A better way to build it.',
  files: fixtureFilesByTemplate.relayboard,
  contract: { title: 'Better exports. A clearer board.', outcome: 'Make RelayBoard exports reliable and give new users a helpful place to start. Preserve the existing ticket format and keep all changes small, focused, and independently reviewable.',
    criteria: [{ id: 'csv-quotes', text: 'Escape commas, quotes, and line breaks in CSV fields.' }, { id: 'csv-header', text: 'Support an optional header row without changing column order.' }, { id: 'empty-state', text: 'Show a helpful next action when the ticket board is empty.' }],
    allowedPaths: ['src/export.ts', 'src/empty-state.ts'], forbiddenPaths: ['package.json', 'tests/', '.github/'] },
  tasks: [
    { kind: 'csv-escaping', title: 'Make every CSV field safe', description: 'Escape commas, embedded quotes, and line breaks. Preserve the existing export shape.', paths: ['src/export.ts'], criteria: ['csv-quotes'], patch: patches['csv-escaping'], intent: 'Fixture plan: escape raw CSV cells exactly once. Header behavior is a separate intention.' },
    { kind: 'csv-header', title: 'Add an optional header row', description: 'Let callers opt into CSV headers while preserving the id, title, status column order.', paths: ['src/export.ts'], criteria: ['csv-header'], patch: patches['csv-header'], intent: 'Fixture plan: add an opt-in header without changing column order. Escaping is a separate intention.' },
    { kind: 'empty-state', title: 'Give empty boards a starting point', description: 'Replace the blank-board message with a clear invitation to create a first ticket.', paths: ['src/empty-state.ts'], criteria: ['empty-state'], patch: patches['empty-state'], intent: 'Fixture plan: give an empty board a concrete next action. This does not touch CSV behavior.' },
  ],
  checks: [...baseline.map(c => ({ ...c, requires: [] })), ...individual,
    ...relayboardCases(relayKinds, '$NONCE').filter(c => !known.has(c.name)).map(c => ({ ...c, requires: ['csv-escaping', 'csv-header'] }))],
  fixtureResolution: { label: 'CSV fixture resolution', requires: ['csv-escaping', 'csv-header'], files: { 'src/export.ts': resolvedCSV } },
});
const urlSource = (encodeSegments: boolean, stableQuery: boolean) => `export function route(segments: string[], query: Record<string, string> = {}): string {\n  const suffix = Object.entries(query)${stableQuery ? '.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)' : ''}.map(([key, value]) => \`${stableQuery ? '${encodeURIComponent(key)}=${encodeURIComponent(value)}' : '${key}=${value}'}\`).join('&');\n  return '/' + segments${encodeSegments ? '.map(segment => encodeURIComponent(segment))' : ''}.join('/') + (suffix ? '?' + suffix : '');\n}\n`;
export const routekit = parseProfile({
  schemaVersion: 1, id: 'routekit', version: 1, name: 'RouteKit', description: 'Small URL utilities. Independently useful changes that must compose.', files: fixtureFilesByTemplate.routekit,
  contract: { title: 'Safe paths. Stable URLs.', outcome: 'Encode individual path segments, make query ordering deterministic, and explain empty route collections without changing the existing root-path behavior.',
    criteria: [{ id: 'segments', text: 'Encode each path segment without turning embedded slashes into separators.' }, { id: 'query', text: 'Sort query keys and encode keys and values exactly once.' }, { id: 'summary', text: 'Give empty route collections a next action and use singular wording for one route.' }],
    allowedPaths: ['src/url.ts', 'src/summary.ts'], forbiddenPaths: ['package.json', 'tests/', '.github/'] },
  tasks: [
    { kind: 'safe-segments', title: 'Keep each path segment intact', description: 'Encode spaces, Unicode and embedded slashes inside individual segments. Preserve the root URL.', paths: ['src/url.ts'], criteria: ['segments'], patch: { 'src/url.ts': urlSource(true, false) }, intent: 'Fixture plan: encode path segments, not the joined path. Query ordering is a separate intention.' },
    { kind: 'stable-query', title: 'Make query strings reproducible', description: 'Sort query keys lexicographically and encode keys and values exactly once, without changing segment behavior.', paths: ['src/url.ts'], criteria: ['query'], patch: { 'src/url.ts': urlSource(false, true) }, intent: 'Fixture plan: sort query keys and encode each key/value once. Preserve independent segment handling.' },
    { kind: 'route-summary', title: 'Explain empty route collections', description: 'Invite users to add their first route when empty, use singular for one, and plural for multiple routes.', paths: ['src/summary.ts'], criteria: ['summary'], patch: { 'src/summary.ts': "export function routeSummary(count: number): string {\n  return count === 0 ? 'Add your first route' : count === 1 ? '1 route' : `${count} routes`;\n}\n" }, intent: 'Fixture plan: clarify route counts without modifying the URL builder.' },
  ],
  checks: [
    { name: 'Empty segments preserve the root URL', module: 'url', method: 'route', args: [[]], expected: '/' },
    { name: 'Ordinary paths retain their shape', module: 'url', method: 'route', args: [['$NONCE', 'item']], expected: '/$NONCE/item' },
    { name: 'Spaces inside segments are encoded', module: 'url', method: 'route', args: [['hello world']], expected: '/hello%20world', requires: ['safe-segments'] },
    { name: 'Embedded slashes stay within one segment', module: 'url', method: 'route', args: [['a/b', '$NONCE']], expected: '/a%2Fb/$NONCE', requires: ['safe-segments'] },
    { name: 'Unicode segments use UTF-8 encoding', module: 'url', method: 'route', args: [['café']], expected: '/caf%C3%A9', requires: ['safe-segments'] },
    { name: 'Query keys have deterministic ordering', module: 'url', method: 'route', args: [[], { z: 'last', a: 'first' }], expected: '/?a=first&z=last', requires: ['stable-query'] },
    { name: 'Query delimiters in data are encoded', module: 'url', method: 'route', args: [[], { q: 'a&b=c' }], expected: '/?q=a%26b%3Dc', requires: ['stable-query'] },
    { name: 'Query keys are encoded too', module: 'url', method: 'route', args: [[], { 'a b': '$NONCE' }], expected: '/?a%20b=$NONCE', requires: ['stable-query'] },
    { name: 'Encoded segments and stable query compose', module: 'url', method: 'route', args: [['a/b'], { z: 'x y', a: '$NONCE' }], expected: '/a%2Fb?a=$NONCE&z=x%20y', requires: ['safe-segments', 'stable-query'] },
    { name: 'Empty collections offer a next action', module: 'summary', method: 'routeSummary', args: [0], contains: 'add your first route', requires: ['route-summary'] },
    { name: 'One route has singular wording', module: 'summary', method: 'routeSummary', args: [1], expected: '1 route', requires: ['route-summary'] },
    { name: 'Multiple routes retain their count', module: 'summary', method: 'routeSummary', args: [5], expected: '5 routes', requires: ['route-summary'] },
  ],
  fixtureResolution: { label: 'RouteKit fixture resolution', requires: ['safe-segments', 'stable-query'], files: { 'src/url.ts': urlSource(true, true) } },
});
export const profiles: Record<string, ProjectProfile> = { relayboard, routekit };
export function getProfile(name = 'relayboard') {
  const profile = Object.hasOwn(profiles, name) ? profiles[name] : undefined;
  if (!profile) throw new Error(`Unknown reviewed project profile: ${name}`);
  return profile;
}
