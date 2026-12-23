# 책췍 모바일 웹 실행과 확인

## 홈 화면 설치

HTTPS에서 /manifest.webmanifest와 /icons/chaekchaek-{180,192,512}.png를 정적 파일로 제공한다.
설치한 앱은 /intro에서 시작하고, 일반 브라우저와 같은 라우터와 API를 사용한다.
개인 서재와 인증 응답을 별도로 캐시하지 않는다. 오프라인 실행은 지원하지 않는다.

## 앱 내 WebView

1. 호스트는 허용한 책췍 HTTPS 출처의 /intro를 연다. 사용자 에이전트 끝에 공백과 ChaekchaekWebView/1을 붙인다. 설정하기 어려우면 /intro?webview=1로 진입한다. 쿼리 방식은 같은 탭의 sessionStorage에 의존한다.
2. 내부 경로는 같은 WebView에서 이동한다. 외부 서점 HTTPS 링크와 새 창으로 요청한 /login?external=1은 호스트가 시스템 브라우저에서 연다. 임의의 스킴이나 임의 출처에 네이티브 권한을 제공하지 않는다.
3. Google 로그인은 외부 브라우저에서 계속한다. 외부 브라우저의 인증 쿠키와 게스트 기록이 WebView로 자동 이전되지 않는다. 앱 안에서 로그인까지 마치려면 별도 인증 연동이 필요하다. 토큰을 주소나 스크립트로 전달하지 않는다.
4. 앱 뒤로 가기는 열린 대화상자 닫기를 우선한다. 닫기 가능한 대화상자가 없으면 WebView 방문 기록을 확인하고 이전 페이지로 이동한다. 최상위에서는 호스트로 복귀한다. 저장 중 닫기가 막힌 대화상자는 유지한다.

## 기기별 확인 항목

- 모바일 브라우저와 설치 앱에서 홈, 피드, 발견, 내 서재 탭과 화면 하단 안전 영역을 확인한다. 책 상세로 바로 진입한 뒤 이전 화면을 누르면 발견으로 이동해야 한다.
- 320, 390, 768, 1163, 1440px에서 검색과 상세 버튼이 보이고 페이지 전체에 가로 스크롤이 생기지 않는지 확인한다. 가로 회전과 키보드 표시 중에도 팝업의 완료 버튼에 접근할 수 있어야 한다.
- iOS 홈 화면과 Android 설치 앱에서 아이콘, /intro 시작, 로그인 후 복귀를 확인한다. 배포 호스트와 OAuth 콜백 호스트를 일치시킨다.
- WKWebView와 Android WebView에서 외부 브라우저 열기, 뒤로 가기, 쿠키 유지, 첨부 이미지 다운로드를 각각 확인한다. 네이티브 호스트 구현과 기기 검증은 이 웹 변경에 포함되지 않는다.

## 모바일 브라우저 회귀 검사

Node 24, Chrome, playwright-core 1.57.0을 사용한다. frontend에서 실행한다.
테스트는 외부 요청을 가로채고 예제 데이터와 빌드한 정적 파일을 사용한다. WebKit 실행은 기기 Safari 검증과 별도로 다룬다.

~~~sh
npm ci
APP_ENV=local APP_API_URL=https://chaekchaek.test APP_URL=https://chaekchaek.test npm run build -w @chaekchaek/web
browser_dir=$(mktemp -d)
npm install --prefix "$browser_dir" --ignore-scripts playwright-core@1.57.0
NODE_PATH="$browser_dir/node_modules" node apps/chaekchaek/scripts/check-mobile.mjs
"$browser_dir/node_modules/.bin/playwright-core" install webkit
NODE_PATH="$browser_dir/node_modules" node apps/chaekchaek/scripts/check-mobile.mjs --webkit
~~~
