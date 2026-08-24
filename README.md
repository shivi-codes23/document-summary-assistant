# DocuMind — Document Summary Assistant

DocuMind is a lightweight web application that turns PDF and image documents into useful AI-generated insights.

## Features

- Drag-and-drop or file-picker upload
- PDF text extraction using PDF.js
- OCR for scanned PNG/JPG/JPEG documents using Tesseract.js
- Short, medium and long summary modes
- Key points and main ideas
- Improvement suggestions
- Loading/progress states
- Clear error handling
- Copy and download summary actions
- Responsive mobile-friendly interface
- Secure server-side Gemini API integration

## Tech Stack

- React + Vite
- PDF.js
- Tesseract.js
- Google Gemini API
- Vercel Serverless Functions

## How it works

1. The user uploads a PDF or image.
2. PDF.js extracts text from PDF pages.
3. Tesseract.js performs OCR on image documents.
4. The extracted text is sent to `/api/summarize`.
5. The serverless function calls Gemini without exposing the API key to the browser.
6. Gemini returns structured JSON containing the summary, key points, main ideas and suggestions.
7. React displays the results in a responsive interface.

## Local setup

### Requirements

- Node.js 20+
- A Gemini API key

### Install

```bash
npm install
```

### Configure the API key

Create a `.env.local` file:

```env
GEMINI_API_KEY=your_api_key_here
```

Never commit this file.

### Run

```bash
npm run dev
```

Open the local URL shown by Vite.

## Production build

```bash
npm run build
npm run preview
```

## Deploy on Vercel

1. Push this repository to GitHub.
2. Import the repository into Vercel.
3. Add the environment variable `GEMINI_API_KEY`.
4. Deploy.
5. Test the live URL with both a normal PDF and an image.

The `/api/summarize.js` file is automatically deployed as a Vercel Node.js Function.

## Submission checklist

- [ ] Repository branch is `main`
- [ ] Repository is public
- [ ] `node_modules/` is not committed
- [ ] `.env` / `.env.local` is not committed
- [ ] `dist/` is not committed
- [ ] Live Vercel URL works
- [ ] PDF extraction tested
- [ ] Image OCR tested
- [ ] Short/medium/long summaries tested
- [ ] Error and loading states tested
- [ ] README is included

## 200-word approach

DocuMind uses a simple client-server architecture designed for a fast, reliable assessment implementation. The React frontend provides a responsive drag-and-drop interface and validates uploaded PDF and image files before processing. PDF.js extracts selectable text from PDF pages, while Tesseract.js performs OCR when the input is an image or scanned document. The extracted content is then sent to a Vercel serverless endpoint. The endpoint keeps the Gemini API key private and requests a structured JSON response containing a summary, key points, main ideas, and improvement suggestions. Users can choose short, medium, or long summaries depending on the amount of detail required. The interface includes progress feedback during extraction and AI generation, clear error messages, document statistics, and actions to copy or download the final summary. The application intentionally avoids unnecessary dependencies, databases, authentication, and complex infrastructure because the assessment emphasizes practical functionality within a limited time. The project is deployable on Vercel and can be extended later with authentication, persistent document history, additional OCR languages, larger-document chunking, and richer export formats.
