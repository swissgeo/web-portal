// The parts of an HTML text: a tag, an entity like "&amp;", or plain text
const HTML_PARTS = /<[^>]*>|&#?\w+;|[^<&]+|[<&]/g;

function isTag(part: string): boolean {
  return part.startsWith("<") && part.endsWith(">");
}

function isEntity(part: string): boolean {
  return part.startsWith("&") && part.endsWith(";");
}

/**
 * Cuts HTML after `length` characters of text and adds "…".
 *
 * The tags before the cut stay as they are. Tags that are still open at the
 * cut are not closed here: sanitize the result, which closes them.
 */
export function truncateHtml(html: string, length: number): string {
  let result = "";
  // The result up to the last visible text. Tags after it have no text yet,
  // so they are dropped when the cut comes right after them.
  let resultUpToLastText = "";
  let charactersLeft = length;

  for (const [part] of html.matchAll(HTML_PARTS)) {
    if (isTag(part)) {
      result += part;
      continue;
    }

    // An entity is one character on screen and cannot be cut in two
    const partLength = isEntity(part) ? 1 : part.length;
    if (partLength <= charactersLeft) {
      result += part;
      charactersLeft -= partLength;
      if (part.trim() !== "") {
        resultUpToLastText = result;
      }
      continue;
    }

    // This part goes over the limit: keep the text that fits and add "…"
    const fittingText = isEntity(part)
      ? ""
      : part.slice(0, charactersLeft).trimEnd();
    if (fittingText === "") {
      return `${resultUpToLastText.trimEnd()}…`;
    }
    return `${result}${fittingText}…`;
  }

  // The text is not longer than the limit
  return html;
}
