import { describe, expect, it } from 'vite-plus/test';
import { type AABB, overlaps, rectBounds } from '../src';

const rect = { x: 10, y: 20, w: 30, h: 40 };

function box(cx: number, cy: number): AABB {
  return { cx, cy, hw: 5, hh: 5 };
}

describe('rectBounds', () => {
  it('derives left/right/top/bottom from x/y/w/h', () => {
    expect(rectBounds(rect)).toEqual({ left: 10, right: 40, top: 20, bottom: 60 });
  });
});

describe('overlaps', () => {
  it('is true when the box centre is inside the rect', () => {
    expect(overlaps(box(25, 40), rect)).toBe(true);
  });

  it('is false when the box is entirely apart', () => {
    expect(overlaps(box(200, 200), rect)).toBe(false);
  });

  it('is false when edges merely touch', () => {
    expect(overlaps(box(5, 40), rect)).toBe(false);
    expect(overlaps(box(45, 40), rect)).toBe(false);
    expect(overlaps(box(25, 15), rect)).toBe(false);
    expect(overlaps(box(25, 65), rect)).toBe(false);
  });

  it('is true when the box intrudes by one unit', () => {
    expect(overlaps(box(6, 40), rect)).toBe(true);
    expect(overlaps(box(44, 40), rect)).toBe(true);
    expect(overlaps(box(25, 16), rect)).toBe(true);
    expect(overlaps(box(25, 64), rect)).toBe(true);
  });
});
