# 보스 분배

메라이프의 공유 파티격 정산 화면입니다. `/boss-loot`에서 보스와 난이도별 보상, 상자 구성품, 판매가 및 분배 상태를 확인합니다. 기존 기획안은 [디자인 문서](docs/design/README.md)에 있습니다.

## 운영

maple-market이 이 패키지의 화면과 API를 제공합니다. Node.js 24와 SQLite를 사용합니다. 기본 DB 파일은 호스트의 `data/boss-loot.sqlite`이며 `BOSS_LOOT_DB`로 영구 볼륨 경로를 지정할 수 있습니다. 백업할 때는 SQLite 온라인 백업 또는 서비스 정지 후 DB와 WAL을 함께 보존하세요.

기존 수집 관리 권한으로 `/admin`에 로그인해 **보스 분배 관리자 계정**을 추가합니다. 해당 아이디와 비밀번호로 분배 페이지에 로그인하면 기록과 설정을 변경할 수 있습니다. 방문자는 공유 목록을 조회하고 검색할 수 있습니다.

## 보상 자료

`public/rewards.json`에 보스, 난이도, 상자 구성품, 아이콘 파일의 대응 관계를 저장합니다. PNG는 `public/icons`에 있습니다. 보상 목록과 이미지는 넥슨 메이플스토리 자료를 사용했습니다.

- [공식 보스 가이드](https://maplestory.nexon.com/guide/n23gameinformation/articles/459)
- [혼돈의 칠흑 장신구 상자 구성품](https://m.maplestory.nexon.com/News/Update/779)
- [난이도별 보상표](https://maple-info.com/bosses/rewards)

