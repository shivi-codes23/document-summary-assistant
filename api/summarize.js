const MODEL = "gemini-3.7-flash";

const ALLOWED_LENGTHS = {
  short: "Keep the summary to about 3–5 concise sentences.",
  medium: "Write 2–4 clear paragraphs with balanced detail.",
  long: "Write a detailed but focused overview, covering the important context, findings, and conclusions."
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "Gemini API key is not configured. Add GEMINI_API_KEY in your Vercel project environment variables."
    });
  }

  try {
    const { text, summaryLength = "medium", fileName = "document" } = req.body || {};

    if (!text || typeof text !== "string" || text.trim().length < 20) {
      return res.status(400).json({ error: "Not enough document text was provided." });
    }

    const lengthInstruction = ALLOWED_LENGTHS[summaryLength] || ALLOWED_LENGTHS.medium;

    const prompt = `
You are a professional document analysis assistant.

Analyze the document below and return a useful, accurate result for the user.

DOCUMENT NAME:
${fileName}

SUMMARY LENGTH:
${summaryLength}

SUMMARY INSTRUCTION:
${lengthInstruction}

Return ONLY valid JSON matching this exact structure:
{
  "summary": "string",
  "keyPoints": ["string", "string", "string"],
  "mainIdeas": ["string", "string", "string"],
  "suggestions": ["string", "string", "string"]
}

Rules:
- Base every statement on the provided document.
- Do not invent facts, numbers, names, or conclusions.
- The summary must capture the document's most important information.
- keyPoints should contain 4–7 specific takeaways.
- mainIdeas should contain 3–5 central ideas or themes.
- suggestions should contain 3–5 practical ways the document/content could be clearer, stronger, more complete, or better organized.
- If the document is already strong, suggestions may focus on ways to improve clarity, evidence, structure, or presentation.
- Do not mention that you are an AI.
- Do not use Markdown outside the JSON strings.

DOCUMENT:
---
${text}
---
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                keyPoints: {
                  type: "array",
                  items: { type: "string" }
                },
                mainIdeas: {
                  type: "array",
                  items: { type: "string" }
                },
                suggestions: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["summary", "keyPoints", "mainIdeas", "suggestions"]
            }
          }
        })
      }
    );

    const payload = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", payload);
      return res.status(502).json({
        error: payload?.error?.message || "The AI service could not process the document."
      });
    }

    const rawText =
      payload?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim();

    if (!rawText) {
      return res.status(502).json({ error: "The AI service returned an empty response." });
    }

    let result;
    try {
      result = JSON.parse(rawText);
    } catch {
      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      result = JSON.parse(cleaned);
    }

    return res.status(200).json({
      summary: result.summary || "No summary was generated.",
      keyPoints: Array.isArray(result.keyPoints) ? result.keyPoints : [],
      mainIdeas: Array.isArray(result.mainIdeas) ? result.mainIdeas : [],
      suggestions: Array.isArray(result.suggestions) ? result.suggestions : []
    });
  } catch (error) {
    console.error("Summarize function error:", error);
    return res.status(500).json({
      error: "Something went wrong while generating the summary. Please try again."
    });
  }
}
