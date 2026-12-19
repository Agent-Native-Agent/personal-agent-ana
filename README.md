# Tyri Personal Agent (personal-agent-ana)

**English** · [한국어](README.ko.md)

A personal assistant agent that runs on your own computer. Day to day you hand it work by talking, and when a price or date you have already settled changes, it tells you first.

![Main screen](submissions/langchain-personal-agent-2026/build/shots/app-main.jpg)

The interface is in Korean.

## Features

| Feature | What it does |
|---|---|
| Chat and sessions | The main screen is a chat window. Each piece of work can have its own session, which keeps its plan and working files. Memory, tools and permissions are shared by all sessions. |
| Morning brief | Collects today's calendar, unread mail and changes waiting for a decision into cards. |
| Connectors | Notes and to-dos, files, web search, web page reading, Gmail and Google Calendar. Anything that changes the outside world (sending mail, changing an event, creating a file) runs only after you approve it on a card. |
| Change watch | Register settled prices, dates and places (a contract, a booking, a subscription, a deadline). Incoming mail and files are compared against them, and only a real change leads to an alert with a drafted reply. |
| Model connectors | Choose the Claude API, Azure OpenAI, or Claude in Microsoft Foundry in settings. |
| Usage | See usage and set a monthly budget. |

## How it is built

A browser screen and a single Node server. The chat agent and the change-watch agent are built on [LangChain Deep Agents](https://github.com/langchain-ai/deepagentsjs) (planning, working files, sub-agents, summarization), and the model is called through the connector you chose.

![Architecture](submissions/langchain-personal-agent-2026/build/svg/systemEn.svg)

## Getting started

Requires Node 24 or later.

```sh
git clone https://github.com/Agent-Native-Agent/personal-agent-ana ~/ana/personal-agent-ana
cd ~/ana/personal-agent-ana
npm ci
npm start        # Work tab at http://127.0.0.1:8809
```

On first open, paste a Claude API key, or use credentials already on the machine (`ant auth login`, `ANTHROPIC_API_KEY`). The key is checked, stored only in the data folder (`ANA_DATA_DIR`, default `.ana/`, mode 600) and never shown again.

- To look around without a key: `PERSONAL_PROVIDER=mock npm start`. Nothing is sent out.
- To replay the change-watch example without a key: `node submissions/langchain-personal-agent-2026/replay.cjs`.

## Model connectors

| Connector | Setup | Status |
|---|---|---|
| Claude API | API key | Run against the live service |
| Azure OpenAI | Resource and key under System › Settings, deployment name in settings | Run against the live service |
| Claude in Microsoft Foundry | Resource and key under System › Settings | Tested with stubbed responses only |

Model usage is billed to your own account.

## Connectors

Each connector is one folder under `connectors/` that declares its tools.

| Connector | Status |
|---|---|
| Notes and to-dos, files, web search, web page reading | Available. Files are read only inside folders you allow. |
| Gmail, Google Calendar | Available. They connect with your own Google OAuth client ([setup](docs/personal-agent/google-setup.md), Korean). |
| Slack, Telegram, KakaoTalk alerts, device notifications, maps, MCP servers, other agents (A2A) | Planned |

## Change watch

1. Register settled values as watched items. Pasting a confirmation mail fills in the fields.
2. When a mail or file arrives, the agent compares the original text with the registered values.
3. If a value changed, a card shows the change table, the quoted source and a drafted reply. Above your amount limit, it prepares an approval request instead.
4. A repeated message or a plain progress update gets no alert; only the reason is logged.
5. When you approve, the reply goes to a mail window or a Gmail draft and the registered value is updated. You send it yourself.

This feature was submitted to the 2026 LangChain Personal Agent Hackathon (hosted by LangChain KR) by team 타이리매니저. The description, demo video and run records are in the [submission folder](submissions/langchain-personal-agent-2026/README.en.md).

## Changing the app

A button at the bottom right opens a chat with a coding agent. If the personal agent lacks a connector or a feature, ask there and the app itself is changed. This chat needs tmux and a coding-agent CLI such as Claude Code; the personal agent works without them.

## Repository layout

| Path | Contents |
|---|---|
| `personal/` | The personal agent: chat engine, Deep Agents setup, change watch, brief, screens |
| `connectors/` | Connectors |
| `submissions/` | Hackathon submission |
| `skills/submission-kit/` | Skill that builds a submission's demo video and description document |
| `docs/personal-agent/` | [PRD](docs/personal-agent/PRD.md), [design](docs/personal-agent/DESIGN.md), [Google setup](docs/personal-agent/google-setup.md) (Korean) |
| Everything else | The underlying runtime (dashboard, server, coding-agent chat) |

## Built on, and license

- Built on the [ANA (Agent-Native Agent)](https://github.com/tykimos/agent-native-agent) v0.29.0 runtime. See that repository for how the runtime works.
- The code is [AGPL-3.0](LICENSE), the same as ANA. For commercial use see [COMMERCIAL.md](COMMERCIAL.md).
- The character Tyri in `personal/tyri/` (Tyri Pixel Avatar by Taeyoung Kim (tykimos)) has its own personal, noncommercial license ([ATTRIBUTION](personal/tyri/ATTRIBUTION.md)). Delete that folder if those terms do not fit your use.
