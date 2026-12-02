import { describe, expect, it } from 'vitest';
import { IntroInputGuard, createIntroSession, markIntroPlayed, shouldPlayIntro, type IntroStorage } from '../src/ui/logoIntro';

const KEY = 'bugSquash.introPlayed';
const mem = (init: Record<string, string> = {}): IntroStorage & { data: Record<string, string> } => {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};
const throwing: IntroStorage = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
};

describe('shouldPlayIntro', () => {
  it('missing key -> plays', () => expect(shouldPlayIntro(mem(), KEY)).toBe(true));
  it("value '1' -> skips", () => expect(shouldPlayIntro(mem({ [KEY]: '1' }), KEY)).toBe(false));
  it('other value -> plays', () => expect(shouldPlayIntro(mem({ [KEY]: '0' }), KEY)).toBe(true));
  it('getItem throws -> plays', () => expect(shouldPlayIntro(throwing, KEY)).toBe(true));
  it('null storage -> plays', () => expect(shouldPlayIntro(null, KEY)).toBe(true));
});

describe('markIntroPlayed', () => {
  it("writes '1' so the next check skips", () => {
    const s = mem();
    markIntroPlayed(s, KEY);
    expect(s.data[KEY]).toBe('1');
    expect(shouldPlayIntro(s, KEY)).toBe(false);
  });
  it('setItem throws -> does not throw', () => expect(() => markIntroPlayed(throwing, KEY)).not.toThrow());
  it('null storage -> does not throw', () => expect(() => markIntroPlayed(null, KEY)).not.toThrow());
});

describe('IntroInputGuard', () => {
  it('before begin -> blocks nothing', () => expect(new IntroInputGuard().blocks(0)).toBe(false));
  it('while the intro is up -> blocks', () => {
    const g = new IntroInputGuard();
    g.begin();
    expect(g.blocks(10_000)).toBe(true);
  });
  it('released after a skip -> blocks only for guardMs', () => {
    const g = new IntroInputGuard();
    g.begin();
    g.release(1000, true, 250);
    expect(g.blocks(1249)).toBe(true);
    expect(g.blocks(1250)).toBe(false);
  });
  it('released without a skip -> stops blocking immediately', () => {
    const g = new IntroInputGuard();
    g.begin();
    g.release(1000, false, 250);
    expect(g.blocks(1001)).toBe(false);
  });
});

describe('createIntroSession', () => {
  const make = () => {
    const st = mem();
    return { st, s: createIntroSession(st, KEY, 250) };
  };
  it('play() rejected before playing -> not marked', () => {
    const { st, s } = make();
    expect(s.end('error')).toBe(true);
    expect(st.data[KEY]).toBeUndefined();
    expect(s.marked).toBe(false);
  });
  it('start timeout -> not marked and no post-guard', () => {
    const { st, s } = make();
    s.end('startTimeout');
    expect(st.data[KEY]).toBeUndefined();
    expect(s.postGuardMs()).toBe(0);
  });
  it('error event before playing -> not marked', () => {
    const { st, s } = make();
    s.end('error');
    expect(st.data[KEY]).toBeUndefined();
  });
  it('playing -> marked once', () => {
    const writes: string[] = [];
    const st: IntroStorage = { getItem: () => null, setItem: (k) => void writes.push(k) };
    const s = createIntroSession(st, KEY, 250);
    s.onPlaying();
    s.onPlaying();
    expect(writes).toEqual([KEY]);
    expect(s.marked).toBe(true);
  });
  it('second end after a skip -> ignored and first reason kept', () => {
    const { s } = make();
    expect(s.end('skip')).toBe(true);
    expect(s.end('ended')).toBe(false);
    expect(s.reason).toBe('skip');
    expect(s.postGuardMs()).toBe(250);
  });
  it('maxTime after ended -> ignored', () => {
    const { s } = make();
    s.end('ended');
    expect(s.end('maxTime')).toBe(false);
    expect(s.reason).toBe('ended');
    expect(s.postGuardMs()).toBe(0);
  });
  it('playing arrives after the start timeout ended it -> not marked', () => {
    const { st, s } = make();
    s.end('startTimeout');
    s.onPlaying();
    expect(st.data[KEY]).toBeUndefined();
    expect(s.marked).toBe(false);
  });
  it('skip after playing -> marked and guard applies', () => {
    const { st, s } = make();
    s.onPlaying();
    s.end('skip');
    expect(st.data[KEY]).toBe('1');
    expect(s.postGuardMs()).toBe(250);
  });
  it('storage throws on playing -> does not throw', () => {
    const s = createIntroSession(throwing, KEY, 250);
    expect(() => s.onPlaying()).not.toThrow();
  });
});
