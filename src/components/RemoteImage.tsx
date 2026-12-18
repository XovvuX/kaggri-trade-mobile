import React, { useEffect, useState } from "react";
import {
  Image,
  Platform,
  type ImageResizeMode,
  type ImageStyle,
  type StyleProp,
} from "react-native";
import type { WikimediaThumbWidth } from "@/services/api";
import {
  getCachedImageUriSync,
  invalidateCachedImage,
  normalizeRemoteImageUri,
  resolveCachedImageUri,
} from "@/utils/image-cache";

type Props = {
  uri?: string | null;
  preferredWidth?: WikimediaThumbWidth;
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
  fallback?: React.ReactNode;
  accessibilityLabel?: string;
};

/**
 * Cross-platform remote image component.
 * - On Web: delegates directly to browser `<img>` via React Native's `<Image>`.
 * - On Native (Expo Go iOS/Android): downloads through `expo-file-system` with a
 *   policy-compliant `User-Agent`, concurrency queue, and local disk cache so
 *   Wikimedia Commons & backend redirect image endpoints load reliably.
 */
export function RemoteImage({
  uri,
  preferredWidth,
  style,
  resizeMode = "cover",
  fallback = null,
  accessibilityLabel,
}: Props) {
  const normalized = normalizeRemoteImageUri(uri, preferredWidth);

  const [resolvedUri, setResolvedUri] = useState<string | null>(() =>
    normalized ? getCachedImageUriSync(normalized) : null
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);

    if (!normalized) {
      setResolvedUri(null);
      return;
    }

    const syncUri = getCachedImageUriSync(normalized);
    if (syncUri) {
      setResolvedUri(syncUri);
      return;
    }

    setResolvedUri(null);
    let cancelled = false;

    resolveCachedImageUri(normalized).then((localUri) => {
      if (cancelled) return;
      if (localUri) {
        setResolvedUri(localUri);
      } else {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [normalized]);

  if (!normalized || failed || !resolvedUri) {
    return <>{fallback}</>;
  }

  return (
    <Image
      source={{ uri: resolvedUri }}
      style={style}
      resizeMode={resizeMode}
      accessibilityLabel={accessibilityLabel}
      onError={() => {
        if (Platform.OS !== "web") {
          invalidateCachedImage(normalized);
        }
        setFailed(true);
      }}
    />
  );
}
