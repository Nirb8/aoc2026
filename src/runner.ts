// Runs in a child process: node --import tsx src/runner.ts <day> <part> <inputFile>
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const [dayArg, partArg, inputFile] = process.argv.slice(2);
const day = String(dayArg).padStart(2, "0");
const input = readFileSync(inputFile, "utf8");

const mod = await import(pathToFileURL(resolve("solutions", `day${day}.ts`)).href);
const fn = mod[`part${partArg}`];
if (typeof fn !== "function") throw new Error(`day${day}.ts does not export part${partArg}`);

const start = performance.now();
const result = await fn(input);
const ms = performance.now() - start;
process.stdout.write(`\n__AOC_RESULT__${JSON.stringify({ result: String(result), ms })}\n`);
