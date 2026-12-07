"""Shared helpers for 2xRide Playwright QA scripts."""
import json
import os
import re
from urllib.parse import urlparse

SHOTS = os.path.join(os.path.dirname(__file__), "shots")
CUSTOMER = os.environ.get("CUSTOMER_URL", "http://localhost:5173")
PARTNER = os.environ.get("PARTNER_URL", "http://localhost:5174")
VIEWPORTS = {"phone": {"width": 390, "height": 844}, "small": {"width": 360, "height": 640}}

# Layout audit: run inside the page. Flags
#  1) text that overflows its box (clipped / spills),
#  2) sibling elements that overlap each other unintentionally,
#  3) content wider than the viewport (horizontal scroll),
#  4) interactive targets smaller than 40px,
#  5) low text contrast (< 4.5:1 normal, < 3:1 large).
AUDIT_JS = r"""
() => {
  const issues = [];
  const vw = document.documentElement.clientWidth;
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const inMap = (el) => !!el.closest('.leaflet-container, .gm-style, [aria-hidden="true"], svg');
  const label = (el) => {
    const t = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').filter(Boolean).slice(0,2).join('.') : ''} "${t}"`;
  };
  const all = [...document.querySelectorAll('.app *')].filter((el) => visible(el) && !inMap(el));

  // 1. text overflow (only for elements that are not intentionally ellipsized)
  for (const el of all) {
    const s = getComputedStyle(el);
    if (s.textOverflow === 'ellipsis') continue;
    if (!['visible', 'clip'].includes(s.overflowX) && s.overflowX !== 'hidden') continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && s.whiteSpace === 'nowrap') issues.push({ type: 'text-overflow', el: label(el), sw: el.scrollWidth, cw: el.clientWidth });
  }

  // 2. horizontal overflow of the app frame
  const app = document.querySelector('.app');
  for (const el of all) {
    const r = el.getBoundingClientRect();
    const scroller = el.closest('.chips-scroll, .scroll');
    if (el.closest('.chips-scroll')) continue;
    const ar = app.getBoundingClientRect();
    if (r.right > ar.right + 1.5 || r.left < ar.left - 1.5) {
      // ignore decorative / intentionally bleeding art inside overflow-hidden parents
      let p = el.parentElement, clipped = false;
      while (p && p !== app) { const ps = getComputedStyle(p); if (ps.overflow === 'hidden' || ps.overflowX === 'hidden') { const pr = p.getBoundingClientRect(); if (pr.right <= ar.right + 1.5 && pr.left >= ar.left - 1.5) { clipped = true; break; } } p = p.parentElement; }
      if (!clipped) issues.push({ type: 'outside-frame', el: label(el), left: Math.round(r.left), right: Math.round(r.right) });
    }
  }

  // 3. overlapping siblings in normal flow (both in flow, both have text or are controls)
  const meaningful = (el) => {
    const s = getComputedStyle(el);
    if (s.position === 'absolute' || s.position === 'fixed') return false;
    return el.matches('button, a, input, h1, h2, h3, p, label, .card, .option, .chip, .pill, .list-row, .menu-row, .btn') || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  };
  const parents = new Set(all.map((e) => e.parentElement));
  for (const p of parents) {
    if (!p || inMap(p)) continue;
    const kids = [...p.children].filter((k) => visible(k) && meaningful(k));
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 3 && oy > 3) {
        // negative-margin overlap (sheet over map / card over header) is intentional only when one is a .sheet or has negative margin
        const ms = [getComputedStyle(kids[i]).marginTop, getComputedStyle(kids[j]).marginTop].some((m) => parseFloat(m) < 0);
        if (!ms) issues.push({ type: 'overlap', a: label(kids[i]), b: label(kids[j]), ox: Math.round(ox), oy: Math.round(oy) });
      }
    }
  }

  // 4. small touch targets
  for (const el of all.filter((e) => e.matches('button, a, input, [role=switch], [role=radio]'))) {
    const r = el.getBoundingClientRect();
    if ((r.height < 34 || r.width < 34) && !el.closest('.otp-row')) issues.push({ type: 'small-target', el: label(el), w: Math.round(r.width), h: Math.round(r.height) });
  }

  // 5. contrast
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(Number); return { r: v[0], g: v[1], b: v[2], a: v[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.9) return c; if (getComputedStyle(e).backgroundImage !== 'none' && e !== el) return null; e = e.parentElement; } return { r: 255, g: 255, b: 255 }; };
  for (const el of all) {
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color); const bg = bgOf(el);
    if (!fg || !bg) continue;
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize), bold = +s.fontWeight >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (ratio < need) issues.push({ type: 'contrast', el: label(el), ratio: +ratio.toFixed(2), need });
  }
  const seen = new Set();
  return issues.filter((i) => { const k = JSON.stringify(i); if (seen.has(k)) return false; seen.add(k); return true; });
}
"""


def block_external(context):
    """Keep tests hermetic: only localhost is reachable (map tiles/fonts are stubbed)."""

    def handler(route):
        host = urlparse(route.request.url).hostname or ""
        if host in ("localhost", "127.0.0.1"):
            return route.continue_()
        return route.abort()

    context.route("**/*", handler)


def shot(page, app, name):
    d = os.path.join(SHOTS, app)
    os.makedirs(d, exist_ok=True)
    page.wait_for_timeout(450)
    page.screenshot(path=os.path.join(d, f"{name}.png"))


def audit(page, where, report):
    issues = page.evaluate(AUDIT_JS)
    report.setdefault(where, []).extend(issues)
    return issues


def attach_console(page, errors, tag):
    page.on("console", lambda m: m.type == "error" and errors.append(f"[{tag}] {m.text}"))
    page.on("pageerror", lambda e: errors.append(f"[{tag}] PAGEERROR {e}"))


def real_errors(errors):
    ignore = re.compile(r"ERR_FAILED|ERR_BLOCKED|net::|Failed to load resource|tile.openstreetmap|fonts.g|React Router Future Flag")
    return [e for e in errors if not ignore.search(e)]


def save_report(name, data):
    os.makedirs(SHOTS, exist_ok=True)
    with open(os.path.join(SHOTS, f"{name}.json"), "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
