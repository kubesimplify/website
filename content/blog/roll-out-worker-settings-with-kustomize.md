---
title: "Roll out worker settings with a Kustomize ConfigMap"
seoTitle: "Roll out ConfigMap environment changes with Kustomize"
seoDescription: "Render a worker Deployment with Kustomize, change a staging timeout, and verify that the generated ConfigMap changes the Pod template."
datePublished: 2026-12-04T07:00:00.000Z
slug: roll-out-worker-settings-with-kustomize
author: zhang-bo
tags: ["kubernetes", "kustomize", "gitops"]
---

A worker reads its lookup timeout and retry limit from environment variables when its container starts. If those values come from a ConfigMap with a fixed name, updating the ConfigMap leaves the Deployment's Pod template visibly unchanged. That is easy to miss in review: the new limit is in Git and in the cluster, but an existing worker can keep using its previous settings.

I maintain [EasyDown's media API](https://easydown.org/docs/en/api) for public post URLs. A worker calling a metered API is a useful example because a timeout or retry change can affect both response time and usage. This small fixture uses Kustomize to show exactly where that change appears in the rendered Deployment. The sample container only prints its settings and sleeps. It makes no API requests.

## Put the defaults in a base

Create these three files from an empty directory. I used kubectl v1.34.1, which embeds Kustomize v5.7.1. The commands below render manifests locally and do not modify a cluster.

In `base/kustomization.yaml`, define the settings as literals:

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - deployment.yaml
configMapGenerator:
  - name: preview-worker-settings
    literals:
      - LOOKUP_TIMEOUT_MS=2500
      - LOOKUP_MAX_ATTEMPTS=2
```

In `base/deployment.yaml`, refer to the logical ConfigMap name:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: preview-worker
spec:
  replicas: 1
  selector:
    matchLabels:
      app: preview-worker
  template:
    metadata:
      labels:
        app: preview-worker
    spec:
      automountServiceAccountToken: false
      containers:
        - name: worker
          image: busybox:1.37
          command: ["/bin/sh", "-c"]
          args:
            - |
              printf 'timeout=%s ms, max attempts=%s\n' "$LOOKUP_TIMEOUT_MS" "$LOOKUP_MAX_ATTEMPTS"
              exec sleep 3600
          envFrom:
            - configMapRef:
                name: preview-worker-settings
```

In `overlays/staging/kustomization.yaml`, use `behavior: merge` to supply a staging timeout and keep the base retry limit:

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: staging
resources:
  - ../../base
configMapGenerator:
  - name: preview-worker-settings
    behavior: merge
    literals:
      - LOOKUP_TIMEOUT_MS=1200
```

The namespace field sets the namespace on rendered resources. It does not create that namespace.

## Follow the reference in the rendered manifests

From the directory containing `base` and `overlays`, run:

```sh
kubectl kustomize overlays/staging > staging-before.yaml
```

Here is the relevant output from my render:

```yaml
apiVersion: v1
data:
  LOOKUP_MAX_ATTEMPTS: "2"
  LOOKUP_TIMEOUT_MS: "1200"
kind: ConfigMap
metadata:
  name: preview-worker-settings-hgh7fg6h2k
  namespace: staging
```

The Deployment's `spec.template.spec.containers[0].envFrom[0].configMapRef.name` in the same file is also `preview-worker-settings-hgh7fg6h2k`. You can write the simple name in the base because Kustomize rewrites the standard ConfigMap reference during the render.

Change the staging literal to `LOOKUP_TIMEOUT_MS=1800`, then run:

```sh
kubectl kustomize overlays/staging > staging-after.yaml
diff -u staging-before.yaml staging-after.yaml
```

With the same tool version, the changed lines include:

```diff
-  LOOKUP_TIMEOUT_MS: "1200"
+  LOOKUP_TIMEOUT_MS: "1800"
-  name: preview-worker-settings-hgh7fg6h2k
+  name: preview-worker-settings-97dhg445t6
-          name: preview-worker-settings-hgh7fg6h2k
+          name: preview-worker-settings-97dhg445t6
```

The last pair is inside the Pod template. That is the change that lets the Deployment controller start a rollout when these manifests are applied. It also makes the behavior visible in a rendered diff before any apply. I rendered the base again after changing the staging timeout and got identical base resources.

## Run the same comparison with a fixed name

Try adding this to the staging kustomization, then render once at 1200 and again at 1800:

```yaml
generatorOptions:
  disableNameSuffixHash: true
```

Both renders refer to `preview-worker-settings`, and their Pod templates are identical. Only the ConfigMap data differs. For a worker reading environment variables, that difference alone does not restart a running container. If a fixed name is required, arrange a Pod replacement explicitly or use an application that can reload its configuration.

I keep the hash suffix for these non-secret settings. If your GitOps controller prunes generated ConfigMaps, coordinate pruning with rollout and rollback so any Pods or retained revisions that need an older name can still use it. Keep credentials in a separate Secret, and remember that replacing Pods to load a new retry limit does not make in-flight calls idempotent.

The review check is straightforward. When a staging setting that the worker reads at startup changes, verify that the generated ConfigMap and the Pod template reference both change, that they still agree, and that the base renders as before.
