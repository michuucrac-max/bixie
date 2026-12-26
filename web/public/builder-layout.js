const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

/**
 * Finds a free rectangle for a new Studio object.
 * Coordinates use the same units as the editor: X/width in percent, Y/height in px.
 */
export function findAvailableBlockLayout(blocks = [], options = {}) {
  const width = clamp(options.width ?? 70, 5, 100);
  const height = clamp(options.height ?? 120, 30, 2400);
  const preferredX = clamp(options.x ?? 8, 0, 100 - width);
  const selectedIndex = Number.isInteger(options.selectedIndex) ? options.selectedIndex : -1;
  const selected = selectedIndex >= 0 ? blocks[selectedIndex]?.layout : null;
  const gapX = 1.5;
  const gapY = 14;
  const occupied = (Array.isArray(blocks) ? blocks : []).map(block => {
    const layout = block?.layout;
    if (!layout) return null;
    const x = clamp(layout.x, 0, 100);
    const w = clamp(layout.width, 5, 100 - x);
    return {
      x,
      y: clamp(layout.y, 0, 30000),
      width: w,
      height: clamp(layout.height, 30, 2400)
    };
  }).filter(Boolean);

  const collides = candidate => occupied.some(item =>
    candidate.x < item.x + item.width + gapX &&
    candidate.x + candidate.width + gapX > item.x &&
    candidate.y < item.y + item.height + gapY &&
    candidate.y + candidate.height + gapY > item.y
  );

  const maxBottom = occupied.reduce((value, item) => Math.max(value, item.y + item.height), 40);
  const maxSearchY = Math.min(30000, Math.max(960, maxBottom + height + 180));
  const stepY = Math.max(30, Math.min(64, Math.round(height * 0.45)));
  const xValues = new Set([preferredX, 4, 8, 12, 20, 28, 36, 44, 52, 60, 68, 76, 84]);
  for (let x = 4; x <= 100 - width - 2; x += 2) xValues.add(x);
  if (selected) {
    const selectedX = clamp(selected.x, 0, 100);
    const selectedWidth = clamp(selected.width, 5, 100 - selectedX);
    xValues.add(clamp(selectedX + selectedWidth + gapX, 0, 100 - width));
    xValues.add(clamp(selectedX - width - gapX, 0, 100 - width));
    xValues.add(clamp(selectedX, 0, 100 - width));
  }
  const xs = [...xValues].map(x => clamp(x, 0, 100 - width));
  const yValues = new Set([0, 40, 48, 80]);
  for (let y = 0; y <= maxSearchY; y += stepY) yValues.add(y);
  if (selected) {
    const selectedY = clamp(selected.y, 0, 30000);
    const selectedHeight = clamp(selected.height, 30, 2400);
    yValues.add(clamp(selectedY - height - gapY, 0, 30000));
    yValues.add(clamp(selectedY + selectedHeight + gapY, 0, 30000));
    yValues.add(selectedY);
    yValues.add(clamp(selectedY + selectedHeight / 2 - height / 2, 0, 30000));
  }

  const candidates = [];
  for (const y of yValues) for (const x of xs) {
    const candidate = { x, y, width, height };
    if (collides(candidate)) continue;
    const score = selected
      ? Math.abs((x + width / 2) - (Number(selected.x) + Number(selected.width) / 2)) * 3 +
        Math.abs((y + height / 2) - (Number(selected.y) + Number(selected.height) / 2))
      : y * 100 + Math.abs(x - preferredX);
    candidates.push({ candidate, score });
  }
  candidates.sort((left, right) => left.score - right.score);
  if (candidates.length) return candidates[0].candidate;

  return {
    x: preferredX,
    y: Math.min(30000, maxBottom + gapY),
    width,
    height
  };
}

if (typeof window !== "undefined") {
  window.BixieBlockLayout = Object.freeze({ findAvailableBlockLayout });
}
