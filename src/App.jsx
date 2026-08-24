import { useMemo, useRef, useState } from "react";
import { extractPdfText } from "./utils/pdfExtractor";
import { extractImageText } from "./utils/ocrExtractor";
import { countWords, formatBytes, isSupportedFile, MAX_FILE_SIZE } from "./utils/fileUtils";

const summaryOptions = [
  { id: "short", label: "Short", hint: "3–5 sentences" },
  { id: "medium", label: "Medium", hint: "Balanced detail" },
  { id: "long", label: "Long", hint: "Detailed overview" }
];

const ACCEPTED = ".pdf,.png,.jpg,.jpeg";

function App() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [summaryLength, setSummaryLength] = useState("medium");
  const [status, setStatus] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [extractedText, setExtractedText] = useState("");

  const stats = useMemo(() => {
    if (!file || !extractedText) return null;
    return {
      words: countWords(extractedText),
      characters: extractedText.length
    };
  }, [file, extractedText]);

  function validateFile(selectedFile) {
    if (!selectedFile) return "Please choose a file.";
    if (!isSupportedFile(selectedFile)) return "Only PDF, PNG and JPG/JPEG files are supported.";
    if (selectedFile.size > MAX_FILE_SIZE) return "Please upload a file smaller than 15 MB.";
    return "";
  }

  function handleFile(selectedFile) {
    const validationError = validateFile(selectedFile);
    setError(validationError);

    if (!validationError) {
      setFile(selectedFile);
      setResult(null);
      setExtractedText("");
      setStatus("idle");
      setProgress(0);
      setStage("");
    }
  }

  function onInputChange(event) {
    handleFile(event.target.files?.[0]);
  }

  function onDrop(event) {
    event.preventDefault();
    handleFile(event.dataTransfer.files?.[0]);
  }

  function reset() {
    setFile(null);
    setResult(null);
    setExtractedText("");
    setStatus("idle");
    setProgress(0);
    setStage("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function analyzeDocument() {
    if (!file) {
      setError("Please upload a document first.");
      return;
    }

    setError("");
    setResult(null);
    setStatus("processing");
    setProgress(0);

    try {
      let extracted;

      if (file.type === "application/pdf") {
        setStage("Reading PDF");
        extracted = await extractPdfText(file, (value) => setProgress(Math.round(value * 55)));
      } else {
        setStage("Running OCR");
        extracted = await extractImageText(file, (value) => setProgress(Math.round(value * 55)));
      }

      const cleanText = extracted.text.replace(/\u0000/g, "").trim();

      if (!cleanText || cleanText.length < 20) {
        throw new Error(
          file.type === "application/pdf"
            ? "No readable text was found. If this is a scanned PDF, upload the scanned pages as images."
            : "OCR could not find enough readable text in this image."
        );
      }

      // Keep the request comfortably within typical serverless request limits.
      const MAX_TEXT = 90000;
      const textForAi = cleanText.length > MAX_TEXT
        ? `${cleanText.slice(0, MAX_TEXT)}\n\n[Document truncated for processing.]`
        : cleanText;

      setExtractedText(cleanText);
      setStage("Generating AI insights");
      setProgress(70);

      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textForAi,
          summaryLength,
          fileName: file.name
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to generate the summary.");
      }

      setProgress(100);
      setStage("Complete");
      setResult({
        ...data,
        pages: extracted.pages,
        truncated: cleanText.length > MAX_TEXT
      });
      setStatus("complete");
    } catch (err) {
      console.error(err);
      setStatus("error");
      setStage("");
      setError(err.message || "Something went wrong. Please try again.");
    }
  }

  function copySummary() {
    if (!result) return;

    const text = [
      "DOCUMENT SUMMARY",
      "",
      result.summary,
      "",
      "KEY POINTS",
      ...result.keyPoints.map((point) => `• ${point}`),
      "",
      "MAIN IDEAS",
      ...result.mainIdeas.map((idea) => `• ${idea}`),
      "",
      "IMPROVEMENT SUGGESTIONS",
      ...result.suggestions.map((suggestion) => `• ${suggestion}`)
    ].join("\n");

    navigator.clipboard.writeText(text);
  }

  function downloadSummary() {
    if (!result) return;

    const text = [
      `Document Summary Assistant`,
      `Document: ${file.name}`,
      "",
      "SUMMARY",
      result.summary,
      "",
      "KEY POINTS",
      ...result.keyPoints.map((point) => `• ${point}`),
      "",
      "MAIN IDEAS",
      ...result.mainIdeas.map((idea) => `• ${idea}`),
      "",
      "IMPROVEMENT SUGGESTIONS",
      ...result.suggestions.map((suggestion) => `• ${suggestion}`)
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${file.name.replace(/\.[^/.]+$/, "")}-summary.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={reset} aria-label="Document Summary Assistant home">
          <span className="brand-icon">D</span>
          <span>DocuMind</span>
        </button>
        <span className="topbar-badge">AI Document Intelligence</span>
      </header>

      <main className="container">
        {!result && (
          <section className="hero">
            <div className="eyebrow"><span /> Smart document analysis</div>
            <h1>Turn documents into <em>clear insights.</em></h1>
            <p className="hero-copy">
              Upload a PDF or scanned image and get a focused summary, key points,
              main ideas, and practical improvement suggestions.
            </p>
          </section>
        )}

        <section className={result ? "workspace workspace-result" : "workspace"}>
          <div className="upload-card">
            <div className="section-heading">
              <div>
                <p className="section-kicker">01 · DOCUMENT</p>
                <h2>Upload your file</h2>
              </div>
              {file && <button className="text-button" onClick={reset}>Remove</button>}
            </div>

            {!file ? (
              <label
                className="dropzone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDrop}
                htmlFor="file-input"
              >
                <input
                  ref={inputRef}
                  id="file-input"
                  type="file"
                  accept={ACCEPTED}
                  onChange={onInputChange}
                  hidden
                />
                <div className="upload-icon">↑</div>
                <strong>Drag & drop your document here</strong>
                <span>or <u>browse files</u></span>
                <small>PDF, PNG or JPG · Maximum 15 MB</small>
              </label>
            ) : (
              <div className="file-preview">
                <div className="file-type">{file.type === "application/pdf" ? "PDF" : "IMG"}</div>
                <div className="file-details">
                  <strong>{file.name}</strong>
                  <span>{formatBytes(file.size)} · {file.type === "application/pdf" ? "PDF document" : "Image document"}</span>
                </div>
                <div className="file-check">✓</div>
              </div>
            )}

            {file && (
              <div className="summary-settings">
                <div className="section-heading compact">
                  <div>
                    <p className="section-kicker">02 · SUMMARY STYLE</p>
                    <h2>How detailed?</h2>
                  </div>
                </div>

                <div className="option-grid">
                  {summaryOptions.map((option) => (
                    <button
                      key={option.id}
                      className={`option ${summaryLength === option.id ? "selected" : ""}`}
                      onClick={() => setSummaryLength(option.id)}
                    >
                      <span className="radio">{summaryLength === option.id ? "✓" : ""}</span>
                      <span>
                        <strong>{option.label}</strong>
                        <small>{option.hint}</small>
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  className="primary-button"
                  onClick={analyzeDocument}
                  disabled={status === "processing"}
                >
                  {status === "processing" ? "Analyzing document…" : "Generate Summary →"}
                </button>
              </div>
            )}

            {status === "processing" && (
              <div className="progress-box">
                <div className="progress-top">
                  <span>{stage}</span>
                  <strong>{progress}%</strong>
                </div>
                <div className="progress-track">
                  <div className="progress-bar" style={{ width: `${progress}%` }} />
                </div>
                <p>This may take a moment for scanned images.</p>
              </div>
            )}

            {error && (
              <div className="error-box">
                <span>!</span>
                <p>{error}</p>
              </div>
            )}

            {stats && (
              <div className="stats">
                <span><strong>{stats.words.toLocaleString()}</strong> extracted words</span>
                <span><strong>{stats.characters.toLocaleString()}</strong> characters</span>
              </div>
            )}
          </div>

          {result && (
            <div className="results-card">
              <div className="results-header">
                <div>
                  <p className="section-kicker">03 · AI INSIGHTS</p>
                  <h2>Your document, simplified.</h2>
                  <p className="result-meta">
                    {file.name} · {result.pages} {result.pages === 1 ? "page" : "pages"}
                    {result.truncated ? " · text was shortened for processing" : ""}
                  </p>
                </div>
                <div className="result-actions">
                  <button className="outline-button" onClick={copySummary}>Copy</button>
                  <button className="outline-button" onClick={downloadSummary}>Download</button>
                </div>
              </div>

              <article className="summary-section featured">
                <div className="section-label">Summary</div>
                <p className="summary-text">{result.summary}</p>
              </article>

              <div className="insight-grid">
                <Insight title="Key points" icon="✦" items={result.keyPoints} />
                <Insight title="Main ideas" icon="◎" items={result.mainIdeas} />
                <Insight title="Improvement suggestions" icon="↗" items={result.suggestions} full />
              </div>

              <button className="secondary-button" onClick={reset}>Analyze another document</button>
            </div>
          )}
        </section>

        {!result && (
          <section className="feature-row">
            <Feature icon="01" title="Extract" text="PDF text extraction and OCR for scanned images." />
            <Feature icon="02" title="Understand" text="AI identifies the essential information and ideas." />
            <Feature icon="03" title="Improve" text="Get practical suggestions to make the document stronger." />
          </section>
        )}
      </main>

      <footer>
        <span>DocuMind · Document Summary Assistant</span>
        <span>Built for practical document intelligence</span>
      </footer>
    </div>
  );
}

function Insight({ title, icon, items, full }) {
  return (
    <article className={`insight-card ${full ? "full" : ""}`}>
      <div className="insight-title">
        <span className="insight-icon">{icon}</span>
        <h3>{title}</h3>
      </div>
      <ul>
        {items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
      </ul>
    </article>
  );
}

function Feature({ icon, title, text }) {
  return (
    <div className="feature">
      <span>{icon}</span>
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

export default App;
