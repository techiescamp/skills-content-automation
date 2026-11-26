#!/usr/bin/env node
// Fake `open -a Docker`: brings the fake Docker "up" unless FAKE_OPEN_NOOP is set.
const fs = require('fs');
const path = require('path');
fs.appendFileSync(path.join(process.env.FAKE_DOCKER_DIR, 'calls.jsonl'), JSON.stringify({ open: process.argv.slice(2) }) + '\n');
if (!process.env.FAKE_OPEN_NOOP) fs.writeFileSync(path.join(process.env.FAKE_DOCKER_DIR, 'up'), '');
