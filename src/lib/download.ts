import { isTauri } from "./env";

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  if (!dataUrl.startsWith("data:") || comma < 0) {
    return new Blob([dataUrl], { type: "application/octet-stream" });
  }
  const meta = dataUrl.slice(5, comma);
  const isBase64 = /;base64/i.test(meta);
  const mime = meta.split(";")[0] || "application/octet-stream";
  const payload = dataUrl.slice(comma + 1);
  if (isBase64) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(payload)], { type: mime });
}

export async function dataUrlToBase64(dataUrl: string): Promise<string> {
  const blob = dataUrlToBlob(dataUrl);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    for (let j = 0; j < chunk.length; j++) binary += String.fromCharCode(chunk[j]);
  }
  return btoa(binary);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const blob = dataUrlToBlob(dataUrl);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

/**
 * Saves a data URL file. Inside the Tauri desktop app it writes the bytes
 * directly to the user's Downloads folder through a native command (WebView2
 * blocks browser-style downloads); on the web it falls back to a blob link.
 * Returns the saved path in the desktop app, or null on the web.
 */
export async function saveFileDataUrl(
  dataUrl: string,
  filename: string,
): Promise<string | null> {
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const dataBase64 = await dataUrlToBase64(dataUrl);
    return await invoke<string>("save_to_downloads", { filename, dataBase64 });
  }
  downloadDataUrl(dataUrl, filename);
  return null;
}
