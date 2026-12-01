<!--
MODEL TIP (style example only). Topic: Pod topology spread constraints.
Copy the way it is written, never its sentences, names or numbers. The outputs here
show the shape of a real run; a real tip uses only its own lab output.
hands-on: yes
Key points:
1. By default, the scheduler only prefers to spread Pods, so replicas can pile up in one zone.
2. A topology spread constraint tells the scheduler how uneven the Pods may be across zones.
3. The scheduler counts matching Pods per zone and rejects zones that would break maxSkew.
4. One field in the Deployment turns it on, and kubectl shows where each Pod landed.
Question chain: What goes wrong? → What is a topology spread constraint? → How does the scheduler use it? → What if no zone fits? → How do I add one? → How do I know it worked?
-->

In this guide, you will learn what topology spread constraints are, how the scheduler uses them, and how to add one to a Deployment.

Let's start with a real-world problem.

Imagine a **`payments-api`** Deployment with four replicas. It runs on worker nodes in two zones. A zone is a separate data centre, so one zone can fail while the other keeps running.

You expect two replicas in each zone. After a busy week of deploys, though, three of the four sit in **`zone-a`**.

By default, the scheduler treats an even spread as a wish, not a rule. The scheduler is the part of Kubernetes that picks a node for each Pod. So when **`zone-a`** has more room, more Pods land there.

The diagram below shows what happens when **`zone-a`** goes down.

<div class="kg-card kg-callout-card kg-callout-card-grey"><div class="kg-callout-emoji">🖼️</div><div class="kg-callout-text"><strong>Diagram 1 of 2:</strong> The problem. <a href="{{CANVAS_LINK}}">Open the Excalidraw canvas</a> and export frame "1. The Problem: Replicas Pile Up". Replace this box with the image before publishing.</div></div>

Only one replica is left to take every payment, so checkouts start to time out.

*So how do we tell the scheduler that an even spread is a must, not a wish?*

Let's look at the rule that does this, and how to add it.

## What Are Topology Spread Constraints

A topology spread constraint is a rule that tells the scheduler how evenly to spread matching Pods across zones or nodes. With it, an even spread becomes a must, not a wish.

Think of a school trip with two buses. If the teacher must split the class evenly, a broken bus stops only half the class.

For **`payments-api`**, this means one zone failure takes at most half the replicas. The rule helps most for any Service with several replicas that must survive a [zone or node failure](https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/#motivation).

The rule is a few lines in the Pod spec, under **`topologySpreadConstraints`**. Each line answers one question the scheduler must ask.

```yaml
topologySpreadConstraints:
- topologyKey: topology.kubernetes.io/zone
  labelSelector:
    matchLabels:
      app: payments-api
  maxSkew: 1
```

First, **`topologyKey`** says what to spread across. Here it's the zone label on each node, so the scheduler groups nodes by zone.

Then **`labelSelector`** says which Pods to count, so other apps don't change the numbers. Finally, **`maxSkew`** says how uneven is too uneven. With **`1`**, the zones may differ by one Pod at most.

*But how does the scheduler use these numbers when a new Pod arrives?*

## How the Scheduler Counts Each Zone

In this section, we watch the scheduler place one new Pod with the rule in place. The key idea: before it picks a zone, it counts Pods and rejects any zone that makes the gap too big.

The diagram below follows the fourth **`payments-api`** Pod.

<div class="kg-card kg-callout-card kg-callout-card-grey"><div class="kg-callout-emoji">🖼️</div><div class="kg-callout-text"><strong>Diagram 2 of 2:</strong> How the scheduler places a Pod. <a href="{{CANVAS_LINK}}">Open the Excalidraw canvas</a> and export frame "2. How the Scheduler Checks maxSkew". Replace this box with the image before publishing.</div></div>

The new Pod first waits with no node. The scheduler picks it up and reads its constraint: spread by zone, with a **`maxSkew`** of **`1`**.

From there, the scheduler counts the Pods that match **`app: payments-api`** in each zone. **`zone-a`** has two, and **`zone-b`** has one.

Next, it tries the new Pod in each zone. In **`zone-a`**, the count would be three against one. That gap of two is the skew, and it's bigger than one.

In **`zone-b`**, the count would be two against two, with a skew of zero. That's why the scheduler [places the Pod](https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/#example-one-topologyspreadconstraint) to a node in **`zone-b`**.

There's a catch, though. *What if every zone would break the rule?*

That's what **`whenUnsatisfiable`** decides. If it's **`DoNotSchedule`**, the default, the Pod stays Pending. Pending is the state of a Pod that has no node yet.

If it's **`ScheduleAnyway`**, the Pod still gets a node, and the scheduler only prefers the zone with the smallest skew. That's the soft rule the scheduler [uses by default](https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/#internal-default-constraints), and it's why the replicas piled up.

Now let's give **`payments-api`** the strict rule.

## Spreading payments-api Across Two Zones

Let's add the rule to **`payments-api`** and check where its Pods land.

You need a cluster with worker nodes in at least two zones. Also, each node needs the **`topology.kubernetes.io/zone`** label, which managed clusters such as EKS set for you.

First, let's check which zone each node is in. The **`-L`** flag adds the label as a column.

```bash
kubectl get nodes -L topology.kubernetes.io/zone
```

The output lists two workers in each zone.

```text
NAME             STATUS   ROLES    AGE   VERSION   ZONE
worker-a1        Ready    <none>   20m   v1.34.1   zone-a
worker-a2        Ready    <none>   20m   v1.34.1   zone-a
worker-b1        Ready    <none>   20m   v1.34.1   zone-b
worker-b2        Ready    <none>   20m   v1.34.1   zone-b
```

Next, we create a **`payments`** namespace and **`payments-api`**, with the constraint in its Pod spec.

```bash
kubectl apply -f - <<EOF
apiVersion: v1
kind: Namespace
metadata:
  name: payments
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payments-api
  namespace: payments
spec:
  replicas: 4
  selector:
    matchLabels:
      app: payments-api
  template:
    metadata:
      labels:
        app: payments-api
    spec:
      topologySpreadConstraints:
      - maxSkew: 1
        topologyKey: topology.kubernetes.io/zone
        whenUnsatisfiable: DoNotSchedule
        labelSelector:
          matchLabels:
            app: payments-api
      containers:
      - name: payments-api
        image: nginx:1.27
EOF
```

The **`labelSelector`** matches the Pod's own label, so the scheduler counts only **`payments-api`** Pods.

To see where the Pods landed, we print each Pod with its node.

```bash
kubectl get pods -n payments \
  -o custom-columns=POD:.metadata.name,NODE:.spec.nodeName
```

Two Pods run on **`zone-a`** nodes, and two run on **`zone-b`** nodes.

```text
POD                             NODE
payments-api-7c9d8f6b5d-4kxqz   worker-a1
payments-api-7c9d8f6b5d-9lmtw   worker-b1
payments-api-7c9d8f6b5d-h2rpd   worker-a2
payments-api-7c9d8f6b5d-x8vns   worker-b2
```

This is the even split we wanted. If **`zone-a`** fails now, two replicas keep taking payments.

<div class="kg-card kg-callout-card kg-callout-card-yellow"><div class="kg-callout-emoji">⚠️</div><div class="kg-callout-text"><strong>Scaling down:</strong> The scheduler checks the rule only when it places a Pod. Removing Pods can leave the zones <a href="https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/#known-limitations">uneven again</a>, so a tool such as the Descheduler is needed to rebalance them.</div></div>

So the next time a zone goes down, **`payments-api`** keeps half its replicas and checkouts keep working. One field in the Pod spec turns the scheduler's wish into a rule, and **`kubectl`** shows the split.

<!-- DIAGRAMS -->
1. The Problem: Replicas Pile Up (landscape). Simple use-case diagram, numbered: no. Parts: payments-api Deployment; zone-a with three Pods and a ❌ "Zone Down"; zone-b with one Pod; result card ❌ Checkouts Time Out.
2. How the Scheduler Checks maxSkew (landscape). Request flow, numbered: yes. Steps: 1 Pending Pod; 2 scheduler reads the constraint (zone, maxSkew 1); 3 counts matching Pods per zone (zone-a 2, zone-b 1); 4 tests each zone (zone-a skew 2 ❌, zone-b skew 0 ✅); 5 binds the Pod to a node in zone-b.
