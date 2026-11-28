<!--
hands-on: yes
key points:
1. Every DNS lookup normally goes through kube-proxy's rules to a CoreDNS Pod, often on another node, and busy nodes drop some of these lookups.
2. NodeLocal DNSCache is a DNS cache on every node that answers on the same kube-dns IP, so Pods need no change.
3. NOTRACK rules let lookups skip conntrack and DNAT, so they stay on the node; misses go to CoreDNS over TCP.
4. One manifest turns it on, and the cache hit counters prove it works.
question chain:
What goes wrong with DNS on a busy node? → What is NodeLocal DNSCache? → How does a lookup reach the cache? → What if the cache has no answer? → How do I turn it on? → How do I know it works? → What can go wrong?
-->

In this guide, you will learn what NodeLocal DNSCache is, how it works, and how to set it up and test it.

Let's start with a real-world problem.

Imagine a **`checkout-api`** app that calls a **`payments`** Service on every request. Before each call, the app needs the IP of **`payments`**. So it asks the cluster's DNS server, CoreDNS.

On a quiet cluster, nobody notices. But the CoreDNS Pods may run on another node, so every lookup crosses the network.

Picture a busy node during a sale. A few lookups get dropped on the way, so the app waits and retries.

As a result, one lookup can take [up to 30 seconds](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#:~:text=up%20to%2030s), and the checkout hangs.

The diagram below shows this lookup crossing to a CoreDNS Pod on another node.

<div class="kg-card kg-callout-card kg-callout-card-grey"><div class="kg-callout-emoji">🖼️</div><div class="kg-callout-text"><strong>Diagram 1 of 3:</strong> The problem. <a href="{{CANVAS_LINK}}">Open the Excalidraw canvas</a> and export frame "1. The Problem". Replace this box with the image before publishing.</div></div>

*So what if each node could answer these lookups by itself?*

That's what NodeLocal DNSCache does. Let's see what it is.

## What Is NodeLocal DNSCache

NodeLocal DNSCache is a Kubernetes add-on that runs a small DNS cache on every node. A DNS cache is a store of recent answers. When a Pod asks for a name it asked before, the cache answers right away.

Think of it like a notepad by the phone. You write a number down once, and then you read it from there.

For **`checkout-api`**, this means the second lookup for **`payments`** never leaves the node. It helps most on busy clusters with many lookups, or when apps see random DNS timeouts.

Behind the scenes, the add-on is a [DaemonSet](https://devopscube.com/kubernetes-daemonset/) named **`node-local-dns`**. A DaemonSet runs one copy of a Pod on every node, so each node gets its own cache Pod.

Best of all, your Pods need no change. *But how does a Pod reach the cache when it still asks the same DNS server?*

## How a Lookup Reaches the Cache

CoreDNS sits behind a Service named **`kube-dns`**, so every Pod sends its lookups to that Service's IP, **`10.96.0.10`** here.

The diagram below follows one lookup when the cache already has the answer.

<div class="kg-card kg-callout-card kg-callout-card-grey"><div class="kg-callout-emoji">🖼️</div><div class="kg-callout-text"><strong>Diagram 2 of 3:</strong> Cache hit. <a href="{{CANVAS_LINK}}">Open the Excalidraw canvas</a> and export frame "2. Cache Hit". Replace this box with the image before publishing.</div></div>

In step 1, **`checkout-api`** sends its lookup to **`10.96.0.10`** on port 53. Normally, the node's packet rules take over here. These rules are called iptables, and [kube-proxy](https://devopscube.com/kubernetes-architecture-explained/) writes them.

One rule changes the destination from the Service IP to a CoreDNS Pod IP. This change is called DNAT. To remember it, the kernel writes it in a list called conntrack.

On a busy node, that list is where lookups get dropped.

This is where the cache steps in. In step 2, a rule from the **`node-local-dns`** Pod marks the lookup as NOTRACK. The kernel checks this rule first, so it skips conntrack for the packet.

Because the packet isn't tracked, the DNAT rule never runs in step 3. The destination stays **`10.96.0.10`**, and the packet doesn't leave the node.

Then, in step 4, the kernel hands the packet to the cache. This works because the cache Pod has added **`10.96.0.10`** to a network interface named **`nodelocaldns`**. To the kernel, the lookup is now addressed to this node.

Finally, in steps 5 and 6, the cache finds **`payments`** and sends the answer back, all on the same node.

*But what if the cache doesn't have the answer yet?*

## When the Cache Has No Answer

This happens on the first lookup for a name, or when a saved answer expires. So the cache must ask CoreDNS itself, as the diagram below shows.

<div class="kg-card kg-callout-card kg-callout-card-grey"><div class="kg-callout-emoji">🖼️</div><div class="kg-callout-text"><strong>Diagram 3 of 3:</strong> Cache miss. <a href="{{CANVAS_LINK}}">Open the Excalidraw canvas</a> and export frame "3. Cache Miss". Replace this box with the image before publishing.</div></div>

There's a catch, though. The cache can't use **`10.96.0.10`** to reach CoreDNS, because that IP now points to the cache. For this reason, the setup adds a second Service, **`kube-dns-upstream`**, with its own IP.

In steps 1 and 2, the lookup reaches the cache, and the cache finds nothing. Then, in step 3, it sends the lookup to **`kube-dns-upstream`** over TCP instead of UDP.

TCP matters here. UDP never confirms delivery, so a dropped packet means a long wait, but [TCP resends lost packets](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#motivation).

In steps 4 and 5, kube-proxy's usual rules send the query to a CoreDNS Pod, and the answer comes back. The cache keeps it for up to 30 seconds, so the next lookups become cache hits.

Now that you know how a lookup flows, let's turn the cache on.

## Enabling NodeLocal DNSCache

To follow along, you need a Kubernetes cluster with [at least two worker nodes](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#before-you-begin) and kube-proxy in iptables mode. IPVS mode also works, but it needs a [kubelet change](https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#configuration), so we use iptables mode here.

First, let's create the example. The **`payments`** Service needs no Pods, because a lookup only needs the Service.

```bash
kubectl apply -f - <<EOF
apiVersion: v1
kind: Namespace
metadata:
  name: checkout
---
apiVersion: v1
kind: Service
metadata:
  name: payments
  namespace: checkout
spec:
  selector:
    app: payments
  ports:
  - port: 80
    targetPort: 8080
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-api
  namespace: checkout
spec:
  replicas: 1
  selector:
    matchLabels:
      app: checkout-api
  template:
    metadata:
      labels:
        app: checkout-api
    spec:
      containers:
      - name: client
        image: busybox:1.37
        command:
        - sh
        - -c
        - while true; do nslookup payments.checkout.svc.cluster.local; sleep 1; done
EOF
```

The **`checkout-api`** Deployment looks up **`payments`** every second. Next, we save the **`kube-dns`** IP in a variable, because the cache must answer on it.

```bash
coredns=$(kubectl get svc kube-dns -n kube-system -o jsonpath='{.spec.clusterIP}')
```

After that, download the official manifest, pinned to a fixed version.

```bash
curl -fsSL -o nodelocaldns.yaml \
  https://raw.githubusercontent.com/kubernetes/kubernetes/545f9e7e2af324b2bcb5b2932d9f884845b73f90/cluster/addons/dns/nodelocaldns/nodelocaldns.yaml
```

This **`sed`** command fills in three placeholders, including the extra IP, **`169.254.20.10`**. It's a link-local IP, so it only works inside one node.

```bash
sed -i \
  -e "s/__PILLAR__LOCAL__DNS__/169.254.20.10/g" \
  -e "s/__PILLAR__DNS__DOMAIN__/cluster.local/g" \
  -e "s/__PILLAR__DNS__SERVER__/$coredns/g" \
  nodelocaldns.yaml
```

The cache Pods fill in the other placeholders when they start, so we can apply the manifest right away.

```bash
kubectl apply -f nodelocaldns.yaml
```

The cache is running now. *Does **`checkout-api`** use it, though?*

## Checking That Pods Use the Cache

First, let's confirm that the Pod still asks the same DNS server.

```bash
kubectl exec -n checkout deploy/checkout-api -- cat /etc/resolv.conf
```

The output below is trimmed to the DNS server line.

```text
nameserver 10.96.0.10
```

Notice that the server is still **`10.96.0.10`**, so nothing changed inside the Pod.

Next, let's read the cache's own counters. Wait about a minute after the install first, because the cache adds its rules on its [first sync](https://github.com/kubernetes-sigs/node-local-dns/blob/41fa6b9242f7cc32d12bb476a24cbf3d1/cmd/node-cache/app/cache_app.go#L246-L270), not at start.

These two commands find the cache Pod that runs on the same node as **`checkout-api`**.

```bash
NODE=$(kubectl get pods -n checkout -l app=checkout-api \
  -o jsonpath='{.items[0].spec.nodeName}')
POD=$(kubectl get pods -n kube-system -l k8s-app=node-local-dns \
  --field-selector spec.nodeName=$NODE \
  -o jsonpath='{.items[0].metadata.name}')
```

With that name, we read the Pod's metrics on port 9253 through the API server.

```bash
kubectl get --raw "/api/v1/namespaces/kube-system/pods/$POD:9253/proxy/metrics" \
  | grep -E '^coredns_cache_(hits|requests)_total'
```

The output below is trimmed to the lookups for cluster names.

```text
coredns_cache_hits_total{server="dns://10.96.0.10:53",type="denial",view="",zones="cluster.local."} 8
coredns_cache_hits_total{server="dns://10.96.0.10:53",type="success",view="",zones="cluster.local."} 10
coredns_cache_requests_total{server="dns://10.96.0.10:53",view="",zones="cluster.local."} 22
```

The **`server`** label shows **`10.96.0.10`**. This means the cache answered lookups sent to the **`kube-dns`** IP, and 18 of the 22 lookups were cache hits.

<div class="kg-card kg-callout-card kg-callout-card-yellow"><div class="kg-callout-emoji">⚠️</div><div class="kg-callout-text"><strong>Memory:</strong> The manifest sets no memory limit. If the cache is killed for using too much memory, its rules <a href="https://kubernetes.io/docs/tasks/administer-cluster/nodelocaldns/#setting-memory-limits">stay behind</a>, and DNS on that node fails until it restarts. So measure its peak use, then set a limit above it.</div></div>

In simple terms, NodeLocal DNSCache gives every node its own DNS cache on the IP your Pods already use. Your apps stop waiting on lookups that cross the network.
