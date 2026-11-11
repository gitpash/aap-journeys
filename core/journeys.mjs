#!/usr/bin/env node
import { main } from './cli.mjs';

const { code, text } = main(process.argv.slice(2), process.cwd());
process.stdout.write(text);
process.exitCode = code;
