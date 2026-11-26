import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, tokenize, GuardError } from '../src/guard.js';

const refused = (cmd) => assert.throws(() => check(cmd), GuardError, `should refuse: ${cmd}`);
const allowed = (cmd) => assert.doesNotThrow(() => check(cmd), `should allow: ${cmd}`);

test('allowed: normal kubectl and helm', () => {
  allowed('kubectl get pods -o wide');
  allowed('kubectl -n lab-abc123 get pods');
  allowed('kubectl rollout status deployment/web --timeout=120s');
  allowed("kubectl get pods -o jsonpath='{.items[*].metadata.name}'");
  allowed('kubectl logs deploy/web --since=5m');
  allowed('kubectl exec deploy/web -- ls /');
  allowed('kubectl exec deploy/web -c nginx -- cat /etc/nginx/nginx.conf');
  allowed('kubectl run tmp --image=busybox --restart=Never -- sleep 5');
  allowed('kubectl cp ./a pod:/tmp/a');
  allowed('helm install web oci://registry-1.docker.io/bitnamicharts/nginx');
  allowed('helm list');
  allowed('kubectl get configmap -n x');
});
test('first word must be kubectl or helm', () => { refused('bash -c ls'); refused('/usr/bin/kubectl get pods'); refused('sh'); refused('docker ps'); refused('aws s3 ls'); });
test('no pipes', () => refused('kubectl get pods | grep web'));
test('no ;', () => refused('kubectl get pods; ls'));
test('no && or &', () => { refused('kubectl get pods && ls'); refused('kubectl get pods &'); });
test('no $( )', () => refused('kubectl get pods $(whoami)'));
test('no ${ }', () => refused('kubectl get pods ${HOME}'));
test('no backticks', () => refused('kubectl get pods `whoami`'));
test('no redirects', () => { refused('kubectl get pods > /tmp/x'); refused('kubectl apply -f - < x'); });
test('no newlines', () => refused('kubectl get pods\nls'));
for (const f of ['--kubeconfig', '--context', '--cluster', '--user', '--token', '--as', '--as-group', '--server', '--insecure-skip-tls-verify', '--kube-context', '--kube-token', '--kube-apiserver']) {
  test(`blocked flag ${f}`, () => { refused(`kubectl get pods ${f} x`); refused(`kubectl get pods ${f}=x`); refused(`helm list ${f}=x`); });
}
test('blocked flag -s', () => { refused('kubectl get pods -s https://x'); refused('kubectl get pods -shttps://x'); refused('kubectl get pods -s=https://x'); });
test('kubectl config refused', () => refused('kubectl config view'));
test('kubectl proxy refused', () => refused('kubectl proxy'));
test('kubectl port-forward refused', () => { refused('kubectl port-forward svc/web 8080:80'); refused('kubectl -n x port-forward svc/web 8080:80'); });
test('kubectl plugin refused', () => refused('kubectl plugin list'));
test('kubectl krew refused', () => refused('kubectl krew install x'));
test('kubectl cp to host refused', () => { refused('kubectl cp pod:/etc/passwd ./passwd'); refused('kubectl cp pod:/etc/passwd /tmp/x'); });
test('exec/run with -i/-t refused', () => {
  refused('kubectl exec -it deploy/web -- sh'); refused('kubectl exec -i deploy/web -- sh'); refused('kubectl exec -t deploy/web -- sh');
  refused('kubectl exec --stdin --tty deploy/web -- sh'); refused('kubectl run x --image=busybox -it -- sh'); refused('kubectl run x --image=busybox --tty=true');
});
test('helm plugin refused', () => refused('helm plugin install x'));
test('helm registry login refused', () => refused('helm registry login registry.example.com'));
test('tokenize respects quotes and never expands', () => {
  assert.deepEqual(tokenize(`kubectl get pods -l 'app in (a,b)' "x y"`), ['kubectl', 'get', 'pods', '-l', 'app in (a,b)', 'x y']);
  assert.throws(() => tokenize("kubectl 'x"), GuardError);
});
