// Pure helpers for lab IAM roles: policy checks, names, trust policy, CLI text.
// This file never runs anything and never reads credentials (broker.js does that).

export const BOUNDARY_NAME = 'SkillsLabBoundary';
export const ROLE_PATH = '/skills-lab/';
export const MAX_POLICY_BYTES = 6144;

export class PolicyError extends Error {}

export function validatePolicy(policyJson) {
  if (typeof policyJson !== 'string') throw new PolicyError('Policy must be a JSON string');
  if (Buffer.byteLength(policyJson) > MAX_POLICY_BYTES) throw new PolicyError('Policy is larger than 6 KB');
  let doc;
  try { doc = JSON.parse(policyJson); } catch { throw new PolicyError('Policy is not valid JSON'); }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new PolicyError('Policy must be a JSON object');
  const statements = Array.isArray(doc.Statement) ? doc.Statement : doc.Statement ? [doc.Statement] : [];
  if (!statements.length) throw new PolicyError('Policy has no Statement');
  for (const s of statements) {
    if (s.Effect !== 'Allow') throw new PolicyError('Only "Effect": "Allow" statements are allowed');
    for (const k of ['NotAction', 'NotResource', 'Principal', 'NotPrincipal']) {
      if (k in s) throw new PolicyError(`${k} is not allowed`);
    }
    const actions = Array.isArray(s.Action) ? s.Action : [s.Action];
    if (!actions.length || actions.some((a) => typeof a !== 'string')) throw new PolicyError('Every statement needs Action strings');
    for (const a of actions) checkAction(a);
  }
  return doc;
}

function checkAction(action) {
  if (action.trim() === '*') throw new PolicyError('"Action": "*" is not allowed');
  const m = /^([a-zA-Z0-9-]+):([A-Za-z0-9*?]+)$/.exec(action);
  if (!m) throw new PolicyError(`Action "${action}" must look like service:Action with no wildcard in the service`);
  const service = m[1].toLowerCase();
  if (service === 'sts') throw new PolicyError(`sts actions are not allowed (${action})`);
  if (service === 'organizations') throw new PolicyError(`organizations actions are not allowed (${action})`);
  if (service === 'iam' && m[2] !== 'CreateServiceLinkedRole') throw new PolicyError(`iam actions are not allowed (${action}); only iam:CreateServiceLinkedRole`);
}

export function roleName(labId, purpose) {
  const slug = String(purpose || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';
  return `skills-lab-${labId}-${slug}`.slice(0, 64).replace(/-$/, '');
}

export const boundaryArn = (account) => `arn:aws:iam::${account}:policy/${BOUNDARY_NAME}`;
export const roleArn = (account, name) => `arn:aws:iam::${account}:role${ROLE_PATH}${name}`;

export function trustPolicy() {
  return JSON.stringify({
    Version: '2012-10-17',
    Statement: [{ Effect: 'Allow', Principal: { Service: 'pods.eks.amazonaws.com' }, Action: ['sts:AssumeRole', 'sts:TagSession'] }],
  });
}

export function parseEksArn(arn) {
  const m = /^arn:aws[a-z-]*:eks:([a-z0-9-]+):(\d{12}):cluster\/(.+)$/.exec(arn || '');
  return m ? { region: m[1], account: m[2], name: m[3], arn } : null;
}

export function cliString(argv) {
  const q = (s) => (/^[A-Za-z0-9_\-./:=@,+]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
  return 'aws ' + argv.map(q).join(' ');
}
