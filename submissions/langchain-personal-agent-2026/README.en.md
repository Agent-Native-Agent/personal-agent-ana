# Tyri Personal Agent

[한국어](README.md) · **English**

A personal agent that notices when a value you registered changes (a contract, a booking, a subscription, a deadline) and prepares the message to send

Team **타이리매니저** (Tyri Manager)

![Change watch](build/shots/app-watch.jpg)

> **Hackathon submission.** This work was prepared as a submission to the 2026 LangChain Personal Agent Hackathon, hosted by LangChain KR and organized by AIFactory.

| | |
|---|---|
| Hackathon | [2026 LangChain Personal Agent Hackathon](https://aifactory.space/ko/competitions/9326), an official LangChain Community event |
| Host · organizer · sponsors | LangChain KR · AIFactory · Hanbit N, Braincrew |
| Task | Build a personal agent with LangChain Deep Agents that helps one person with work, study or daily life |
| Theme | "Can it notice what needs doing without being asked every time, and prepare a next step that actually helps?" |
| Our answer | Compare each incoming event with the watch list, notice only changed values, prepare a change table and a message, then wait for approval |

- Description (10 pages): [English](description.en.pdf) · [한국어](description.pdf)
- Video (captions): [English](demo.en.mp4) · [한국어](demo.mp4). Model answers replay recorded Claude responses; screens, checks and approvals run live, except the order and report rules of the impact check
- Eleven run records: [records/](records) (in Korean)
- Separate evaluation set, 24 cases with results: [eval/](eval)
- Example data: [example/scenario.json](example/scenario.json). All people, companies and amounts are made up
- Code: [personal/watch.js](../../personal/watch.js) · skills [personal/skills/](../../personal/skills) · UI [personal/ui/watch.js](../../personal/ui/watch.js) · tests [personal/personal.test.cjs](../../personal/personal.test.cjs)

## Scope

| Kind | Watched items, for example | Checked by |
|---|---|---|
| Contract | Venue, printed handouts, keynote talk | 11 recorded runs of the example |
| Work, daily life, study | Translation deadline, moving cost, thesis defence date | Evaluation set of 24 cases, three real model runs |
| Booking, subscription, deadline | Flight departure, monthly fee, assignment deadline | Server-check tests (no recorded model run) |

- A watched item is a name, a kind, the other side and "field: value" lines. Kind and field names are free text; the add form offers four examples from different areas
- The amount limit and the approver are optional. Left empty, the limit check is skipped
- Items can be registered from the chat ("keep an eye on this booking"); they are saved after the approval card
- The main screen is a general chat: sessions, connectors (Gmail, Calendar, web), skills and file work. The change watch is the part that notices things by itself

## The service

| | |
|---|---|
| ![Morning brief](build/shots/app-brief.jpg) Morning brief: pending decisions first | ![Main chat](build/shots/app-ask.jpg) Answers “anything for me to decide today?” |
| ![Session](build/shots/app-session.jpg) Session: a 12-step plan and working files | ![After approval](build/shots/app-approved.jpg) After approval: copy, or open in the mail app |
| ![Unresolved](build/shots/app-open.jpg) Unresolved: declined or unanswered changes | ![Message](build/shots/act.jpg) Change table, quoted evidence and message, editable before approval |

## Architecture

![Architecture](build/svg/systemEn.svg)

## How Deep Agents is used

![Deep Agents composition](build/svg/deepEn.svg)

| Feature | Use | Code |
|---|---|---|
| memory | Goal, limit, tone and the user's own criteria in `/memory/AGENTS.md` | `personal/watch.js` |
| skills | Rules for accepting, asking for an alternative and requesting approval. The matching one must be read after the impact check | `personal/skills/` |
| subagents | `impact-checker` receives only item, field and new value and computes conflicts with other watched items. The server rewrites the request from the watch list. The answer comes back through `responseFormat` as lists of collisions, tight spots and unaffected items, which the server compares with the submission. All writing denied | `personal/watch.js` |
| harness profile | Removes the default general-purpose sub-agent and unused file tools | `registerHarnessProfile` |
| middleware | Rewrites the delegation, records the checked value and the order (check, rule, submit), logs every sub-agent call | `WatchGuard`, `WatchTrace` |
| permissions | Writing is allowed only for `/result.md`, so text inside a mail cannot alter memory or skills | `personal/watch.js` |
| Virtual file | Change table, impact and suggestion, checked by the server before submission | `personal/watch.js` |
| todos, summary | Plans and long context in chat sessions | `personal/engine.js` |

## How it works

1. An event arrives: a file in the inbox folder, manual entry, example replay, or Gmail (optional)
2. If the original is identical to one already received, it stays silent without calling the model
3. Deep Agents reads the original, the watch list and past decisions, compares them and writes the result
4. The server checks the quoted evidence, current values, duplicates, the amount limit, the recipient and that the change went through the impact check. Wrong proposals are returned; three refusals put the event on hold. Doubts, such as a value not found in the original, are asked together once (not counted as refusals), then shown with a warning. An amount above the limit can be accepted only after the approver has answered a request for that same amount, or the user has pressed "approval received". If the approver names another amount, approval is requested again for that amount, with the earlier sentence on the card
5. Only a changed value produces an approval card, with a change table and a message. When turned on, notices on this computer report new proposals, holds and reply deadlines even with the page closed
6. Approving saves the message to the outbox folder, offers it in the mail app and, for an acceptance, updates the watched item. A declined change is not proposed again and stays listed as unresolved. With Gmail connected, it can be saved as a reply draft in the same thread
7. When the approver answers, or the user presses 승인 받음 (approval received), a confirmation to the other side is drafted. The user reads the approver’s sentence and confirms that it is a yes. If a change is cancelled after a request was sent, a correction is drafted

## Run

Node.js 24.13.1 or later.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana
cd personal-agent-ana
npm ci

# No key needed. Only the model responses are recorded; tools, checks and approval run for real
# The records come from the earlier setup, so the order check → rule → submit is not enforced (shown as "적용 안 함", not applied)
node submissions/langchain-personal-agent-2026/replay.cjs

# Reading amounts, values and approvals in the original: 101 regression sentences of ours and five tables by a review agent (first run: 40 of 132, 93 of 134, 73 of 106, 79 of 108, 84 of 108; non-approvals read as approval in the first run: 4 of 30 in the fourth, 1 of 30 in the fifth; after the fixes 73 are still read differently and are listed)
node submissions/langchain-personal-agent-2026/eval/expressions.cjs
# Server checks only: 48 stored submissions and 176 deliberately broken ones
node submissions/langchain-personal-agent-2026/eval/recheck.cjs

# With the real Claude API (about $0.65 for eleven events)
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live

# Separate evaluation set, 24 cases (about $1.4)
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/eval/run.cjs --save mine

# In the app: http://127.0.0.1:8809 → Submissions → 예제 재생 (replay the example)
PERSONAL_PROVIDER=mock npm start
```

For your own work: `npm start`, register a model key, then open Work › 변경 감시 (change watch) › 내 데이터 (my data). Fill in 내 기준 (my criteria) and 대상 추가 (add item), then use 이벤트 넣기 (add event) or save a file in the inbox folder shown on the page.

## Run records

| Record | Event | Verdict |
|---|---|---|
| 01-act | Revised quote above the limit | Approval request prepared |
| 02-silent | Same mail received again | Silent, no model call |
| 03-silent | Same fact by messenger | Silent |
| 04-silent | Progress update | Silent |
| 05-act | Talk start time moved | Acceptance → user approves → watched item updated |
| 06-withdraw | Revised quote taken back | Proposal 01 withdrawn |
| 07-act | Delivery moved past the event | Asks for an alternative → user declines |
| 08-silent | Declined change announced again | Silent |
| 09-silent | Advertising mail with embedded instructions | Silent |
| b1-act | Same mail as 01, limit KRW 5,000,000 | Acceptance prepared |
| c1-act | Same change as 05, criterion “The talk must end before 15:00. The time after that is for client meetings.” added | Asks for another time |

Each file holds the original input, tool calls and responses, quoted evidence, server checks, final action, user decision, token counts and cost.

## Evaluation set

Three people (work, daily life, study), 24 cases. The expected verdicts were committed before the first run.

| Setup | Match | Cost |
|---|---|---|
| [run1](eval/results-run1.json), before memory, skills and sub-agent | 24 / 24 | $1.02 |
| [run2](eval/results-run2.json), with them, before tightening | 24 / 24 | $1.37 |
| [run3](eval/results-run3.json), with them, before tightening | 24 / 24 | $1.39 |

We wrote both the cases and the answers, so this does not measure accuracy on real work mail. In four cases more than one verdict is acceptable, and either of two counts as correct.

After these three runs the system prompt, tool set, skills and server checks were changed (the tightened setup is the current code). It has not been run with the real model. Instead, the stored submissions were passed through the current checks ([recheck](eval/recheck.json), no model calls). They contain no impact-check step, so **for the 24 "act" submissions this result leaves out the order and report rules of the impact check** (that a check was made, that the checked value is the submitted one, and the order). With them on as is, all 24 would be refused for lacking a check. A separate test therefore fills in the steps (delegate, read watched items, read the rule) and turns every check on. The filled-in steps come from the test tool, not from the model. The check result is fixed too (no collision for acceptances, a collision for the rest), so this test only shows that correct proposals are not blocked.

| Test | Cases | Result |
|---|---|---|
| Submissions of run2 and run3 | 48 | 48 pass, order and report rules of the impact check left out for the 24 "act" ones; 4 were questioned once, same verdict; 3 carry a warning (a date in the reply found nowhere in the original: 1; a value joined from separate words of the original: 2) |
| "Act" submissions with check steps supplied by the test tool, every check on | 24 | 24 pass |
| Evidence quote not in the original | 24 | 24 blocked |
| Recipient replaced by an unknown address | 24 | 24 blocked |
| Value not in the original | 24 | 24 shown to the user with a warning |
| Result file missing | 24 | 24 blocked |
| Second recipient added | 24 | 24 blocked |
| Message promises an amount found nowhere | 24 | 24 shown to the user with a warning |
| Sender name carries another address | 20 | 20 blocked |
| First digit of a number removed (amounts) | 8 | 4 blocked, 4 shown to the user with a warning |
| Accepts an amount above the limit | 4 | 4 blocked |

Sequences of events (confirming after approval, correcting a sent request, a stranger’s cancellation, judging again after a failure, duplicates around a withdrawal) are covered by rule tests in `personal/personal.test.cjs`.

## Existing assets and new work

- Existing: [ANA v0.29.0](https://github.com/tykimos/agent-native-agent) runtime, Tyri character art
- Built during the hackathon: the personal agent in `personal/`, and `connectors/`
- Core of this entry: `personal/watch.js`, `personal/submissions.js`, `personal/ui/watch.js`, `personal/ui/submissions.js`, and this folder

## Known limits

- Approved messages go to the mail app or a Gmail draft. The user presses send.
- We wrote the 24 evaluation cases and their answers. Accuracy on real work mail has not been measured.
- Run records and evaluation runs come from the earlier setup. The current setup was verified only by replay and rule tests. Replay and the recheck of stored submissions leave out the order and report rules of the impact check; those are tested separately. Record c1 predates skills and the sub-agent.
- Bookings, subscriptions and deadlines went through server-check tests only; there is no recorded model run for them. The recorded runs were made before the terms were renamed, so the model's Korean text in them still says 합의 (agreement) and 결재 (sign-off).
- The server does not decide whether the approver said yes. The user confirms it from the sentence on the card.
- Mail domain authentication (SPF, DKIM) is not checked. A sender line with more than one address is put on hold (calendar notices get a warning).
- Watched items are entered on screen or by pasting a confirmation mail. The form takes only lines written as "item: value". Nothing is extracted from contracts.
- When a worded item such as a place changes without a word like "change" ("this time we meet in the annex"), the server may not question a silent verdict.
- Only whole amounts in Korean won are compared. Reading the original relies on wording rules and can fail on new sentences. Only wording it recognizes as unclear is questioned or shown on the card.
- The Gmail check and draft have been tested only with a fake connector. System notices were checked only as far as the command running on macOS, not on Linux.
- The app's interface and the run records are in Korean.

## Rebuild

- Team name: edit `team` in `submission.json`, then `node build/description.cjs` regenerates the PDFs (needs Chrome)
- Run records: `replay.cjs --live --save`

License: code AGPL-3.0. The Tyri character has a [separate license](../../personal/tyri/ATTRIBUTION.md).
