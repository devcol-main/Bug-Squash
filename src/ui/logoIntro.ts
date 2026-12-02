// DevCol 로고 인트로 (Task 012). 탭 세션(sessionStorage)당 1회, 전체 화면 오버레이.
// 위쪽(순수): 저장소를 주입받는 재생 여부 판정/기록, 입력 차단 상태. DOM 없이 테스트 가능.
// 아래쪽(DOM): 오버레이를 만들고 사라지면 resolve하는 playLogoIntro.

/** sessionStorage의 일부. null이면 사용 불가 환경. */
export interface IntroStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** window.sessionStorage 접근 자체가 던질 수 있다(쿠키 차단 등). 실패하면 null. */
export function sessionIntroStorage(): IntroStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** 인트로를 재생해야 하는가. 값이 '1'일 때만 건너뛴다. 읽기 실패/저장소 없음은 처음 본 것으로 친다. */
export function shouldPlayIntro(storage: IntroStorage | null, key: string): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(key) !== '1';
  } catch {
    return true;
  }
}

/** 재생했다고 기록한다. 쓰기 실패는 무시. */
export function markIntroPlayed(storage: IntroStorage | null, key: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, '1');
  } catch {
    // 무시: 다음 로드에서 한 번 더 보일 뿐
  }
}

/**
 * 인트로 입력 차단 상태. 인트로가 떠 있는 동안(begin ~ release)과, 건너뛰기로 끝난 경우 release 후 guardMs 동안 막는다.
 * 시간은 호출자가 now(ms)로 넘긴다.
 */
export class IntroInputGuard {
  private active = false;
  private until = 0;

  begin(): void {
    this.active = true;
  }

  /** 오버레이가 사라졌다. 건너뛰기였다면 guardMs 동안 후속 이벤트를 더 막는다. */
  release(now: number, skipped: boolean, guardMs: number): void {
    this.active = false;
    this.until = skipped ? now + guardMs : 0;
  }

  blocks(now: number): boolean {
    return this.active || now < this.until;
  }
}

export type IntroEndReason = 'ended' | 'skip' | 'error' | 'startTimeout' | 'maxTime';

export interface IntroSession {
  /** 영상이 실제로 재생을 시작했다. 이미 끝난 뒤(예: startTimeout 후)에 오면 기록하지 않는다. */
  onPlaying(): void;
  /** 끝낸다. 처음 호출일 때만 true. 이후 호출은 무시되고 처음 이유가 유지된다. */
  end(reason: IntroEndReason): boolean;
  /** 처음 end의 이유. 아직 안 끝났으면 null. */
  readonly reason: IntroEndReason | null;
  /** 이 세션이 기록을 썼는가 */
  readonly marked: boolean;
  /** 끝난 뒤 후속 입력을 더 막아야 하는 시간(ms). 건너뛰기만 guardMs, 나머지는 0. */
  postGuardMs(): number;
}

/** 인트로의 끝/기록 상태. 기록은 playing에서만, 한 번만. DOM 이벤트는 playLogoIntro가 여기로 전달한다. */
export function createIntroSession(storage: IntroStorage | null, key: string, guardMs: number): IntroSession {
  let reason: IntroEndReason | null = null;
  let marked = false;
  return {
    onPlaying(): void {
      if (reason !== null || marked) return;
      marked = true;
      markIntroPlayed(storage, key);
    },
    end(r: IntroEndReason): boolean {
      if (reason !== null) return false;
      reason = r;
      return true;
    },
    get reason() {
      return reason;
    },
    get marked() {
      return marked;
    },
    postGuardMs(): number {
      return reason === 'skip' ? guardMs : 0;
    },
  };
}

export interface LogoIntroOptions {
  /** 영상 URL (Vite 에셋 import 결과) */
  videoUrl: string;
  storage: IntroStorage | null;
  playedKey: string;
  startTimeoutMs: number;
  maxMs: number;
  fadeMs: number;
  guardMs: number;
  /** 끝나는 시점에 평가한다. true면 페이드 없이 바로 제거. */
  reducedMotion: () => boolean;
}

function hasModifier(k: KeyboardEvent): boolean {
  return k.ctrlKey || k.metaKey || k.altKey || k.key === 'Shift' || k.key === 'Control' || k.key === 'Alt' || k.key === 'Meta';
}

const BLOCKED_EVENTS = ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup'] as const;

/**
 * 인트로를 재생하고, 오버레이가 DOM에서 사라지면 resolve한다 (reject하지 않는다).
 * 이미 봤으면 아무것도 만들지 않고 바로 resolve.
 *
 * 입력 격리: window 캡처 단계 리스너가 인트로 중(그리고 건너뛰기 후 guardMs)의 포인터/키/클릭을
 * stopImmediatePropagation으로 삼킨다. 캡처 단계는 게임의 어떤 버블 리스너(window, canvas, 버튼)보다 먼저라서
 * 등록 순서와 무관하다. 건너뛰기 판정도 이 리스너가 직접 한다(오버레이 자신의 리스너는 캡처에 막혀 호출되지 않으므로).
 */
export function playLogoIntro(opts: LogoIntroOptions): Promise<void> {
  if (!shouldPlayIntro(opts.storage, opts.playedKey)) return Promise.resolve();

  return new Promise<void>((resolve) => {
    const guard = new IntroInputGuard();
    const session = createIntroSession(opts.storage, opts.playedKey, opts.guardMs);
    guard.begin();

    // 포커스가 남은 버튼이 있으면 Space/Enter keyup이 click으로 이어질 수 있다.
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) active.blur();

    const overlay = document.createElement('div');
    overlay.className = 'logo-intro';
    overlay.setAttribute('role', 'img');
    overlay.setAttribute('aria-label', 'DevCol intro');
    const video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    video.setAttribute('aria-hidden', 'true');
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.src = opts.videoUrl;
    const hint = document.createElement('div');
    hint.className = 'logo-intro-skip';
    hint.textContent = 'Tap to skip';
    overlay.append(video, hint);

    let startTimer: ReturnType<typeof setTimeout> | null = null;
    let maxTimer: ReturnType<typeof setTimeout> | null = null;

    const onBlocked = (e: Event): void => {
      if (!guard.blocks(performance.now())) return;
      e.stopImmediatePropagation();
      if (session.reason !== null) {
        // 페이드 중 / 건너뛰기 직후: 삼키기만 한다(수식 키 조합은 기본 동작을 살린다)
        if (e.type === 'pointerdown' || e.type === 'pointerup' || e.type === 'keyup') e.preventDefault();
        else if (e.type === 'keydown' && !hasModifier(e as KeyboardEvent)) e.preventDefault();
        return;
      }
      if (e.type === 'pointerdown') {
        e.preventDefault();
        end('skip');
      } else if (e.type === 'keydown') {
        const k = e as KeyboardEvent;
        // 새로고침/단축키(Ctrl/Cmd/Alt 조합)와 수식 키 단독은 건너뛰기로 치지 않고 기본 동작도 막지 않는다.
        if (hasModifier(k)) return;
        k.preventDefault();
        end('skip');
      } else if (e.type === 'keyup') {
        e.preventDefault();
      }
    };

    const removeListeners = (): void => {
      for (const t of BLOCKED_EVENTS) window.removeEventListener(t, onBlocked, true);
    };

    const cleanup = (): void => {
      overlay.remove();
      video.removeAttribute('src');
      video.load(); // 디코더 해제
      const postMs = session.postGuardMs();
      guard.release(performance.now(), postMs > 0, postMs);
      // 건너뛰기면 후속 이벤트를 postMs 동안 더 삼킨 뒤 해제한다. guard.blocks가 시간을 직접 보므로 여유 시간은 필요 없다.
      if (postMs > 0) setTimeout(removeListeners, postMs);
      else removeListeners();
      resolve();
    };

    function end(reason: IntroEndReason): void {
      if (!session.end(reason)) return;
      if (startTimer !== null) clearTimeout(startTimer);
      if (maxTimer !== null) clearTimeout(maxTimer);
      video.pause();
      if (opts.reducedMotion() || opts.fadeMs <= 0) {
        cleanup();
        return;
      }
      // 페이드 중에도 오버레이와 guard(active)가 입력을 막는다. 포인터는 오버레이가 받고 window 캡처 리스너가 삼킨다.
      overlay.style.transition = `opacity ${opts.fadeMs}ms linear`;
      void overlay.offsetWidth; // transition 적용 후 클래스 변경
      overlay.classList.add('is-out');
      setTimeout(cleanup, opts.fadeMs);
    }

    for (const t of BLOCKED_EVENTS) window.addEventListener(t, onBlocked, true);

    video.addEventListener('playing', () => {
      session.onPlaying();
      if (startTimer !== null) clearTimeout(startTimer);
      startTimer = null;
    }, { once: true });
    video.addEventListener('ended', () => end('ended'));
    video.addEventListener('error', () => end('error'));
    startTimer = setTimeout(() => end('startTimeout'), opts.startTimeoutMs);
    maxTimer = setTimeout(() => end('maxTime'), opts.maxMs);

    document.body.appendChild(overlay);
    try {
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => end('error'));
    } catch {
      end('error');
    }
  });
}
