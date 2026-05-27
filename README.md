# 🪀 yo-yo

Lightweight AI coding agent for your terminal. Works with OpenAI, Gemini, DeepSeek, Anthropic, or local Ollama.

## Install

```bash
git clone https://github.com/yourname/yo-yo.git
cd yo-yo
npm install
npm link
```

## Run

```bash
cd /your/project
yo-yo
```

## Providers

| Provider  | Models                        | Free?         |
|-----------|-------------------------------|---------------|
| Gemini    | gemini-2.0-flash              | Free tier ✅  |
| DeepSeek  | deepseek-chat                 | Very cheap ✅ |
| OpenAI    | gpt-4o-mini, gpt-4o           | Paid          |
| Anthropic | claude-haiku-4-5-20251001     | Paid          |
| Ollama    | llama3, mistral, codellama... | Free local ✅ |

## Commands

| Command   | Description              |
|-----------|--------------------------|
| `/config` | Reconfigure provider/key |
| `/clear`  | Clear chat history       |
| `/exit`   | Quit                     |

## Security

- API key stored at `~/.yo-yo/config.json` with `chmod 600`
- Never committed to git (`.yo-yo/` in `.gitignore`)
