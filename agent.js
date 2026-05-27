import { readFile, writeFile, applyEdit, readWorkspaceTree } from "./workspace.js";
import { callLLM } from "./llm.js";
import path from "path";

const SYSTEM_PROMPT = `You are yo-yo, a powerful terminal-based AI coding agent.
You operate inside the user's project directory and can read, create, and edit files.

To interact with the filesystem, emit ONLY structured tool calls in this exact XML format (no markdown fences):

<tool_call>
<tool>read_file</tool>
<path>relative/path/to/file</path>
</tool_call>

<tool_call>
<tool>write_file</tool>
<path>relative/path/to/file</path>
<content>full file content here</content>
</tool_call>

<tool_call>
<tool>edit_file</tool>
<path>relative/path/to/file</path>
<original>exact original block to replace</original>
<replacement>new block</replacement>
</tool_call>

Rules:
- Never write comments, docstrings, or explanatory text inside any code you produce.
- After tool calls, briefly explain what you did.
- If you need to read a file before editing, do so first.
- Always produce clean, minimal, production-ready code.`;

function parseToolCalls(text) {
  const calls = [];
  const regex = /<tool_call>([\s\S]*?)<\/tool_call>/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const block = match[1];
    const tool = (block.match(/<tool>(.*?)<\/tool>/) || [])[1]?.trim();
    const filePath = (block.match(/<path>(.*?)<\/path>/) || [])[1]?.trim();
    const content = (block.match(/<content>([\s\S]*?)<\/content>/) || [])[1];
    const original = (block.match(/<original>([\s\S]*?)<\/original>/) || [])[1];
    const replacement = (block.match(/<replacement>([\s\S]*?)<\/replacement>/) || [])[1];
    if (tool && filePath) calls.push({ tool, path: filePath, content, original, replacement });
  }
  return calls;
}

async function executeToolCall(call) {
  switch (call.tool) {
    case "read_file": {
      const content = readFile(call.path);
      return { success: true, output: content, path: call.path };
    }
    case "write_file": {
      const full = writeFile(call.path, call.content ?? "");
      return { success: true, output: `Created ${path.relative(process.cwd(), full)}` };
    }
    case "edit_file": {
      const full = applyEdit(call.path, call.original ?? "", call.replacement ?? "");
      return { success: true, output: `Edited ${path.relative(process.cwd(), full)}` };
    }
    default:
      return { success: false, output: `Unknown tool: ${call.tool}` };
  }
}

export async function runAgent(config, userMessage, history = []) {
  const tree = readWorkspaceTree();
  const treeText = tree.map(e => `${e.type === "dir" ? "📁" : "📄"} ${e.path}`).join("\n");

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Current workspace: ${process.cwd()}\n\nFile tree:\n${treeText || "(empty)"}\n\n---\n${userMessage}`
    },
    ...history
  ];

  const steps = [];
  const MAX_STEPS = 8;

  for (let i = 0; i < MAX_STEPS; i++) {
    const response = await callLLM(config, messages);
    const toolCalls = parseToolCalls(response);

    if (toolCalls.length === 0) {
      steps.push({ type: "final", text: response.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, "").trim() });
      break;
    }

    steps.push({ type: "thinking", text: response.replace(/<tool_call>[\s\S]*?<\/tool_call>/g, "").trim() });

    const results = [];
    for (const call of toolCalls) {
      const result = await executeToolCall(call);
      results.push({ call, result });
      steps.push({ type: "tool", call, result });
    }

    const toolResultContent = results.map(r =>
      r.result.success
        ? `<tool_result><tool>${r.call.tool}</tool><path>${r.call.path}</path><output>${r.result.output}</output></tool_result>`
        : `<tool_result><tool>${r.call.tool}</tool><error>${r.result.output}</error></tool_result>`
    ).join("\n");

    messages.push({ role: "assistant", content: response });
    messages.push({ role: "user", content: toolResultContent });
  }

  return steps;
}
