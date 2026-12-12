import { describe, expect, it } from 'vite-plus/test';
import { normalizeSingleLineText } from '../src/text';

describe('normalizeSingleLineText', () => {
  it('結合文字で組んだ文字は合成済みの文字と同じ結果になる(NFC)', () => {
    expect(normalizeSingleLineText('が', 3)).toEqual({ ok: true, text: 'が' });
    expect(normalizeSingleLineText('が', 3)).toEqual({ ok: true, text: 'が' });
    expect(normalizeSingleLineText('é', 3)).toEqual({ ok: true, text: 'é' });
  });

  it('空白の連なりは 1 つにまとめ、前後の空白は削る', () => {
    expect(normalizeSingleLineText('  a \t\n b  ', 10)).toEqual({ ok: true, text: 'a b' });
  });

  it('空白だけの入力と空の入力は empty', () => {
    expect(normalizeSingleLineText(' \t\n ', 10)).toEqual({ ok: false, reason: 'empty' });
    expect(normalizeSingleLineText('', 10)).toEqual({ ok: false, reason: 'empty' });
  });

  it('Unicode のカテゴリ C(制御文字・書式文字)を含む入力は forbidden-characters', () => {
    for (const raw of ['a\u0007b', 'a‮b', 'a​b']) {
      expect(normalizeSingleLineText(raw, 10)).toEqual({
        ok: false,
        reason: 'forbidden-characters',
      });
    }
  });

  it('上限は UTF-16 の単位ではなくコードポイントで数える(サロゲートペア)', () => {
    expect(normalizeSingleLineText('𠮷𠮷𠮷', 3)).toEqual({ ok: true, text: '𠮷𠮷𠮷' });
    expect(normalizeSingleLineText('𠮷𠮷𠮷𠮷', 3)).toEqual({ ok: false, reason: 'too-long' });
  });

  it('正規化前の長さが上限のちょうど 4 倍なら正規化まで進む', () => {
    const raw = `${' '.repeat(5)}abc${' '.repeat(4)}`;
    expect(raw.length).toBe(12);
    expect(normalizeSingleLineText(raw, 3)).toEqual({ ok: true, text: 'abc' });
  });

  it('正規化前の長さが上限の 4 倍を超えると、空白を削れば収まる入力でも too-long', () => {
    const raw = `${' '.repeat(5)}abc${' '.repeat(5)}`;
    expect(raw.length).toBe(13);
    expect(normalizeSingleLineText(raw, 3)).toEqual({ ok: false, reason: 'too-long' });
  });
});
