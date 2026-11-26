#!/usr/bin/env node
'use strict';
// Lazy launcher for skills-ghost-drafts. In a packed .mcpb the shared code is bundled as shared-launcher.js.
const fs = require('fs');
const path = require('path');
const bundled = path.join(__dirname, 'shared-launcher.js');
const shared = fs.existsSync(bundled) ? bundled : path.join(__dirname, '..', 'shared', 'launcher.js');
require(shared).main({ dir: __dirname, name: 'skills-ghost-drafts', kind: 'ghost' });
