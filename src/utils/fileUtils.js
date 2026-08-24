export const MAX_FILE_SIZE = 15 * 1024 * 1024;

export function isSupportedFile(file) {
  return ["application/pdf", "image/png", "image/jpeg", "image/jpg"].includes(file.type);
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
