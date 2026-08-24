import { createWorker } from "tesseract.js";

export async function extractImageText(file, onProgress) {
  const worker = await createWorker("eng", 1, {
    logger: (message) => {
      if (message.status === "recognizing text" && typeof message.progress === "number") {
        onProgress?.(message.progress);
      }
    }
  });

  try {
    const result = await worker.recognize(file);
    return {
      text: result.data.text.trim(),
      pages: 1
    };
  } finally {
    await worker.terminate();
  }
}
