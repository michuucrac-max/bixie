const COURSE_PATTERNS = Object.freeze({
  8: Object.freeze([
    Object.freeze([2, 2, 2, 2]),
    Object.freeze([1, 2, 2, 2, 1])
  ])
});

export function getBabelMasonryUnitCount() {
  return 8;
}

export function getBabelMasonryPattern(courseIndex = 0) {
  return [...COURSE_PATTERNS[8][Math.abs(Math.floor(Number(courseIndex) || 0)) % 2]];
}

/**
 * Builds a narrow, alternating tower: two broad bricks, then a centered
 * stretcher with small closures. Oldest courses form the wider foundation.
 */
export function buildBabelMasonryCourses(oldestFirstBlocks) {
  const source = Array.isArray(oldestFirstBlocks) ? oldestFirstBlocks : [];
  const courses = [];
  let offset = 0;
  let courseIndex = 0;
  while (offset < source.length) {
    const pattern = getBabelMasonryPattern(courseIndex);
    const courseBlocks = source.slice(offset, offset + pattern.length);
    const bricks = courseBlocks.map((block, index) => ({
      block,
      index: offset + index,
      span: pattern[index],
      kind: pattern[index] === 1 ? "closure" : "stretcher"
    }));
    courses.push({
      index: courseIndex,
      unitCount: 8,
      spans: pattern.slice(0, courseBlocks.length),
      bricks,
      isComplete: courseBlocks.length === pattern.length
    });
    offset += courseBlocks.length;
    courseIndex += 1;
  }
  return courses;
}
