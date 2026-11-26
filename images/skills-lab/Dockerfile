# ---- tools stage: download pinned CLIs (checksums verified where upstream publishes them) ----
FROM debian:bookworm-slim AS tools
ARG TARGETARCH
ARG KUBECTL_VERSION=v1.37.2
ARG HELM_VERSION=v4.3.2
ARG KIND_VERSION=v0.33.0
ARG DOCKER_VERSION=29.10.0
ARG AWSCLI_VERSION=2.42.2
ARG DOCTL_VERSION=2.8.0
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip && rm -rf /var/lib/apt/lists/*
WORKDIR /dl
RUN set -eux; \
    case "$TARGETARCH" in amd64) UARCH=x86_64 ;; arm64) UARCH=aarch64 ;; *) echo "unsupported $TARGETARCH"; exit 1 ;; esac; \
    mkdir -p /out/bin; \
    curl -fsSLo kubectl "https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/${TARGETARCH}/kubectl"; \
    echo "$(curl -fsSL https://dl.k8s.io/release/${KUBECTL_VERSION}/bin/linux/${TARGETARCH}/kubectl.sha256)  kubectl" | sha256sum -c -; \
    install -m 0755 kubectl /out/bin/kubectl; \
    curl -fsSLo helm.tgz "https://get.helm.sh/helm-${HELM_VERSION}-linux-${TARGETARCH}.tar.gz"; \
    echo "$(curl -fsSL https://get.helm.sh/helm-${HELM_VERSION}-linux-${TARGETARCH}.tar.gz.sha256sum | cut -d' ' -f1)  helm.tgz" | sha256sum -c -; \
    tar -xzf helm.tgz && install -m 0755 linux-${TARGETARCH}/helm /out/bin/helm; \
    curl -fsSLo kind "https://github.com/kubernetes-sigs/kind/releases/download/${KIND_VERSION}/kind-linux-${TARGETARCH}"; \
    echo "$(curl -fsSL https://github.com/kubernetes-sigs/kind/releases/download/${KIND_VERSION}/kind-linux-${TARGETARCH}.sha256sum | cut -d' ' -f1)  kind" | sha256sum -c -; \
    install -m 0755 kind /out/bin/kind; \
    curl -fsSLo doctl.tgz "https://github.com/digitalocean/doctl/releases/download/v${DOCTL_VERSION}/doctl-${DOCTL_VERSION}-linux-${TARGETARCH}.tar.gz"; \
    echo "$(curl -fsSL https://github.com/digitalocean/doctl/releases/download/v${DOCTL_VERSION}/doctl-${DOCTL_VERSION}-checksums.sha256 | grep "linux-${TARGETARCH}.tar.gz" | cut -d' ' -f1)  doctl.tgz" | sha256sum -c -; \
    tar -xzf doctl.tgz && install -m 0755 doctl /out/bin/doctl; \
    curl -fsSLo docker.tgz "https://download.docker.com/linux/static/stable/${UARCH}/docker-${DOCKER_VERSION}.tgz"; \
    tar -xzf docker.tgz && install -m 0755 docker/docker /out/bin/docker; \
    curl -fsSLo awscli.zip "https://awscli.amazonaws.com/awscli-exe-linux-${UARCH}-${AWSCLI_VERSION}.zip"; \
    unzip -q awscli.zip && ./aws/install --install-dir /usr/local/aws-cli --bin-dir /out/aws-bin; \
    /out/bin/kubectl version --client; /out/bin/helm version --short; /out/bin/kind version; /out/bin/doctl version; /out/bin/docker --version

# ---- runtime ----
FROM node:26.13.1-bookworm-slim
ARG IMAGE_VERSION=0.0.0
LABEL org.opencontainers.image.title="skills-lab" \
      org.opencontainers.image.description="Skills Content Lab: lab runner + broker MCP server" \
      org.opencontainers.image.version=$IMAGE_VERSION
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/* \
 && useradd -m -u 1001 -s /usr/sbin/nologin lab \
 && mkdir -p /home/lab/.kube /home/lab/.aws /home/lab/.config/doctl && chown -R lab:lab /home/lab
COPY --from=tools /out/bin/ /usr/local/bin/
COPY --from=tools /usr/local/aws-cli /usr/local/aws-cli
RUN ln -s /usr/local/aws-cli/v2/current/bin/aws /usr/local/bin/aws && aws --version
ENV NODE_ENV=production IMAGE_VERSION=$IMAGE_VERSION AWS_CLI_AUTO_PROMPT=off AWS_PAGER=""
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
# Non-root. The launcher adds the Docker socket's group at start (docker run --group-add <gid>).
USER lab
ENTRYPOINT ["node","src/stdio.js"]
