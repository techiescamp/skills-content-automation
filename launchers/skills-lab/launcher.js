#!/usr/bin/env node
'use strict';
// Lazy launcher for skills-lab. In a packed .mcpb the shared code is bundled as shared-launcher.js.
const fs = require('fs');
const path = require('path');
const bundled = path.join(__dirname, 'shared-launcher.js');
const shared = fs.existsSync(bundled) ? bundled : path.join(__dirname, '..', 'shared', 'launcher.js');
require(shared).main({ dir: __dirname, name: 'skills-lab', kind: 'lab' });
