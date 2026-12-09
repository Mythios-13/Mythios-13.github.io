// swatchGallery.js — Q2 stage 2 (session 6): S6 swatch-gallery BUILDERS extracted from
// app.js (box scaffolding, chip button, and the B5 channelled bits-builder). Bodies are
// byte-identical to the pre-extraction app.js lines modulo a uniform 2-space dedent; the
// mutation needles M91-M94 were re-anchored programmatically (path + dedent) and re-verified
// unique. The closure-heavy wiring (syncSwatchGalleries, applySwatchStyle, responsive bar)
// deliberately STAYS in app.js - it touches store/toast/render and is not a builder.
import { el } from './domUtil.js';
import { swatchMarkup, SWATCH_W, SWATCH_H, SWATCH_STROKE_MAX } from './render.js';
// NB-7: the visible chip label annotates widths ABOVE this exact cap, so it must read the SAME
// constant the depiction clamps with - two copies could drift and the label would start lying.

export function buildSwatchBox(cls, labelText) {
  const box = el('div', 'preset-box ' + cls);
  box.appendChild(el('span', 'preset-label', labelText));
  const strip = el('div', 'swatch-strip');
  box.appendChild(strip);
  return { box, strip };
}

/** Paint ONE swatch: a real <svg> holding the miniature that render.swatchMarkup produced
 *  from a synthetic rect. app.js never hand-builds the artwork - escaping lives in render.js. */
export function makeSwatchButton(style, label, tooltip, ariaLabel, onClick) {
  const b = el('button', 'swatch');
  // NB-7: label (visible, ellipsis-capped) and tooltip (hover, unlimited) are SEPARATE channels.
  // They used to be ONE string, which is why the width truth sat where CSS could eat it.
  b.title = tooltip;                                 // SAFE: textContent-equivalent property
  b.setAttribute('aria-label', ariaLabel);
  b.type = 'button';
  const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  art.setAttribute('class', 'swatch-svg');
  art.setAttribute('viewBox', `0 0 ${SWATCH_W} ${SWATCH_H}`);
  art.innerHTML = swatchMarkup(style);               // WHITELISTED: render.js escapes all data
  b.appendChild(art);
  const tag = el('span', 'swatch-name');
  tag.textContent = label;                           // SAFE: textContent only
  b.appendChild(tag);
  b.addEventListener('click', onClick);
  return b;
}

/** B5: ONE bits-builder for style descriptions with TWO channels - visible label vs tooltip.
 *  NB-7 made this structural instead of conventional: channel ordering and annotation rules
 *  live in ONE place, so the old trio (styleSummary / colorPhrase / swatchLabel) can no longer
 *  drift out of sync - three hand-maintained builders is exactly how the ellipsis bug survived
 *  review once. Output per channel is BYTE-IDENTICAL to the pre-B5 code (pinned by NB7-* tests
 *  and mutants M91-M94, whose needles are preserved verbatim below).
 *
 *  channel "tooltip": the FULL truth (hover/toast) - colours first, @w ALWAYS, then dash/alpha.
 *  channel "label": what the chip SHOWS. .swatch-name is max-width:120px + text-overflow:
 *  ellipsis eats the TAIL (NB-7), so annotate ONLY when the miniature lies (@w above the
 *  depiction cap SWATCH_STROKE_MAX), truth FIRST, identity as the elidable tail. Dash is
 *  unreadable at 24px -> named in words. Honest chips stay quiet (client: "the visuals are good").
 */
/** Colour phrases only - no width, no dash, no alpha: the identity FRAGMENT the label channel
 *  ends with (colours duplicate the picture, so they are the safe tail to elide). Kept as a
 *  fragment helper, NOT a parallel builder - B5 unified the two full builders above. */
function colorPhrase(s) {
  return `${s.fillEnabled ? `fill ${s.fill}` : 'no fill'} · ${s.strokeEnabled ? `stroke ${s.stroke}` : 'no stroke'}`;
}
export function styleBits(style, channel, count = 1, name = null) {
  const bits = [];
  if (channel === 'tooltip') {
    bits.push(style.fillEnabled ? `fill ${style.fill}` : 'no fill');
    bits.push(style.strokeEnabled ? `stroke ${style.stroke} @${style.strokeWidth}` : 'no stroke');
    if (style.dash && style.dash !== 'solid') bits.push(style.dash);
    if (Number(style.opacity) < 1) bits.push(`alpha ${style.opacity}`);
    return bits.join(' · ');
  }
  const w = Number(style.strokeWidth);
  if (style.strokeEnabled && Number.isFinite(w) && w > SWATCH_STROKE_MAX) bits.push(`@${w}`);
  if (style.strokeEnabled && style.dash && style.dash !== 'solid') bits.push(style.dash);
  if (Number(style.opacity) < 1) bits.push(`alpha ${style.opacity}`);
  if (count > 1) bits.push(`${count}\u00d7`);
  // Deliberately NOT the tooltip channel: reusing it re-appended '@w' at the END (exactly where
  // CSS eats it) and made an honest chip noisy. Colours duplicate the picture, so losing THEM to
  // ellipsis is harmless; losing the width annotation is the lie NB-7 fixed.
  const identity = name || colorPhrase(style);
  return bits.length ? `${bits.join(' ')} \u00b7 ${identity}` : identity;
}
