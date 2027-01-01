const ALLOWED_TAGS = new Set([
  "P",
  "DIV",
  "BR",
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "S",
  "STRIKE",
  "DEL",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
  "H1",
  "H2",
  "H3",
  "H4",
  "CODE",
  "PRE",
  "A",
  "HR",
  "SPAN",
]);

const DROP_CONTENT_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "LINK",
  "META",
  "BASE",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
  "OPTION",
  "SVG",
  "MATH",
  "TEMPLATE",
  "NOSCRIPT",
  "VIDEO",
  "AUDIO",
  "SOURCE",
  "CANVAS",
  "IMG",
]);

function safeHref(value: string): string | null {
  const href = value.trim();
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) return href;
  return null;
}

function sanitizeWithDom(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const clean = (parent: Node) => {
    const children = Array.from(parent.childNodes);
    for (const node of children) {
      if (node.nodeType === 3) continue; // text
      if (node.nodeType !== 1) {
        node.parentNode?.removeChild(node);
        continue;
      }
      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (DROP_CONTENT_TAGS.has(tag)) {
        el.remove();
        continue;
      }
      if (!ALLOWED_TAGS.has(tag)) {
        clean(el);
        const parentNode = el.parentNode;
        if (parentNode) {
          while (el.firstChild) parentNode.insertBefore(el.firstChild, el);
          parentNode.removeChild(el);
        }
        continue;
      }
      const href = tag === "A" ? safeHref(el.getAttribute("href") ?? "") : null;
      for (const attr of Array.from(el.attributes)) {
        el.removeAttribute(attr.name);
      }
      if (tag === "A" && href) {
        el.setAttribute("href", href);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
      clean(el);
    }
  };
  clean(doc.body);
  return doc.body.innerHTML;
}

/** Conservative no-DOM fallback used in tests / non-browser contexts. */
function sanitizeWithoutDom(html: string): string {
  let out = html;
  for (const tag of DROP_CONTENT_TAGS) {
    const lower = tag.toLowerCase();
    out = out.replace(
      new RegExp(`<${lower}\\b[^>]*>[\\s\\S]*?<\\/${lower}>`, "gi"),
      "",
    );
    out = out.replace(new RegExp(`<${lower}\\b[^>]*\\/?>`, "gi"), "");
  }
  out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  out = out.replace(
    /(href|src)\s*=\s*("|')?\s*(javascript|vbscript|data:text\/html):[^"'\s>]*(\2)?/gi,
    "",
  );
  return out;
}

/**
 * Sanitizes note HTML before rendering it in the rich editor, saving or
 * exporting. Removes scripts, event handlers, iframes, dangerous URLs and
 * any unknown tag while keeping the formatting the editor supports.
 */
export function sanitizeNoteHtml(html: string): string {
  if (!html) return "";
  try {
    if (typeof DOMParser !== "undefined") return sanitizeWithDom(html);
  } catch {
    /* fall through to regex sanitizer */
  }
  return sanitizeWithoutDom(html);
}
