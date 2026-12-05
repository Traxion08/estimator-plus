import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";

/**
 * Picks an image from the device (web file input or native document picker)
 * and returns a compressed base64 data URI suitable for storage & PDF sharing.
 */
export async function pickAccessoryImage(): Promise<string | null> {
  if (Platform.OS === "web") {
    return new Promise<string | null>((resolve) => {
      if (typeof document === "undefined") {
        resolve(null);
        return;
      }
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";

      let settled = false;
      const finish = (val: string | null) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };

      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) {
          finish(null);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const rawDataUrl = typeof reader.result === "string" ? reader.result : null;
          if (!rawDataUrl) {
            finish(null);
            return;
          }
          // Compress via canvas so Supabase & localStorage stay fast
          const img = new window.Image();
          img.onload = () => {
            try {
              const maxDim = 640;
              let w = img.width;
              let h = img.height;
              if (w > maxDim || h > maxDim) {
                if (w >= h) {
                  h = Math.round((h * maxDim) / w);
                  w = maxDim;
                } else {
                  w = Math.round((w * maxDim) / h);
                  h = maxDim;
                }
              }
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              if (!ctx) {
                finish(rawDataUrl);
                return;
              }
              ctx.drawImage(img, 0, 0, w, h);
              finish(canvas.toDataURL("image/jpeg", 0.78));
            } catch {
              finish(rawDataUrl);
            }
          };
          img.onerror = () => finish(rawDataUrl);
          img.src = rawDataUrl;
        };
        reader.onerror = () => finish(null);
        reader.readAsDataURL(file);
      };

      // Handle cancel on web
      const onFocus = () => {
        setTimeout(() => {
          window.removeEventListener("focus", onFocus);
          if (!input.files || input.files.length === 0) {
            finish(null);
          }
        }, 400);
      };
      window.addEventListener("focus", onFocus);
      input.click();
    });
  }

  // Native (Android / iOS)
  const res = await DocumentPicker.getDocumentAsync({
    type: ["image/*"],
    copyToCacheDirectory: true,
    multiple: false
  });
  if (res.canceled || !res.assets || res.assets.length === 0) {
    return null;
  }
  const asset = res.assets[0];
  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: "base64"
  });
  const mime = asset.mimeType || "image/jpeg";
  return `data:${mime};base64,${base64}`;
}
