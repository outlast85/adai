---
name: openai-usage
description: "Check OpenAI API usage and costs. Shows daily usage for the current billing period."
---

# OpenAI Usage Skill

Check OpenAI API usage. Opens the usage dashboard in browser.

---

## Execution

Open the OpenAI usage dashboard:

```bash
start https://platform.openai.com/usage
```

Then tell the user: "Opened OpenAI usage dashboard in browser."

---

## Notes

- The OpenAI billing API requires `api.usage.read` scope which service account keys don't have
- Usage must be checked via the web dashboard
- Direct link: https://platform.openai.com/usage
