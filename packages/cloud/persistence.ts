import type { MeshState } from '../domain/types';
import { digest } from '../domain/guards';
// Each value is below the storage value limit; manifest and all parts commit atomically.
const chunkBytes = 60000, maxBytes = 8 * 1024 * 1024;
export interface ChunkTransaction { get<T>(key: string): Promise<T | undefined>; put<T>(key: string, value: T): Promise<void>; delete(key: string): Promise<boolean> }
export interface ChunkStorage { transaction<T>(closure: (transaction: ChunkTransaction) => Promise<T>): Promise<T> }
type Manifest = { version: 1; count: number; digest: string };
function validKey(key: string) { if (!/^[a-z][\w:-]{0,100}$/.test(key)) throw new Error('Invalid state key.'); }
function validManifest(manifest: Manifest) {
  if (manifest.version !== 1 || !Number.isInteger(manifest.count) || manifest.count < 1 || manifest.count > Math.ceil(maxBytes / chunkBytes)) throw new Error('Invalid coordinator state manifest.');
}
export const loadMeshState = (storage: ChunkStorage) => loadChunked<MeshState>(storage, 'mesh');
export const saveMeshState = (storage: ChunkStorage, state: MeshState) => saveChunked(storage, 'mesh', state);
export async function loadChunked<T>(storage: ChunkStorage, key: string): Promise<T | undefined> {
  validKey(key);
  return storage.transaction(async tx => {
    const manifest = await tx.get<Manifest>(`${key}:manifest`);
    if (!manifest) return tx.get<T>(key); // Original single-record format migrates on save.
    validManifest(manifest);
    const chunks: Uint8Array[] = [];
    for (let i = 0; i < manifest.count; i++) {
      const part = await tx.get<Uint8Array>(`${key}:part:${i}`);
      if (!(part instanceof Uint8Array) || part.byteLength > chunkBytes) throw new Error('Coordinator state chunk is missing or invalid.');
      chunks.push(part);
    }
    const length = chunks.reduce((n, c) => n + c.length, 0);
    if (length > maxBytes) throw new Error('Coordinator state exceeds the bounded 8 MB project limit.');
    const bytes = new Uint8Array(length); let offset = 0;
    for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (digest(text) !== manifest.digest) throw new Error('Coordinator state digest mismatch.');
    return JSON.parse(text) as T;
  });
}
export async function saveChunked(storage: ChunkStorage, key: string, state: unknown) {
  validKey(key);
  const text = JSON.stringify(state);
  if (typeof text !== 'string') throw new Error('Serializable state is required.');
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > maxBytes) throw new Error('Coordinator state exceeds the bounded 8 MB project limit. Export and create a new project.');
  const count = Math.ceil(bytes.length / chunkBytes);
  await storage.transaction(async tx => {
    const previous = await tx.get<Manifest>(`${key}:manifest`); if (previous) validManifest(previous);
    for (let i = 0; i < count; i++) await tx.put(`${key}:part:${i}`, bytes.slice(i * chunkBytes, (i + 1) * chunkBytes));
    for (let i = count; i < (previous?.count || 0); i++) await tx.delete(`${key}:part:${i}`);
    await tx.put(`${key}:manifest`, { version: 1, count, digest: digest(text) } satisfies Manifest);
    await tx.delete(key);
  });
}
