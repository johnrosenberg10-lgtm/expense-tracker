// Dependency-free SVG pie/donut chart. Each slice is a stroked circle segment.

import { escapeHtml as e } from '../utils.js';

/**
 * @param {Array<{label:string,value:number,color:string}>} slices
 * @param {{size?:number,thickness?:number,centerTop?:string,centerBottom?:string,label?:string}} opts
 */
export function donut(slices, opts = {}) {
  const { size = 220, thickness = 34, centerTop = '', centerBottom = '', label = 'Spending chart' } = opts;
  const cx = size / 2;
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  const total = slices.reduce((a, s) => a + s.value, 0);
  const gap = slices.length > 1 ? 1.5 : 0; // small visual gap between slices

  let offset = 0;
  const arcs = total > 0
    ? slices.map((s) => {
        const len = (s.value / total) * circ;
        const drawn = Math.max(len - gap, 0.5);
        const arc = `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${thickness}"
          stroke-dasharray="${drawn} ${circ - drawn}" stroke-dashoffset="${-offset}"
          transform="rotate(-90 ${cx} ${cx})"><title>${e(s.label)}: ${Math.round((s.value / total) * 100)}%</title></circle>`;
        offset += len;
        return arc;
      }).join('')
    : `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${thickness}"/>`;

  return `<svg class="donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="${e(label)}">
    ${arcs}
    <text x="${cx}" y="${cx - 4}" text-anchor="middle" class="donut-top">${e(centerTop)}</text>
    <text x="${cx}" y="${cx + 20}" text-anchor="middle" class="donut-bottom">${e(centerBottom)}</text>
  </svg>`;
}
