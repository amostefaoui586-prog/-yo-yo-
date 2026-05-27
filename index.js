#!/usr/bin/env node

import chalk from "chalk";
import ora from "ora";
import inquirer from "inquirer";
import { loadConfig } from "./config.js";
import { runSetup } from "./setup.js";
import { runAgent } from "./agent.js";
import { ensureGitignore } from "./workspace.js";
import readline from "readline";

const BANNER = `
${chalk.cyan.bold("🪀  yo-yo")} ${chalk.gray("— AI coding agent")}
${chalk.gray("Type your request, or: /exit  /config  /clear")}
`;

async function main() {
  console.log(BANNER);

  let config = loadConfig();
  if (!config) {
    config = await runSetup();
  }

  ensureGitignore();

  const providerLabel = chalk.magenta(`[${config.provider}/${config.model}]`);
  console.log(`${providerLabel} ${chalk.gray("Ready. Working in:")} ${chalk.yellow(process.cwd())}\n`);

  const history = [];

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
    prompt: chalk.cyan("yo-yo> ")
  });

  rl.prompt();

  rl.on("line", async (line) => {
    const input = line.trim();
    if (!input) { rl.prompt(); return; }

    if (input === "/exit" || input === "/quit") {
      console.log(chalk.gray("Bye! 👋"));
      process.exit(0);
    }

    if (input === "/config") {
      const newConfig = await runSetup();
      config = newConfig;
      rl.prompt();
      return;
    }

    if (input === "/clear") {
      history.length = 0;
      console.clear();
      console.log(BANNER);
      rl.prompt();
      return;
    }

    const spinner = ora({ text: chalk.gray("Thinking..."), color: "cyan" }).start();

    try {
      const steps = await runAgent(config, input, history);
      spinner.stop();

      for (const step of steps) {
        if (step.type === "tool") {
          const icon = step.result.success ? chalk.green("✔") : chalk.red("✖");
          const action = chalk.yellow(`[${step.call.tool}]`);
          const target = chalk.blue(step.call.path);
          console.log(`  ${icon} ${action} ${target}`);
          if (!step.result.success) {
            console.log(chalk.red(`    Error: ${step.result.output}`));
          }
        } else if (step.type === "thinking" && step.text) {
          console.log(chalk.gray("\n" + step.text));
        } else if (step.type === "final" && step.text) {
          console.log(chalk.white("\n" + step.text));
        }
      }

      const lastFinal = steps.findLast(s => s.type === "final");
      if (lastFinal) {
        history.push({ role: "user", content: input });
        history.push({ role: "assistant", content: lastFinal.text });
        if (history.length > 20) history.splice(0, 2);
      }
    } catch (err) {
      spinner.stop();
      console.error(chalk.red(`\n❌  Error: ${err.message}`));
      if (err.response?.data) {
        console.error(chalk.red(JSON.stringify(err.response.data, null, 2)));
      }
    }

    console.log();
    rl.prompt();
  });

  rl.on("close", () => {
    console.log(chalk.gray("\nBye! 👋"));
    process.exit(0);
  });
}

main().catch(err => {
  console.error(chalk.red("Fatal error:"), err.message);
  process.exit(1);
});
