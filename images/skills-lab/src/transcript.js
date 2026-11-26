// Per-lab transcript: labs/<id>/transcript.jsonl. Secrets are redacted before writing.
import fs from 'node:fs';
import path from 'node:path';

const RULES = [
  [/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g, '[REDACTED-JWT]'],
  [/^(\s*-?\s*token\s*:\s*).+$/gim, '$1[REDACTED]'],
  [/("token"\s*:\s*")[^"]+(")/gi, '$1[REDACTED]$2'],
  [/\b(AKIA|ASIA)[0-9A-Z]{16}\b/g, '[REDACTED-AWS-KEY-ID]'],
  [/(aws_secret_access_key|aws_session_token|SecretAccessKey|SessionToken)(["'\s:=]+)[A-Za-z0-9/+=]{16,}/gi, '$1$2[REDACTED]'],
  [/(client-key-data|client-certificate-data)(\s*:\s*)\S+/gi, '$1$2[REDACTED]'],
  [/\bdop_v1_[a-f0-9]{20,}\b/gi, '[REDACTED-DO-TOKEN]'],
];

export function redact(value) {
  if (typeof value === 'string') return RULES.reduce((s, [re, rep]) => s.replace(re, rep), value);
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redact(v)]));
  return value;
}

export function createTranscript(state) {
  const file = (id) => path.join(state.dir(id), 'transcript.jsonl');
  return {
    record(id, entry) {
      fs.mkdirSync(state.dir(id), { recursive: true, mode: 0o700 });
      const line = JSON.stringify(redact({ time: new Date().toISOString(), ...entry }));
      fs.appendFileSync(file(id), line + '\n', { mode: 0o600 });
    },
    read(id) {
      let text = '';
      try { text = fs.readFileSync(file(id), 'utf8'); } catch { return []; }
      return text.split('\n').filter(Boolean).map((l, i) => ({ step: i + 1, ...JSON.parse(l) }));
    },
  };
}
