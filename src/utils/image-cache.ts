import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import { getImageRequestHeaders, imageUrl, type WikimediaThumbWidth } from "@/services/api";

const MAX_CONCURRENCY = 3;
const RETRY_DELAY_MS = 900;
const CACHE_DIR_NAME = "kaggri-img-cache";

const resolvedMemoryCache = new Map<string, string>();
const inFlightDownloads = new Map<string, Promise<string | null>>();

let activeDownloads = 0;
const pendingQueue: Array<() => void> = [];
let cacheDirReady = false;

function isLocalOrInlineUri(uri: string): boolean {
  return (
    uri.startsWith("file://") ||
    uri.startsWith("content://") ||
    uri.startsWith("data:") ||
    uri.startsWith("asset://")
  );
}

function hashUrl(input: string): string {
  // Dual 32-bit FNV-1a hashes to produce a collision-resistant 16-hex filename
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

function inferExtension(url: string): string {
  const clean = url.split("?")[0]?.split("#")[0] ?? "";
  const match = clean.match(/\.(jpe?g|png|webp|gif)$/i);
  if (!match) return "img";
  const ext = match[1].toLowerCase();
  return ext === "jpeg" ? "jpg" : ext;
}

function getCacheDir(): Directory {
  const dir = new Directory(Paths.cache, CACHE_DIR_NAME);
  if (!cacheDirReady) {
    try {
      dir.create({ intermediates: true, idempotent: true });
      cacheDirReady = true;
    } catch {
      // Directory may already exist or be created on next attempt
    }
  }
  return dir;
}

function runWithConcurrency<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeDownloads += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeDownloads = Math.max(0, activeDownloads - 1);
          const next = pendingQueue.shift();
          if (next) next();
        });
    };

    if (activeDownloads < MAX_CONCURRENCY) {
      start();
    } else {
      pendingQueue.push(start);
    }
  });
}

function isRetryableDownloadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /\b(429|503|502|504)\b|too many requests|rate limit/i.test(message);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeDeleteFile(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore cleanup errors
  }
}

export function normalizeRemoteImageUri(
  uri?: string | null,
  preferredWidth?: WikimediaThumbWidth
): string | null {
  if (!uri) return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;
  if (isLocalOrInlineUri(trimmed)) return trimmed;
  const normalized = imageUrl(trimmed, preferredWidth);
  return normalized || null;
}

export function getCachedImageUriSync(normalizedUri: string): string | null {
  if (!normalizedUri) return null;
  if (Platform.OS === "web" || isLocalOrInlineUri(normalizedUri)) {
    return normalizedUri;
  }
  return resolvedMemoryCache.get(normalizedUri) ?? null;
}

export function invalidateCachedImage(normalizedUri: string): void {
  const cached = resolvedMemoryCache.get(normalizedUri);
  resolvedMemoryCache.delete(normalizedUri);
  if (Platform.OS === "web" || !cached || !cached.startsWith("file://")) return;
  try {
    const file = new File(cached);
    safeDeleteFile(file);
  } catch {
    // Ignore cleanup errors
  }
}

async function downloadToCacheOnce(
  normalizedUri: string,
  targetFile: File
): Promise<string> {
  const headers = getImageRequestHeaders(normalizedUri);
  const downloaded = await File.downloadFileAsync(normalizedUri, targetFile, {
    headers,
    idempotent: true,
  });

  if (!downloaded.exists || downloaded.size <= 0) {
    safeDeleteFile(downloaded);
    throw new Error("Downloaded image file is empty");
  }

  return downloaded.uri;
}

/**
 * Downloads a remote image via `expo-file-system` (which reliably forwards custom
 * `User-Agent` headers on both Android & iOS in Expo Go) and caches it on disk.
 */
export async function resolveCachedImageUri(
  normalizedUri: string
): Promise<string | null> {
  if (!normalizedUri) return null;
  if (Platform.OS === "web" || isLocalOrInlineUri(normalizedUri)) {
    return normalizedUri;
  }

  const memHit = resolvedMemoryCache.get(normalizedUri);
  if (memHit) return memHit;

  const existingPromise = inFlightDownloads.get(normalizedUri);
  if (existingPromise) return existingPromise;

  const taskPromise = (async (): Promise<string | null> => {
    const fileName = `${hashUrl(normalizedUri)}.${inferExtension(normalizedUri)}`;
    const targetFile = new File(getCacheDir(), fileName);

    try {
      if (targetFile.exists && targetFile.size > 0) {
        resolvedMemoryCache.set(normalizedUri, targetFile.uri);
        return targetFile.uri;
      }
    } catch {
      // Proceed to download if file inspection fails
    }

    return runWithConcurrency(async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const localUri = await downloadToCacheOnce(normalizedUri, targetFile);
          resolvedMemoryCache.set(normalizedUri, localUri);
          return localUri;
        } catch (error) {
          safeDeleteFile(targetFile);
          if (attempt === 0 && isRetryableDownloadError(error)) {
            await delay(RETRY_DELAY_MS);
            continue;
          }
          return null;
        }
      }
      return null;
    });
  })().finally(() => {
    inFlightDownloads.delete(normalizedUri);
  });

  inFlightDownloads.set(normalizedUri, taskPromise);
  return taskPromise;
}
