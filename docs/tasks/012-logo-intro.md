# Task 012: DevCol 로고 인트로 (탭 세션당 1회)

상태: 구현 완료 (사람 확인 대기)
작성일: 2026-12-02
기준: `main` 64daf86
브랜치: `task/012-logo-intro`
규칙: `CLAUDE.md`

## 한 줄 요약
게임 페이지를 **브라우저 탭 세션에서 처음 열 때 한 번만** DevCol 로고 인트로 영상(5초)을 전체 화면 오버레이로 보여 주고, 끝나면 원래 타이틀 화면이 그대로 드러난다.

## 사용자 요청 (2026-12-02)
- 원본: `DevCol Logo Intro.mp4` (1280×720, 24fps, 5.04초, 186KB, 오디오 트랙은 -91dB 무음)
- "게임 처음 실행할 때만 나오게" → 사용자 결정: **브라우저 탭 세션당 1번** (sessionStorage). 같은 탭에서 새로고침·재방문해도 다시 안 나오고, 새 탭/창이면 다시 나온다. 게임오버 후 재시작에는 당연히 안 나온다.
- 네 게임(Melon Merge, Stack Up, Bug Squash, Jet Rush) 모두 같은 동작. 이 리포는 Bug Squash 담당.

## 에셋
- `src/assets/devcol-intro.mp4` (메인 세션이 준비해 둠, 44,465바이트): 원본에서 로고 주변 768×432 가운데 잘라냄(세로 9:16 iframe에서도 로고가 읽히게), H.264 main CRF 28, 오디오 제거, faststart, 메타데이터 제거. 빌드 300KB 한도 때문.
- `docs/assets.md`에 기록: DevCol 소유 (원본 `DevCol Logo Intro.mp4`, 변환 방법), Apache-2.0 대상 아님.
- 코드에서는 `import introUrl from '../assets/devcol-intro.mp4'` 처럼 Vite 에셋으로 가져온다(해시 파일명, `./assets/...` 상대 경로).

## 동작
- 저장 키 `bugSquash.introPlayed` (`UI_CONFIG`에 둔다), **sessionStorage**. 값이 `'1'`이면 인트로를 아예 만들지 않는다(영상 요소도 만들지 않음 → 다운로드 없음).
- sessionStorage 접근은 항상 try/catch. 읽기 실패 → 재생한다(처음으로 본다). 쓰기 실패는 무시.
- 기록 시점: 영상이 실제로 재생을 시작했을 때(`playing`) `'1'`을 쓴다. 재생 자체가 안 됐으면 기록하지 않는다(다음 로드에서 다시 시도).
- 영상: `muted` + `playsInline` + `autoplay` + `preload="auto"`, 소리 없음. `object-fit: contain`, 오버레이 바탕색 `#10110f`(영상 바탕과 같음), 화면 전체(`position: fixed; inset: 0`), 모든 게임 UI보다 위(z-index).
- 끝나는 조건 (어느 것이든 먼저): `ended`, 건너뛰기(포인터 다운·아무 키), `play()` reject 또는 `error`, 시작 대기 시간(`introStartTimeoutMs` 2500) 안에 재생 시작 안 됨, 안전 상한(`introMaxMs` 8000).
- 끝나면 오버레이를 `introFadeMs`(300) 동안 페이드아웃 후 DOM에서 제거. 모션 줄이기(이 게임의 축소 모드 판정 또는 `prefers-reduced-motion`)면 페이드 없이 바로 제거. 영상 `src`도 비워서 디코더를 놓아준다.
- 인트로가 떠 있는 동안 입력이 게임으로 새지 않는다: 포인터·키 입력이 타이틀의 시작, 음소거/옵션 버튼, 조작으로 이어지지 않는다. 건너뛰기 제스처의 후속 이벤트(같은 탭의 pointerup/click, 키 반복)도 `introGuardMs`(250) 동안 삼켜서, 건너뛰기 탭이 곧바로 게임 시작으로 이어지지 않게 한다. 인트로가 끝난 뒤의 입력은 평소대로 동작해야 한다(오디오 언락 포함).
- 게임 자체 부팅(렌더러, 루프, 타이틀)은 인트로와 상관없이 평소처럼 진행된다 — 오버레이가 위에 덮을 뿐. 인트로 때문에 게임 시작이 막히거나 늦어지면 안 된다.
- 화면 텍스트: 오른쪽 아래 작은 `Tap to skip` 하나(영어, 반투명, 게임 글꼴 아니어도 됨). 접근성: 오버레이에 `aria-label="DevCol intro"`, 영상은 `aria-hidden`.
- 옵션의 Reset data는 이 키를 지우지 않는다.
- 이 게임 고유 처리: window의 pointerdown/keydown과 src/input/KeyboardInput의 keydown이 인트로 중에 반응하지 않아야 한다. scripts/capture-media.mjs(npm run media)가 인트로에 가려지지 않게, 필요하면 캡처 쪽에서 sessionStorage 키를 미리 넣는다.

## 구현 위치
- `src/ui/logoIntro.ts`: 재생 여부 판정·기록 같은 순수 함수(저장소를 주입받음, DOM 없이 테스트 가능) + DOM 오버레이를 만들고 끝나면 Promise를 resolve하는 함수.
- `src/main.ts`: 부팅 초반에 한 번 호출. CSS는 `src/ui/ui.css`.
- 수치는 `src/ui/uiConfig.ts`.

## 하위 작업 순서
1. 인트로 구현 (logoIntro.ts + 테스트, main.ts 연결, CSS, uiConfig) — 에셋은 이미 있음
2. 마무리: `docs/assets.md`, README(영·한) 한 줄, `docs/site-integration.md` 산출물 언급(있으면), 이 명세 체크리스트, build + `verify-build.sh`, 브라우저 확인

## 완료 조건
### 자동 검증
- [x] `npm run check` 통과 (재생 여부 판정·기록 시점·저장소 예외 순수 로직 테스트 포함)
- [x] `npm run build` 후 300KB 이하, `bash scripts/verify-build.sh` 통과
- [x] 브라우저: 첫 로드에 인트로 → 끝나면 타이틀, 같은 탭 새로고침에 인트로 없음, 건너뛰기 탭이 게임을 시작하지 않음, 콘솔 오류 없음

### 수동 확인 (사람)
- [ ] 모바일(iOS Safari 포함) 자동재생, 탭으로 건너뛰기
- [ ] devcol.net iframe 안에서의 모습

## 범위 밖
- 인트로 사운드 (원본도 무음)
- 다른 게임 리포 수정

## 명세와 다른 점
- 오버레이에 `aria-label`과 함께 `role="img"`를 붙였다.
- Ctrl/Cmd/Alt 조합과 수식 키(Shift/Ctrl/Alt/Meta) 단독 입력은 건너뛰기로 치지 않는다(이벤트는 게임으로 가지 않고, 조합키의 브라우저 기본 동작은 살려 둔다).
- `touchend`는 일부러 막지 않는다(오디오 언락 리스너에만 닿는다).
- 자연 종료 뒤 페이드 중의 입력도 삼킨다.
- 숨겨진 탭에서 로드되면 시작 대기 시간(2500ms)에 걸려 끝나고, 기록은 남지 않는다.

## 브라우저 확인 결과 (메인 세션)
- 인트로 재생과 키 기록, 같은 탭 새로고침 시 인트로 없음, 건너뛰기 탭이 페이드아웃만 하고 게임을 시작하지 않음, 다음 탭에서 게임 시작. 콘솔 오류는 로컬 `/t.js` 404뿐.
