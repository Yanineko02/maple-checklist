# 챌섭 스펙업 체크리스트

빌드 과정 없는 정적사이트. `index.html`을 더블클릭하면 바로 열린다.

## 무료 배포 (GitHub Pages)

1. GitHub에서 Public 저장소를 새로 만든다.
2. 이 폴더의 파일을 전부 저장소 맨 위에 업로드한다.
3. Settings > Pages > Source를 `Deploy from a branch`, 브랜치를 `main` / `(root)`로 저장한다.
4. 잠시 뒤 `https://아이디.github.io/저장소이름/`으로 열린다.

Vercel이면 저장소를 Import하고 Framework Preset을 `Other`로 두면 된다.

## 파일

- `data.js`: 시즌 종료일, 아케인심볼 비용표, 예전 버전 저장본 변환용 데이터
- `app.js`: 체크, 계산, 저장
- `style.css`: 디자인
- `sf.js`: 스타포스 확률·비용과 기대 비용 시뮬레이션
- `maplestory-bold.woff2`: 메이플스토리 서체 (저작권 NEXON)

체크 기록은 브라우저(localStorage)에 저장된다. 이미 사용한 브라우저에서는 `data.js`를 고쳐도 저장된 기록이 우선이라, 새 기본값을 보려면 사이트에서 "처음 상태로"를 누른다.

## 넥슨 API

사이트의 "넥슨 API 불러오기"에 API 키(https://openapi.nexon.com/)와 캐릭터 이름을 넣으면 장착 장비와 아케인심볼을 불러온다. 키는 그 브라우저에만 저장되고 백업에는 안 들어간다.
이 폴더의 `index.html`을 직접 열거나 GitHub Pages로 올린 주소에서 동작한다. Claude 안에서 연 페이지는 외부 연결이 막혀 있어서 안 된다.

## 기기 동기화

Claude에서 연 페이지는 같은 Claude 계정의 기기끼리 자동으로 맞춰진다. 이 폴더 버전과 GitHub Pages 버전은 "백업 복사 → 붙여넣기"로 옮긴다.

## 처음 쓰는 사람

빈 로드맵에 이번 달·다음 달 기간만 있는 상태로 시작한다. "기간 관리"에서 기간을 월 단위나 이름을 직접 정해 추가하고, 마감일·색·순서를 바꿀 수 있다. 각자 기록은 자기 브라우저에만 저장된다.
