import { describe, expect, it } from 'vite-plus/test';
import { type AABB, overlaps, rectBounds } from '../src';

const rect = { x: 10, y: 20, w: 30, h: 40 };

function box(cx: number, cy: number): AABB {
  return { cx, cy, hw: 5, hh: 5 };
}

describe('rectBounds', () => {
  it('returns left/right/top/bottom from x/y/w/h', () => {
    expect(rectBounds(rect)).toEqual({ left: 10, right: 40, top: 20, bottom: 60 });
  });
});

describe('overlaps', () => {
  it('is true when the box center is inside the rect', () => {
    expect(overlaps(box(25, 40), rect)).toBe(true);
  });

  it('is false when the box is far away', () => {
    expect(overlaps(box(200, 200), rect)).toBe(false);
  });

  it('is false when the box right edge touches the rect left edge', () => {
    expect(overlaps(box(5, 40), rect)).toBe(false);
  });

  it('is false when the box left edge touches the rect right edge', () => {
    expect(overlaps(box(45, 40), rect)).toBe(false);
  });

  it('is false when the box bottom edge touches the rect top edge', () => {
    expect(overlaps(box(25, 15), rect)).toBe(false);
  });

  it('is false when the box top edge touches the rect bottom edge', () => {
    expect(overlaps(box(25, 65), rect)).toBe(false);
  });

  it('is true when the box sinks in by one unit on each side', () => {
    expect(overlaps(box(6, 40), rect)).toBe(true);
    expect(overlaps(box(44, 40), rect)).toBe(true);
    expect(overlaps(box(25, 16), rect)).toBe(true);
    expect(overlaps(box(25, 64), rect)).toBe(true);
  });
});
