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
    util-linux-misc \
    git \
    git-daemon \
    openssh-client \
    sqlite


# OpenCLI is the Go binary from the host, mounted read-only at /usr/local/opencli
RUN ln -sf /usr/local/opencli/opencli /usr/local/bin/opencli

# Platform-specific binaries
COPY encoded-${TARGETARCH}/ /

# no root podman socket, opencli forwards to the broker on the host and accounts' podman goes to their own sockets
ENV OPENCLI_BROKER=/run/openpanel/broker/broker.sock
# logins get the broker's grant, the host turns the grant checks on only for a panel that says so
ENV OPENPANEL_GRANTS=1

# Port
EXPOSE 2083

# hash of this file, opencli update swaps only the binary in a running container when it's the same
ARG RUNTIME_ID=""
LABEL com.openpanel.runtime="${RUNTIME_ID}"

# Entrypoint
CMD ["/openpanel"]
