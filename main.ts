import { runBot } from "./vendor/makefun-bot.ts";
import { createStrategy, DEFAULT_PARAMS } from "./strategy.ts";
const strategy = createStrategy(DEFAULT_PARAMS);
await runBot(strategy);
