import type { PlayerInput } from '@kaede/shared';
import { Circle, Container, Graphics, Text, TextStyle } from 'pixi.js';

// Directional pad (bottom-left): four buttons in a diamond/cross. Smaller than
// the jump button so the diamond fits the corner and adjacent HIT areas never
// overlap. Adjacent pad buttons sit PAD_SPACING * sqrt(2) apart, so the
// no-overlap rule is PAD_SPACING * sqrt(2) >= 2 * PAD_HIT_RADIUS.
const PAD_BTN_RADIUS = 48;
const PAD_HIT_RADIUS = PAD_BTN_RADIUS * 1.25;
const PAD_SPACING = 90; // 90 * sqrt(2) ~= 127 >= 2 * 60 = 120, so hit areas clear

const JUMP_BTN_RADIUS = 64;
const JUMP_HIT_RADIUS = JUMP_BTN_RADIUS * 1.4;

// The overlay was designed on a 1280x720 canvas; now that the canvas follows
// the window (Phase 4.5 増分②), layout() re-anchors the two clusters to the
// window corners at the design offsets, and shrinks them proportionally on
// windows smaller than the design so the pad and the jump button never
// collide or leave the screen.
const DESIGN_W = 1280;
const DESIGN_H = 720;
const PAD_ANCHOR_X = 160;
const PAD_ANCHOR_Y = 160;
const JUMP_ANCHOR_X = 110;
const JUMP_ANCHOR_Y = 120;

const BTN_COLOR = 0xeceff4;
const IDLE_ALPHA = 0.35;
const PRESSED_ALPHA = 0.7;

const GLYPH_STYLE = new TextStyle({ fill: 0x10131b, fontSize: 36, fontFamily: 'sans-serif' });
const JUMP_STYLE = new TextStyle({ fill: 0x10131b, fontSize: 24, fontFamily: 'sans-serif' });

function createButton(
  cx: number,
  cy: number,
  glyph: string,
  btnRadius: number,
  hitRadius: number,
  style: TextStyle,
): { node: Container; show: (pressed: boolean) => void } {
  const node = new Container();
  node.position.set(cx, cy);

  const circle = new Graphics().circle(0, 0, btnRadius).fill(BTN_COLOR);
  circle.alpha = IDLE_ALPHA;

  const label = new Text({ text: glyph, style });
  label.anchor.set(0.5);
  label.alpha = IDLE_ALPHA;

  node.addChild(circle, label);

  node.eventMode = 'static';
  node.hitArea = new Circle(0, 0, hitRadius);

  const show = (pressed: boolean) => {
    circle.alpha = pressed ? PRESSED_ALPHA : IDLE_ALPHA;
    label.alpha = pressed ? PRESSED_ALPHA : IDLE_ALPHA;
  };

  return { node, show };
}

type Button = ReturnType<typeof createButton>;

function trackPointers(buttons: Button[]): {
  pressed: (button: Button) => boolean;
  dispose: () => void;
} {
  const held = new Map<number, Button | null>();
  const pressed = (button: Button) => [...held.values()].includes(button);
  const refresh = () => {
    for (const button of buttons) button.show(pressed(button));
  };
  const hold = (id: number, button: Button | null) => {
    held.set(id, button);
    refresh();
  };
  const release = ({ pointerId }: { pointerId: number }) => {
    held.delete(pointerId);
    refresh();
  };

  for (const button of buttons) {
    button.node.on('pointerdown', ({ pointerId }) => hold(pointerId, button));
    button.node.on('pointermove', ({ pointerId }) => {
      if (held.has(pointerId)) hold(pointerId, button);
    });
    button.node.on('pointerout', ({ pointerId }) => {
      if (held.get(pointerId) === button) hold(pointerId, null);
    });
    button.node.on('pointerup', release);
    button.node.on('pointerupoutside', release);
    button.node.on('pointercancel', release);
  }
  globalThis.addEventListener?.('pointercancel', release);

  return {
    pressed,
    dispose: () => globalThis.removeEventListener?.('pointercancel', release),
  };
}

export function createTouchControls(): {
  container: Container;
  layout(width: number, height: number): void;
  sample(): PlayerInput;
  dispose(): void;
} {
  const container = new Container();

  const pad = new Container();
  const jumpCluster = new Container();

  const padBtn = (dx: number, dy: number, glyph: string) =>
    createButton(dx, dy, glyph, PAD_BTN_RADIUS, PAD_HIT_RADIUS, GLYPH_STYLE);

  const left = padBtn(-PAD_SPACING, 0, '◀');
  const right = padBtn(PAD_SPACING, 0, '▶');
  const up = padBtn(0, -PAD_SPACING, '▲');
  const down = padBtn(0, PAD_SPACING, '▼');
  const jump = createButton(0, 0, 'JUMP', JUMP_BTN_RADIUS, JUMP_HIT_RADIUS, JUMP_STYLE);

  pad.addChild(left.node, right.node, up.node, down.node);
  jumpCluster.addChild(jump.node);
  container.addChild(pad, jumpCluster);

  const pointers = trackPointers([left, right, up, down, jump]);

  return {
    container,
    layout(width, height) {
      // Cap at 1: larger windows keep the design size (the buttons serve
      // thumb reach, not display area); smaller ones shrink proportionally.
      const t = Math.min(1, width / DESIGN_W, height / DESIGN_H);
      pad.scale.set(t);
      pad.position.set(PAD_ANCHOR_X * t, height - PAD_ANCHOR_Y * t);
      jumpCluster.scale.set(t);
      jumpCluster.position.set(width - JUMP_ANCHOR_X * t, height - JUMP_ANCHOR_Y * t);
    },
    sample: () => ({
      left: pointers.pressed(left),
      right: pointers.pressed(right),
      up: pointers.pressed(up),
      down: pointers.pressed(down),
      jump: pointers.pressed(jump),
    }),
    dispose: () => {
      pointers.dispose();
      container.destroy({ children: true });
    },
  };
}
