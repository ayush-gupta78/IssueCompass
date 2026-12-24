#!/usr/bin/env node
import { createProgram, reportError } from "./cli.js";
try {
  await createProgram().parseAsync();
} catch (error) {
  process.exitCode = reportError(error);
}
