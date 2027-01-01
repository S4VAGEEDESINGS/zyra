import { describe, expect, it } from "vitest";
import { sanitizeNoteHtml } from "./sanitize";

describe("note HTML sanitizer", () => {
  it("removes scripts, event handlers and javascript links", () => {
    const dirty =
      '<p onclick="alert(1)">Hola <strong>mundo</strong></p><script>alert(1)</script>' +
      '<a href="javascript:alert(2)">malo</a><img src=x onerror="alert(3)">';
    const clean = sanitizeNoteHtml(dirty);
    expect(clean.toLowerCase()).not.toContain("script");
    expect(clean.toLowerCase()).not.toContain("onclick");
    expect(clean.toLowerCase()).not.toContain("onerror");
    expect(clean.toLowerCase()).not.toContain("javascript:");
    expect(clean).toContain("<strong>mundo</strong>");
  });

  it("keeps safe note formatting", () => {
    const html =
      '<h1>Title</h1><p>Text <em>italic</em> <u>under</u></p><ul><li>One</li></ul>' +
      '<blockquote>Quote</blockquote><a href="https://example.com">link</a>';
    const clean = sanitizeNoteHtml(html);
    expect(clean).toContain("<h1>Title</h1>");
    expect(clean).toContain("<em>italic</em>");
    expect(clean).toContain('<a href="https://example.com"');
    expect(clean).not.toContain("onerror");
  });
});
