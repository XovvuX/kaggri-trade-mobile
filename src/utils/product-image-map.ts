import { useEffect, useState } from "react";
import {
  api,
  imageUrl,
  query,
  resolveProductImageUrl,
  type KaggriPage,
  type KaggriPublicProduct,
  type KaggriVendorProduct,
} from "@/services/api";

const productImageMap = new Map<string, string>();
const listeners = new Set<() => void>();

let publicCatalogLoaded = false;
let publicCatalogPromise: Promise<void> | null = null;
let vendorCatalogLoaded = false;
let vendorCatalogPromise: Promise<void> | null = null;

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function registerProductImage(
  productId?: string | null,
  uri?: string | null
): void {
  if (!productId || !uri) return;
  const resolved = imageUrl(uri);
  if (!resolved) return;
  if (productImageMap.get(productId) === resolved) return;
  productImageMap.set(productId, resolved);
  notifyListeners();
}

export function registerProductImages(
  entries: Array<{ productId?: string | null; imageUrl?: string | null }>
): void {
  let changed = false;
  for (const entry of entries) {
    if (!entry.productId || !entry.imageUrl) continue;
    const resolved = imageUrl(entry.imageUrl);
    if (!resolved) continue;
    if (productImageMap.get(entry.productId) !== resolved) {
      productImageMap.set(entry.productId, resolved);
      changed = true;
    }
  }
  if (changed) {
    notifyListeners();
  }
}

export function getProductImageUrl(
  productId?: string | null
): string | undefined {
  if (!productId) return undefined;
  return productImageMap.get(productId);
}

function extractPublicMainImage(p: KaggriPublicProduct): string | undefined {
  const images = p.images || [];
  const mainImg = images.find((img) => img.isMain) || images[0];
  return resolveProductImageUrl(p.id, mainImg);
}

function extractVendorMainImage(p: KaggriVendorProduct): string | undefined {
  const rev = p.publishedRevision || p.revisions?.[0];
  const images = rev?.images || [];
  const mainImg = images.find((img) => img.isMain) || images[0];
  return resolveProductImageUrl(p.id, mainImg);
}

async function loadPublicCatalogImages(): Promise<void> {
  if (publicCatalogLoaded) return;
  if (publicCatalogPromise) return publicCatalogPromise;

  publicCatalogPromise = (async () => {
    try {
      const first = await api<KaggriPage<KaggriPublicProduct>>(
        `/products${query({ page: 1, limit: 100, sort: "newest" })}`
      );
      registerProductImages(
        (first.items || []).map((p) => ({
          productId: p.id,
          imageUrl: extractPublicMainImage(p),
        }))
      );

      const totalPages = Math.min(
        5,
        first.pagination?.pages ??
          Math.ceil((first.pagination?.total ?? 0) / 100)
      );

      for (let page = 2; page <= totalPages; page++) {
        const next = await api<KaggriPage<KaggriPublicProduct>>(
          `/products${query({ page, limit: 100, sort: "newest" })}`
        );
        registerProductImages(
          (next.items || []).map((p) => ({
            productId: p.id,
            imageUrl: extractPublicMainImage(p),
          }))
        );
      }
      publicCatalogLoaded = true;
    } catch {
      // Non-blocking: UI falls back gracefully to emoji placeholders
    } finally {
      publicCatalogPromise = null;
    }
  })();

  return publicCatalogPromise;
}

async function loadVendorCatalogImages(): Promise<void> {
  if (vendorCatalogLoaded) return;
  if (vendorCatalogPromise) return vendorCatalogPromise;

  vendorCatalogPromise = (async () => {
    try {
      const first = await api<KaggriPage<KaggriVendorProduct>>(
        `/vendor/products${query({ page: 1, limit: 100 })}`
      );
      registerProductImages(
        (first.items || []).map((p) => ({
          productId: p.id,
          imageUrl: extractVendorMainImage(p),
        }))
      );
      vendorCatalogLoaded = true;
    } catch {
      // Non-blocking: vendor endpoint may be unavailable for buyer accounts
    } finally {
      vendorCatalogPromise = null;
    }
  })();

  return vendorCatalogPromise;
}

export async function ensureProductImagesLoaded(
  productIds: string[],
  options?: { includeVendor?: boolean }
): Promise<void> {
  const missing = productIds.filter((id) => id && !productImageMap.has(id));
  if (missing.length === 0) return;

  await loadPublicCatalogImages();

  if (options?.includeVendor) {
    const stillMissing = missing.some((id) => !productImageMap.has(id));
    if (stillMissing) {
      await loadVendorCatalogImages();
    }
  }
}

export function useProductImageLookup(
  productIds: string[],
  options?: { includeVendor?: boolean }
): (productId?: string | null) => string | undefined {
  const [, setVersion] = useState(0);
  const includeVendor = Boolean(options?.includeVendor);
  const idsKey = Array.from(new Set(productIds.filter(Boolean)))
    .sort()
    .join(",");

  useEffect(() => {
    const onChange = () => setVersion((v) => v + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  useEffect(() => {
    if (!idsKey) return;
    const ids = idsKey.split(",");
    void ensureProductImagesLoaded(ids, { includeVendor });
  }, [idsKey, includeVendor]);

  return getProductImageUrl;
}
