---
name: create-pr
description: |
  현재 브랜치의 커밋과 변경사항을 분석해 GitHub PR을 생성하는 스킬. 제목과 본문(Summary, Test plan)을
  references/template.md 구조에 맞춰 작성하고 `gh pr create`로 PR을 연다. "PR 만들어줘", "PR 생성해줘",
  "pull request 열어줘", "create a PR", "PR 올려줘" 요청 시 사용한다. 격리된 서브에이전트 컨텍스트(context: fork)에서
  실행되어, diff 분석에 드는 대량의 중간 결과물이 메인 대화 컨텍스트를 소모하지 않는다.
context: fork
allowed-tools: Bash, Read, Grep, Glob
---

# create-pr: GitHub PR 생성

현재 브랜치에 쌓인 변경사항을 분석해 PR 제목과 본문을 작성하고, GitHub에 PR을 생성한다.

PR은 한 번 열리면 팀 전체에 보이는 공유 상태다. 본문은 diff를 그대로 나열하는 게 아니라, 리뷰어가 "왜 바뀌었는지"와 "무엇을 확인해야 하는지"를 빠르게 파악하도록 요약한다.

## 사전 확인

- `gh --version`으로 GitHub CLI 설치 여부를 확인한다. 없으면 사용자에게 설치를 안내하고 중단한다.
- `gh auth status`로 인증 상태를 확인한다. 인증되어 있지 않으면 중단하고 안내한다.

## 워크플로우

### Step 1: 브랜치와 변경 범위 파악

다음을 병렬로 실행해 현재 상태를 파악한다.

- `git status` — 커밋되지 않은 변경사항 확인. 남아 있으면 PR에 반영되지 않는다는 점을 사용자에게 알리고, 먼저 커밋할지 확인한다 (커밋 자체는 이 스킬의 범위 밖이다).
- `git branch --show-current` — 현재 브랜치.
- `gh repo view --json defaultBranchRef -q .defaultBranchRef.name` — base 브랜치.
- `git log <base>..HEAD --oneline` — base 대비 전체 커밋 목록.
- `git diff <base>...HEAD` — 실제 변경 내용.

**마지막 커밋만 보고 판단하지 않는다.** PR에 포함될 모든 커밋을 함께 읽어야 변경의 전체 목적을 놓치지 않는다.

### Step 2: 원격 브랜치 동기화

- `git status -sb`로 로컬 브랜치가 원격을 추적하는지, 추적 중이면 앞서 있는 커밋이 있는지 확인한다.
- 추적 브랜치가 없거나 push가 필요하면 `git push -u origin <branch>`로 push한다.
- force push는 이 스킬의 범위 밖이다. 필요해 보이면 진행하지 말고 사용자에게 알린다.
- base 브랜치로 직접 push하지 않는다. PR은 항상 별도 브랜치에서 연다.

### Step 3: PR 본문 작성

[references/template.md](references/template.md)를 읽고, 그 구조를 그대로 따라 채운다.

- **제목**: 70자 이내. 세부사항이 아니라 무엇이 바뀌는지 명령형으로 요약한다.
- **Summary**: diff에서 읽어낸 변경의 목적을 1~3개 불릿으로 쓴다. "무엇을 바꿨다"보다, 코드만 봐서는 드러나지 않는 "왜 바꿨는지"를 우선한다.
- **Test plan**: 리뷰어나 CI가 확인해야 할 항목을 체크리스트로 쓴다. 실제로 실행한 테스트, 수동으로 검증한 시나리오를 구체적으로 적는다. 검증하지 않은 항목을 검증한 것처럼 쓰지 않는다.
- 템플릿에 없는 섹션(스크린샷, 관련 이슈 링크 등)이 필요해 보이면 임의로 추가하지 말고 먼저 사용자에게 확인한다.
- 반대로 템플릿의 섹션이 이번 변경에 맞지 않으면(예: 테스트 항목이 없는 순수 문서 변경) 그 사실을 그대로 적는다. 비워두거나 지어내지 않는다.

### Step 4: PR 생성

본문에 줄바꿈이 있으므로 heredoc으로 전달해 포맷이 깨지지 않게 한다.

```bash
gh pr create --title "<제목>" --body "$(cat <<'EOF'
<Step 3에서 완성한 본문>
EOF
)"
```

- base 브랜치를 명시해야 하는 저장소면 `--base <branch>`를 추가한다.
- 작업이 아직 리뷰 받을 준비가 안 됐다고 판단되면(사용자가 명시했거나, 커밋 로그상 WIP 성격이 뚜렷한 경우) `--draft`를 추가한다.
- 생성이 끝나면 PR URL을 사용자에게 보고한다.

## 하지 말아야 할 것

- 커밋되지 않은 변경사항을 방치한 채 PR을 생성해 diff 누락을 만들지 않는다.
- `--force` / `--force-with-lease`로 push하지 않는다.
- base 브랜치(main/master 등)로 직접 push하지 않는다.
- 템플릿 구조를 벗어난 섹션을 임의로 추가하거나, 검증하지 않은 내용을 Test plan에 적지 않는다.
