# Tyri Personal Agent

[한국어](README.md) · **English**

A general personal agent you hand work to by talking. On top of it, a change watch notices when a value you registered changes (a contract, a booking, a subscription, a deadline) and prepares the message to send.

Team **타이리매니저** (Tyri Manager)

![Change watch](build/shots/app-main.jpg)

> **Hackathon submission.** This work was prepared as a submission to the 2026 LangChain Personal Agent Hackathon, hosted by LangChain KR and organized by AIFactory.

| | |
|---|---|
| Hackathon | [2026 LangChain Personal Agent Hackathon](https://aifactory.space/ko/competitions/9326), an official LangChain Community event |
| Host · organizer · sponsors | LangChain KR · AIFactory · Hanbit N, Braincrew |
| Task | Build a personal agent with LangChain Deep Agents that helps one person with work, study or daily life |
| Theme | "Can it notice what needs doing without being asked every time, and prepare a next step that actually helps?" |
| Our answer | Compare each incoming event with the watch list, notice only changed values, prepare a change table and a message, then wait for approval |

## At a glance

Tyri is a personal assistant agent that runs on the user's own computer. The main screen is a chat window: the user asks for work in conversation, and the agent plans with LangChain Deep Agents and calls connector tools (notes, files, web search, Gmail, Google Calendar) to get it done. Change watch is a feature built on this general agent, and it is our answer to the hackathon theme.

Someone who handles appointments with several vendors or institutions alone keeps running into the same thing: a price, a date or a place that was already settled changes in one line of a mail. The change sits in the middle of a long message or a one-line chat, and the same news arrives several times, so each time one has to check whether it was already handled.

With Tyri, the user registers the values worth watching as "watched items". Whenever a mail, a message or a calendar notice arrives, Tyri compares it with those values. Only when a value really changed does it lay out what changed in a table and write the reply or the approval request, and then it waits for the user's approval. When nothing changed it stays silent and only logs the reason.

The judgment is made by LangChain Deep Agents. The model's result is not taken on trust: the server checks the quoted evidence, the current value, the amount limit and the recipient once more before anything is shown. What is sent and which registered value changes remains the user's decision to the end.

The current setup was run with a real model on the 11 example events and on a separate set of 24 cases, and every verdict matched the expected one. We wrote the cases and the answers ourselves, so this is not accuracy on real work mail. What could not be verified is listed under "Limits".

## What is submitted

- Description (10 pages): [English](description.en.pdf) · [한국어](description.pdf)
- Video (narration and captions; the service, the general agent, then the change watch): [English](demo.en.mp4) · [한국어](demo.mp4). The narration is synthesized with Azure Speech (Ava in English, SunHi in Korean). Change-watch model answers replay a run recorded through the Azure OpenAI connector, the chat scene is a live call through the same connector; screens, checks and approvals run live
- Eleven run records: [records/](records) (in Korean): current setup, Azure OpenAI connector (`gpt-chat-latest`)
- Separate evaluation set, 24 cases with results: [eval/](eval)
- Example data: [example/scenario.json](example/scenario.json). All people, companies and amounts are made up
- Code: [personal/watch.js](../../personal/watch.js) · skills [personal/skills/](../../personal/skills) · UI [personal/ui/watch.js](../../personal/ui/watch.js) · tests [personal/personal.test.cjs](../../personal/personal.test.cjs)

## How the service is built

The app is a browser screen and a single Node server. The user gives work to the chat agent, while the change-watch agent runs on incoming events. Both are built on Deep Agents.

| Part | Role | Note |
|---|---|---|
| Chat agent | One conversation per session. Plans with todos, writes working files, calls connector tools | `createDeepAgent` |
| Morning brief | Collects calendar, mail and unresolved changes into cards for today | Hour set in settings |
| Change-watch agent | Compares incoming events with registered values, alerts only on changes and drafts the message | `createDeepAgent` |
| Connectors | Notes, files, web search, Gmail, Google Calendar and more, for reading and writing | Writing runs after approval |
| Model connectors | Claude API, Azure OpenAI, or Claude in Microsoft Foundry | Switched in settings |
| Server checks and approval | Checks what the change watch submits. Nothing registered or outgoing changes before approval | |

![Architecture](build/svg/systemEn.svg)

## The general agent

In the morning, brief cards show what needs attention today. Work is requested in conversation, and longer work such as preparing a workshop continues in its own session with a plan and working files. The tools the agent may use are chosen on the connections screen; writing actions such as sending mail or changing a calendar run only after approval.

| | |
|---|---|
| ![Main screen](build/shots/app-main.jpg) Chat and morning brief. Change watch and sessions on the left | ![Session](build/shots/app-session.jpg) Session: a 12-step plan and working files |
| ![Asking in chat](build/shots/app-live.jpg) Asked to take a note, the agent calls the notes tool and reports back | ![Connections](build/shots/app-conn.jpg) Connections: the tools the agent may use |

## Scope of the change watch

The example is about three contracts of someone preparing a workshop, but the feature is not tied to contracts. A watched item is a name and a few "field: value" lines, so the departure time of a flight, the monthly fee of a subscription or an assignment deadline are watched the same way. The table shows what was checked for each area, and how.

| Kind | Watched items, for example | Checked by |
|---|---|---|
| Contract | Venue, printed handouts, keynote talk | 11 recorded runs of the example (Azure OpenAI) |
| Work, daily life, study | Translation deadline, moving cost, thesis defence date | Evaluation set of 24 cases, three real model runs |
| Booking, subscription, deadline | Flight departure, monthly fee, assignment deadline | Server-check tests (no recorded model run) |

- A watched item is a name, a kind, the other side and "field: value" lines. Kind and field names are free text; the add form offers four examples from different areas
- The amount limit and the approver are optional. Left empty, the limit check is skipped
- Items can be registered from the chat ("keep an eye on this booking"); they are saved after the approval card
- The main screen is a general chat: sessions, connectors (Gmail, Calendar, web), skills and file work. The change watch is the part that notices things by itself
- The model is not fixed either: it is swapped through a model connector in settings

## Model connectors

The model call is separated into connectors so that the agent is not tied to one model. Agent, tools and server checks stay the same; only the model is swapped in settings. Deep Agents uses a single LangChain chat-model adapter, and the adapter calls the connector the user chose.

The earlier setup was run with Claude (claude-opus-5-5) and the current one with Azure OpenAI (gpt-chat-latest); in both, all 24 evaluation verdicts matched the expected ones. Setup and model changed together, so this does not rank the models.

| Connector | How it connects | Verified with |
|---|---|---|
| Claude API | Official SDK. Effort, web search, prompt caching and refusal fallback apply | Evaluation set three times (run1 to run3, earlier setup), chat and brief captures |
| Azure OpenAI | Chat completions of a Microsoft Foundry resource. Messages and tool calls are converted both ways | `gpt-chat-latest`: 11 run records, evaluation set 24 / 24 (run4, current setup), chat with tool calls |
| Claude in Microsoft Foundry | Official Foundry SDK | Stubbed responses only. Not yet run against a real deployment |

- Register: key and resource in System › Settings (only the last four characters are shown)
- Choose: connector and deployment name in the Work tab settings
- Command-line tools: `ANTHROPIC_API_KEY`, or `AZURE_RESOURCE`, `AZURE_API_KEY` and `AZURE_DEPLOYMENT` (add `AZURE_KIND=claude` for Claude in Foundry)
- Code: [personal/provider.js](../../personal/provider.js) · [personal/deep.js](../../personal/deep.js)

## The change watch on screen

A day goes like this. In the morning the brief cards show the changes waiting for a decision first. Asked "anything for me to decide today?", the chat answers from the change watch. Longer work such as preparing the workshop lives in its own session with a plan and working files.

When a change is detected, one card shows the change table, the quoted evidence and the message to send. The user edits the message, then approves or declines; declined or unanswered changes stay listed as unresolved so they are not forgotten.

| | |
|---|---|
| ![Morning brief](build/shots/app-brief.jpg) Morning brief: pending decisions first | ![Main chat](build/shots/app-ask.jpg) Answers “anything for me to decide today?” |
| ![Session](build/shots/app-session.jpg) Session: a 12-step plan and working files | ![After approval](build/shots/app-approved.jpg) After approval: copy, or open in the mail app |
| ![Unresolved](build/shots/app-open.jpg) Unresolved: declined or unanswered changes | ![Message](build/shots/act.jpg) Change table, quoted evidence and message, editable before approval |

## Deep Agents in the change watch

Deep Agents was chosen to leave the judgment to the model while keeping its permissions narrow. The user's goal, limit and tone are passed as a memory file, so the agent behaves differently for each person without code changes. The writing rules are three skills; the agent decides what to do and then reads only the rule for that action.

Whether a change collides with another appointment is worked out by a sub-agent that never sees the mail. Writing is allowed for one result file only, so instructions hidden in a mail cannot alter memory or skills. Middleware records whether the order check, rule, submit was kept, and the server refuses a submission that breaks it.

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

This is the order in which one event is handled. Before the model is called, the server checks whether the same original was already received, which avoids needless calls. The model's result is then verified by the server; a failed check goes back with the reason, and after three refusals the event is put on hold without any action.

1. An event arrives: a file in the inbox folder, manual entry, example replay, or Gmail (optional)
2. If the original is identical to one already received, it stays silent without calling the model
3. Deep Agents reads the original, the watch list and past decisions, compares them and writes the result
4. The server checks the quoted evidence, current values, duplicates, the amount limit, the recipient and that the change went through the impact check. Wrong proposals are returned; three refusals put the event on hold. Doubts, such as a value not found in the original, are asked together once (not counted as refusals), then shown with a warning. An amount above the limit can be accepted only after the approver has answered a request for that same amount, or the user has pressed "approval received". If the approver names another amount, approval is requested again for that amount, with the earlier sentence on the card
5. Only a changed value produces an approval card, with a change table and a message. When turned on, notices on this computer report new proposals, holds and reply deadlines even with the page closed
6. Approving saves the message to the outbox folder, offers it in the mail app and, for an acceptance, updates the watched item. A declined change is not proposed again and stays listed as unresolved. With Gmail connected, it can be saved as a reply draft in the same thread
7. When the approver answers, or the user presses 승인 받음 (approval received), a confirmation to the other side is drafted. The user reads the approver’s sentence and confirms that it is a yes. If a change is cancelled after a request was sent, a correction is drafted

## Run

The same scenes can be reproduced without a key. Replay uses recorded model responses only; Deep Agents, the tools, the server checks and the approval code run for real. To run with a real model again, choose the model connector with environment variables.

Node.js 24.13.1 or later.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana
cd personal-agent-ana
npm ci

# No key needed. Only the model responses are recorded; tools, checks and approval run for real (including the order check → rule → submit)
node submissions/langchain-personal-agent-2026/replay.cjs

# Reading amounts, values and approvals in the original: 101 regression sentences of ours and five tables by a review agent (first run: 40 of 132, 93 of 134, 73 of 106, 79 of 108, 84 of 108; non-approvals read as approval in the first run: 4 of 30 in the fourth, 1 of 30 in the fifth; after the fixes 73 are still read differently and are listed)
node submissions/langchain-personal-agent-2026/eval/expressions.cjs
# Server checks only: 48 stored submissions and 176 deliberately broken ones
node submissions/langchain-personal-agent-2026/eval/recheck.cjs

# With a real model: eleven example events. Claude API connector (about $0.65 in the earlier setup)
ANTHROPIC_API_KEY=... node submissions/langchain-personal-agent-2026/replay.cjs --live

# Separate evaluation set, 24 cases. Azure OpenAI connector (about 600k input and 13k output tokens)
AZURE_RESOURCE=... AZURE_API_KEY=... AZURE_DEPLOYMENT=... node submissions/langchain-personal-agent-2026/eval/run.cjs --save mine

# In the app: http://127.0.0.1:8809 → Submissions → 예제 재생 (replay the example)
PERSONAL_PROVIDER=mock npm start
```

For your own work: `npm start`, register a model connector (System › Settings), then open Work › 변경 감시 (change watch) › 내 데이터 (my data). Fill in 내 기준 (my criteria) and 대상 추가 (add item), then use 이벤트 넣기 (add event) or save a file in the inbox folder shown on the page.

## Run records

The example is nine messages Alice receives while preparing a January 15 workshop, plus two runs of the same mail with only her criteria changed. Of the nine, the agent made a proposal for three, stayed silent on five and withdrew an earlier proposal once. The two extra runs show that the same mail gets a different answer for a different user.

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

One run of the current setup through the Azure OpenAI connector (`gpt-chat-latest`): 65 model calls, 280,047 input and 6,400 output tokens. Each file holds the original input, tool calls and responses, quoted evidence, server checks, final action, user decision and token counts. This connector does not calculate cost, so it is recorded as 0.

## Evaluation set

A separate set checks the judgment with three people who do not appear in the example (a translator, an employee preparing a move, a graduate student in a thesis term), 24 cases in all. The expected verdicts were committed before the first run so that answers could not be fitted to results, and in all four runs the 24 verdicts matched.

| Setup | Model connector | Match | Cost |
|---|---|---|---|
| [run1](eval/results-run1.json), before memory, skills and sub-agent | Claude API, claude-opus-5-5 | 24 / 24 | $1.02 |
| [run2](eval/results-run2.json), with them, before tightening | Claude API, claude-opus-5-5 | 24 / 24 | $1.37 |
| [run3](eval/results-run3.json), with them, before tightening | Claude API, claude-opus-5-5 | 24 / 24 | $1.39 |
| [run4](eval/results-run4.json), current setup, every check on | Azure OpenAI, gpt-chat-latest | 24 / 24 | not calculated (149 model calls) |

We wrote both the cases and the answers, so this does not measure accuracy on real work mail. In four cases more than one verdict is acceptable, and either of two counts as correct. Setup and model changed together, so this is not a model comparison.

run4 is a real run of the current setup. All 12 "act" cases went through the impact checker and passed the order check → rule → submit. In 3 cases the server returned or questioned the first submission and the agent submitted again.

The tests below predate run4. After the first three runs the system prompt, tool set, skills and server checks were changed (the tightened setup is the current code), and the stored submissions of run2 and run3 were passed through the current checks ([recheck](eval/recheck.json), no model calls). They contain no impact-check step, so **for the 24 "act" submissions this result leaves out the order and report rules of the impact check** (that a check was made, that the checked value is the submitted one, and the order). With them on as is, all 24 would be refused for lacking a check. A separate test therefore fills in the steps (delegate, read watched items, read the rule) and turns every check on. The filled-in steps come from the test tool, not from the model. The check result is fixed too (no collision for acceptances, a collision for the rest), so this test only shows that correct proposals are not blocked.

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

## Limits

What could not be verified, and what was left out on purpose, is listed as it is.

- Approved messages go to the mail app or a Gmail draft. The user presses send.
- We wrote the 24 evaluation cases and their answers. Accuracy on real work mail has not been measured.
- The 11 run records and evaluation run4 are one run each of the current setup through the Azure OpenAI connector (gpt-chat-latest). The runs through the Claude API connector (run1 to run3) used the earlier setup; the current setup has not been rerun with Claude. Setup and model changed together, so this is not a model comparison.
- Of the model connectors, Claude in Microsoft Foundry has only been tested with stubbed responses. The Azure OpenAI connector has no effort setting, web search or document attachment, and no cost is calculated (token counts only).
- Bookings, subscriptions and deadlines went through server-check tests only; there is no recorded model run for them.
- The server does not decide whether the approver said yes. The user confirms it from the sentence on the card.
- Mail domain authentication (SPF, DKIM) is not checked. A sender line with more than one address is put on hold (calendar notices get a warning).
- Watched items are entered on screen or by pasting a confirmation mail. The form takes only lines written as "item: value". Nothing is extracted from contracts.
- When a worded item such as a place changes without a word like "change" ("this time we meet in the annex"), the server may not question a silent verdict.
- Only whole amounts in Korean won are compared. Reading the original relies on wording rules and can fail on new sentences. Only wording it recognizes as unclear is questioned or shown on the card.
- The Gmail check and draft have been tested only with a fake connector. System notices were checked only as far as the command running on macOS, not on Linux.
- The app's interface and the run records are in Korean.

## Rebuild

- Team name: edit `team` in `submission.json`, then `node build/description.cjs` regenerates the PDFs (needs Chrome)
- Run records: `replay.cjs --live --save` (the connector is chosen by environment variables)
- Demo videos: `build/video/make.sh` (script in `build/video/narration.json`, scenes in `build/video/scene.cjs`). Needs an Azure Speech key, Chrome and ffmpeg
- The procedure and tools for the video and the document are packaged as the [submission-kit skill](../../skills/submission-kit/SKILL.md).

License: code AGPL-3.0. The Tyri character has a [separate license](../../personal/tyri/ATTRIBUTION.md).
