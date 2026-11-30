/**
 * Escapes text for an HTML text node or a quoted attribute value. Anything that did
 * not come out of this codebase — a URL segment, a form field — goes through here
 * before it is put into a response.
 */
export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
   .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
