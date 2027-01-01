"use client";

/** Copy text, falling back to a hidden textarea on browsers without the Clipboard API. */
export async function copyText(text: string) {
  text = freshLinks(text);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

/**
 * Messenger/Facebook remember a link's preview (photo + price) for weeks. Adding a small stamp to each
 * copied link makes them build the preview again, so it always shows the price at the time of copying.
 */
export function freshLinks(text: string) {
  const origin = window.location.origin;
  const stamp = Math.floor(Date.now() / 60_000).toString(36);
  const links = new RegExp(`${origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/[^\\s?#]+(?=\\s|$)`, "g");
  return text.replace(links, (url) => `${url}?s=${stamp}`);
}

/** "<description>\n\nSee details here: <link>" (or just the link line when there's no description). */
export function captionWithLink(path: string, description?: string | null) {
  const link = `See details here: ${window.location.origin}${path}`;
  const body = description?.trim();
  return body ? `${body}\n\n${link}` : link;
}
