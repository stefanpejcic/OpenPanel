FROM --platform=linux/$TARGETARCH alpine:3.22

ARG TARGETARCH

LABEL maintainer="stefan@pejcic.rs"
LABEL author="Stefan Pejcic"

WORKDIR /

# Runtime dependencies
RUN apk add --no-cache \
    bash \
    grep \
    procps \
    coreutils \
    findutils \
    wget \
    curl \
    mariadb-client \
    zip \
    unzip \
    jq \
    openssl \
    podman \
    podman-compose \
    tzdata \
    gawk \
    tar \
    gzip \
    acl \
    util-linux-misc \
    attr \
    shadow \
    quota-tools \
    git \
    git-daemon \
    openssh-client \
    sqlite


# OpenCLI is the Go binary from the host, mounted read-only at /usr/local/opencli
RUN ln -sf /usr/local/opencli/opencli /usr/local/bin/opencli

# Platform-specific binaries
COPY encoded-${TARGETARCH}/ /

# Podman socket
ENV CONTAINER_HOST=unix:///run/podman/podman.sock
ENV DOCKER_HOST=unix:///run/podman/podman.sock

# Port
EXPOSE 2083

# hash of this file, opencli update swaps only the binary in a running container when it's the same
ARG RUNTIME_ID=""
LABEL com.openpanel.runtime="${RUNTIME_ID}"

# Entrypoint
CMD ["/openpanel"]
