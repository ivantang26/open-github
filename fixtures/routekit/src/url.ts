export function route(segments: string[], query: Record<string, string> = {}): string {
  const suffix = Object.entries(query).map(([key, value]) => `${key}=${value}`).join('&');
  return '/' + segments.join('/') + (suffix ? '?' + suffix : '');
}
