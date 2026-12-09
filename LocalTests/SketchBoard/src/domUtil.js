// domUtil.js — Q2 stage 2 (session 6): the ONE DOM-element factory, extracted from app.js
// verbatim. Every glue module imports it instead of carrying its own copy (B4-style dedupe:
// two copies of a helper drift; one definition cannot).
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text; // SAFE: textContent only
  return n;
}
