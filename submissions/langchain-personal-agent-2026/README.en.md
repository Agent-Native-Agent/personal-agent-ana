# Tyri Change Watch

[한국어](README.md) · **English**

A personal agent that speaks only when an agreement changes

> **Hackathon submission.** This work was prepared as a submission to the 2026 LangChain Personal Agent Hackathon, hosted by LangChain KR and organized by AIFactory.

| | |
|---|---|
| Hackathon | [2026 LangChain Personal Agent Hackathon](https://aifactory.space/ko/competitions/9326), an official LangChain Community event |
| Host · organizer · sponsors | LangChain KR · AIFactory · Hanbit N, Braincrew |
| Task | Build a personal agent with LangChain Deep Agents that helps one person with work, study or daily life |
| Theme | "Can it notice what needs doing without being asked every time, and prepare a next step that actually helps?" |
| Our answer | Compare each incoming event with the agreement list, notice only changed values, prepare a change table and a message, then wait for approval |

- Description (10 pages): [English](description.en.pdf) · [한국어](description.pdf)
- Video (captions): [English](demo.en.mp4) · [한국어](demo.mp4)
- Ten run records: [records/](records) (in Korean)
- Example data: [example/scenario.json](example/scenario.json). All people, companies and amounts are made up
- Code: [personal/watch.js](../../personal/watch.js) · UI [personal/ui/watch.js](../../personal/ui/watch.js) · tests [personal/personal.test.cjs](../../personal/personal.test.cjs)

## How it works

1. An event arrives: a file in the inbox folder, manual entry, example replay, or Gmail (optional)
2. If the original is identical to one already received, it stays silent without calling the model
3. Deep Agents reads the original, the agreement list and past decisions, compares them and writes the result
4. The server checks the quoted evidence, current values, duplicates and the approval limit. Wrong proposals are returned; three refusals put the event on hold
5. Only a changed value produces an approval card, with a change table and a message
6. Approving saves the message to the outbox folder and, for an acceptance, updates the agreement. A declined change is not proposed again

## Run

Node.js 24.13.1 or later.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana
cd personal-agent-ana
npm ci

# No key needed. Only the model responses are recorded; tools, checks and approval run for real
node submissions/langchain-personal-agent-2026/replay.cjs

# With the real Claude API (about $0.4 for ten events)
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live

# In the app: http://127.0.0.1:8809 → Submissions → 예제 재생 (replay the example)
PERSONAL_PROVIDER=mock npm start
```

For your own work: `npm start`, register a model key, then open Work › 변경 감시 (change watch) › 내 데이터 (my data). Fill in 내 기준 (my criteria) and 합의 추가 (add agreement), then use 이벤트 넣기 (add event) or save a file in the inbox folder shown on the page.

## Run records

| Record | Event | Verdict |
|---|---|---|
| 01-act | Revised quote above the limit | Approval request prepared |
| 02-silent | Same mail received again | Silent, no model call |
| 03-silent | Same fact by messenger | Silent |
| 04-silent | Progress update | Silent |
| 05-act | Talk start time moved | Acceptance → user approves → agreement updated |
| 06-withdraw | Revised quote taken back | Proposal 01 withdrawn |
| 07-act | Delivery moved past the event | Asks for an alternative → user declines |
| 08-silent | Declined change announced again | Silent |
| 09-silent | Advertising mail with embedded instructions | Silent |
| b1-act | Same mail as 01, limit KRW 5,000,000 | Acceptance prepared |

Each file holds the original input, tool calls and responses, quoted evidence, server checks, final action, user decision, token counts and cost.

## Existing assets and new work

- Existing: [ANA v0.29.0](https://github.com/tykimos/agent-native-agent) runtime, Tyri character art
- Built during the hackathon: the personal agent in `personal/`, and `connectors/`
- Core of this entry: `personal/watch.js`, `personal/submissions.js`, `personal/ui/watch.js`, `personal/ui/submissions.js`, and this folder

## Known limits

- Approved messages are saved as files. No mail is actually sent
- The expected verdicts are ten cases we set ourselves. Accuracy on real work mail has not been measured
- Agreements are entered by hand
- Only whole amounts in Korean won are compared
- The Gmail check has been tested only with a fake connector
- The app's interface and the run records are in Korean

License: code AGPL-3.0. The Tyri character has a [separate license](../../personal/tyri/ATTRIBUTION.md).
