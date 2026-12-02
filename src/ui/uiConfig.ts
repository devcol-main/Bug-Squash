import { DEFAULT_CONFIG } from '../core/config';

// Bug Squash UI 튜닝 수치와 localStorage 키. (Stack Up uiConfig를 복사해 수정)
export const UI_CONFIG = {
  /** 게임 오버 직후 이 시간(초) 동안 입력(재시작)을 무시한다. core config의 값을 그대로 쓴다. */
  gameOverInputLockSec: DEFAULT_CONFIG.gameOverInputLock,
  /** 프레임 dt 상한(초). core의 이벤트 버퍼(256) 용량 전제와 맞춘다. */
  maxFrameDt: 0.1,
  /** 리더보드에 표시하는 항목 수. */
  leaderboardSize: 10,
  /** 폰트 로드를 기다리는 최대 시간(ms). 넘기면 폴백 폰트로 그냥 시작한다. */
  fontTimeoutMs: 1500,
  /** document.fonts.load에 넘기는 폰트 스펙. */
  fontSpec: '800 16px "JetBrains Mono"',
  bestKey: 'bugSquash.best',
  /** 공통 프로필로 옮기기 전의 옛 닉네임 키. 가져오기만 하고 쓰지 않는다. */
  legacyNicknameKey: 'bugSquash.nickname',
  reducedMotionKey: 'bugSquash.reducedMotion',
  vibrationKey: 'bugSquash.vibration',
  leaderboardKey: 'bugSquash.leaderboard',
  /** 데이터 초기화 확인 대기 시간(ms). 지나면 첫 단계로 돌아간다. */
  resetConfirmMs: 3000,
  /** 로고 인트로를 이미 봤는지 기록하는 sessionStorage 키 (탭 세션당 1회). Reset data는 이 키를 지우지 않는다. */
  introPlayedKey: 'bugSquash.introPlayed',
  /** 인트로 영상이 이 시간(ms) 안에 재생을 시작하지 못하면 포기하고 오버레이를 걷는다. */
  introStartTimeoutMs: 2500,
  /** 인트로 전체 안전 상한(ms). 영상이 멈추거나 ended가 안 와도 이 시간 뒤에는 반드시 끝낸다. */
  introMaxMs: 8000,
  /** 인트로 오버레이 페이드아웃 시간(ms). 축소 모드에서는 페이드 없이 바로 제거한다. */
  introFadeMs: 300,
  /** 건너뛰기 직후 이 시간(ms) 동안 포인터/키 후속 이벤트를 삼켜 게임 시작으로 이어지지 않게 한다. */
  introGuardMs: 250,
} as const;
