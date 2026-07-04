"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import DOMPurify from "dompurify";

/**
 * Renders untrusted markdown safely.
 *
 * Safety model: react-markdown parses markdown into a React element tree
 * itself — it never calls dangerouslySetInnerHTML and does not execute raw
 * HTML found in the source by default (no `rehype-raw` plugin is used here,
 * which is the plugin that would turn raw HTML strings into rendered DOM).
 * Because we don't include rehype-raw, literal `<img onerror=...>` and
 * `<script>` tags in the stream are rendered as inert escaped text, not as
 * live DOM nodes, so the onerror/script payloads never execute.
 *
 * We additionally never accept a "renderHtml" escape hatch here on purpose —
 * if that's ever added, it must go through DOMPurify server- or client-side
 * before reaching react-markdown/rehype-raw.
 *
 * Defense in depth: we additionally run the raw markdown source through
 * DOMPurify.sanitize() (ALLOWED_TAGS: []) before it reaches the parser. This
 * strips any literal HTML tags (including <script>, <img onerror>) down to
 * their text content, so even if a future refactor adds rehype-raw, this
 * stage still neutralizes tag-based payloads first.
 */
function stripHtml(input: string): string {
  if (typeof window === "undefined") return input; // DOMPurify needs a DOM; client re-sanitizes anyway
  return DOMPurify.sanitize(input, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}

export function SummaryMarkdown({ markdown }: { markdown: string }) {
  const safe = stripHtml(markdown);
  return (
    <div className="summary-prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{safe}</ReactMarkdown>
    </div>
  );
}
