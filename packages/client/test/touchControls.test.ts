import { describe, expect, it } from 'vite-plus/test';
import { createTouchControls } from '../src/game.package/touchControls';

function pointer(
  node: { emit: (event: string, data: { pointerId: number }) => void },
  event: string,
  pointerId: number,
) {
  node.emit(event, { pointerId });
}

describe('touch controls pointer interaction', () => {
  it('transfers a held pointer between buttons, outside and back, then releases', () => {
    const controls = createTouchControls();
    const [left, right, up, down] = controls.container.children[0].children;
    const jump = controls.container.children[1].children[0];
    const sample = () => controls.sample();

    pointer(left, 'pointerdown', 1);
    expect(sample().left).toBe(true);
    pointer(left, 'pointermove', 1);
    pointer(right, 'pointermove', 1);
    expect(sample().left).toBe(false);
    expect(sample().right).toBe(true);
    pointer(right, 'pointermove', 1);
    pointer(up, 'pointermove', 1);
    expect(sample().right).toBe(false);
    expect(sample().up).toBe(true);
    pointer(up, 'pointermove', 1);
    pointer(down, 'pointermove', 1);
    expect(sample().down).toBe(true);
    pointer(down, 'pointermove', 1);
    pointer(jump, 'pointermove', 1);
    expect(sample().down).toBe(false);
    expect(sample().jump).toBe(true);
    pointer(jump, 'pointerout', 1);
    expect(sample().jump).toBe(false);
    pointer(jump, 'pointermove', 1);
    expect(sample().jump).toBe(true);
    pointer(jump, 'pointerup', 1);
    expect(sample()).toEqual({ left: false, right: false, up: false, down: false, jump: false });
    controls.dispose();
  });

  it('keeps simultaneous pointers independent and releases canceled pointers', () => {
    const controls = createTouchControls();
    const [left, right] = controls.container.children[0].children;
    const jump = controls.container.children[1].children[0];

    pointer(left, 'pointerdown', 1);
    pointer(jump, 'pointerdown', 2);
    pointer(left, 'pointermove', 1);
    pointer(right, 'pointerdown', 3);
    pointer(left, 'pointerup', 1);
    expect(controls.sample().jump).toBe(true);
    expect(controls.sample().right).toBe(true);
    pointer(jump, 'pointercancel', 2);
    pointer(right, 'pointercancel', 3);
    expect(controls.sample()).toEqual({
      left: false,
      right: false,
      up: false,
      down: false,
      jump: false,
    });
    controls.dispose();
  });

  it('holds a button until every pointer on it has left', () => {
    const controls = createTouchControls();
    const [left] = controls.container.children[0].children;

    pointer(left, 'pointerdown', 1);
    pointer(left, 'pointerdown', 2);
    pointer(left, 'pointerup', 1);
    expect(controls.sample().left).toBe(true);
    pointer(left, 'pointerout', 2);
    expect(controls.sample().left).toBe(false);
    controls.dispose();
  });
});
