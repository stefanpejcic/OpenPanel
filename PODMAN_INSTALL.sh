#!/bin/bash
################################################################################
# OpenPanel Installer ✌️
# https://openpanel.com/install
#
# Supported OS:            Ubuntu, Debian, AlmaLinux, RockyLinux, CentOS, Oracle Linux
# Supported Architecture:  x86_64(AMD64), AArch64(ARM64)
#
# Usage:                   bash <(curl -sSL https://openpanel.org/)
# Author:                  Stefan Pejcic <stefan@pejcic.rs>
# Created:                 11.07.2023
# Last Modified:           18.12.2026
################################################################################
# shellcheck disable=SC2015

GREEN='\033[0;32m'; YELLOW='\033[0;33m'; RED='\033[0;31m'; RESET='\033[0m'
export TERM=xterm-256color DEBIAN_FRONTEND=noninteractive

# defaults
PANEL_VERSION=""
CUSTOM_VERSION=false
ADMIN_PORT=2087
USER_PORT=2083
SKIP_APT_UPDATE=false
SKIP_DNS_SERVER=false
SKIP_FIREWALL=false
REPAIR=false
SET_HOSTNAME_NOW=false
USE_SELFSIGNED=false
SETUP_SWAP_ANYWAY=false
CORAZA=true
IMUNIFY_AV=false
SWAP_FILE=""     # empty: sized by RAM in setup_swap
SET_PREMIUM=false
SET_ADMIN_USERNAME=false
SET_ADMIN_PASSWORD=false
LICENSE="Community"
post_install_path=""
new_hostname=""
separate_panel_domain=""
custom_username=""
custom_password=""
license_key=""

readonly DEFAULT_PANEL_VERSION="2.2.0"
readonly CONTAINER_ENGINE="podman"
readonly SHARED_STORE="/var/lib/containers/shared-storage"
readonly ETC_DIR="/etc/openpanel/"
readonly LOG_FILE="openpanel_install.log"
readonly SERVICES_DIR="/etc/systemd/system/"
readonly CONFIG_FILE="${ETC_DIR}openpanel/conf/openpanel.config"

exec > >(tee -a "$LOG_FILE") 2>&1
echo "" > /root/openpanel_restart_needed

ok()   { echo -e "[${GREEN} OK ${RESET}] $*"; }
warn() { echo -e "[${YELLOW}  ! ${RESET}] $*"; }
fail() { echo -e "[${RED}  X ${RESET}] $*"; }

die() {
    echo -e "${RED}INSTALLATION FAILED${RESET} - Please retry with '--repair' flag to retry. You can also add '-x' right after bash command to see the actual progress of this script and the exact errors. \nError message from the script: $2" >&2
    exit 1
}

run() {
    local ts; ts=$(date +'%Y-%m-%d %H:%M:%S')
    echo "[$ts] COMMAND: $*" >> "$LOG_FILE"
    "$@" >/dev/null 2>&1
}

declare -A _PKG_CACHE=()
_build_pkg_cache() {
    case "$PACKAGE_MANAGER" in
        apt-get)
            while IFS= read -r line; do
                [[ "$line" =~ ^ii[[:space:]]+([^[:space:]]+) ]] && _PKG_CACHE["${BASH_REMATCH[1]%%:*}"]=1
            done < <(dpkg -l 2>/dev/null)
            ;;
        yum|dnf)
            while IFS= read -r pkg; do
                _PKG_CACHE["$pkg"]=1
            done < <("$PACKAGE_MANAGER" list installed 2>/dev/null | awk 'NR>1{sub(/\.[^.]+$/,"",$1); print $1}')
            ;;
    esac
}

pkg_installed() {
    [[ "${_PKG_CACHE[$1]+_}" ]] || [[ "${_PKG_CACHE[${1%%:*}]+_}" ]]
}

line() { printf '%*s\n' "${COLUMNS:-$(tput cols)}" '' | tr ' ' -; }

show_help() {
    cat <<EOF
Available options:
  --key=<key>                 License key for OpenPanel Enterprise edition.
  --join-cluster=<invite>     Join a multi-server cluster as a slave, needs --key.
  --domain=<domain>           Domain for OpenAdmin and OpenPanel.
  --panel-domain=<domain>     Separate domain just for OpenPanel UI.
  --username=<username>       Admin username (random if not provided).
  --password=<password>       Admin password (random if not provided).
  --version=<version>         Custom OpenPanel version to install.
  --admin-port=<port>         Port for OpenAdmin (default: 2087).
  --user-port=<port>          Port for OpenPanel (default: 2083).
  --imunifyav                 Install and set up ImunifyAV.
  --skip-requirements         Skip requirements check.
  --skip-panel-check          Skip check for existing panels.
  --skip-apt-update           Skip package manager update.
  --skip-firewall             Skip Sentinel Firewall installation.
  --skip-dns-server           Skip DNS (Bind9) setup.
  --no-waf                    Disable CorazaWAF / OWASP ruleset.
  --post_install=<path>       Post-install script path or URL.
  --swap=<1-10>               Swap size in GB (default: sized by RAM).
  --selfsigned                Use a self-signed SSL certificate.
  --repair | --retry          Retry and overwrite existing installation.
  -h, --help                  Show this help message.
EOF
}

validate_port() {
    local name=$1 val=$2
    if [[ "$val" =~ ^[0-9]+$ ]] && (( val >= 1000 && val <= 30000 )); then
        echo "$val"
    else
        echo "Error: $name must be between 1000 and 30000" >&2; exit 1
    fi
}

parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            --key=*)           SET_PREMIUM=true;         license_key="${1#*=}" ;;
            --join-cluster=*)  cluster_invite="${1#*=}" ;;
            --domain=*)        SET_HOSTNAME_NOW=true;    new_hostname="${1#*=}" ;;
            --panel-domain=*)  SET_HOSTNAME_NOW=true;    separate_panel_domain="${1#*=}" ;;
            --username=*)      SET_ADMIN_USERNAME=true;  custom_username="${1#*=}" ;;
            --password=*)      SET_ADMIN_PASSWORD=true;  custom_password="${1#*=}" ;;
            --post_install=*)  post_install_path="${1#*=}" ;;
            --version=*)       CUSTOM_VERSION=true;      PANEL_VERSION="${1#*=}" ;;
            --swap=*)          SETUP_SWAP_ANYWAY=true;   SWAP_FILE="${1#*=}" ;;
            --admin-port=*)    ADMIN_PORT=$(validate_port "admin-port" "${1#*=}") ;;
            --user-port=*)     USER_PORT=$(validate_port "user-port"  "${1#*=}") ;;
            --skip-requirements) SKIP_REQUIREMENTS=true ;;
            --skip-panel-check)  SKIP_PANEL_CHECK=true ;;
            --skip-apt-update)   SKIP_APT_UPDATE=true ;;
            --skip-dns-server)   SKIP_DNS_SERVER=true ;;
            --skip-firewall)     SKIP_FIREWALL=true ;;
            --imunifyav)         IMUNIFY_AV=true ;;
            --no-waf)            CORAZA=false ;;
            --selfsigned)        USE_SELFSIGNED=true ;;
            --repair|--retry)    REPAIR=true; SKIP_PANEL_CHECK=true; SKIP_APT_UPDATE=true ;;
            -h|--help)           show_help; exit 0 ;;
            *) echo "Unknown option: $1"; show_help; exit 1 ;;
        esac
        shift
    done
    # fail now instead of after a full install, joining needs an Enterprise license
    if [[ -n "${cluster_invite:-}" && "$SET_PREMIUM" != true ]]; then
        echo "Error: --join-cluster needs an Enterprise license, add --key=<key>" >&2; exit 1
    fi
    if [[ "$OS_ID" == "rocky" ]]; then
        if [[ "$SKIP_FIREWALL" != true ]]; then
            die 1 "ERROR: Rocky Linux 10 does not support installing iptables, which is required by CSF. You can rerun the installation with the '--skip-firewall' flag to skip CSF installation."
        else
            warn "Without CSF or another firewall, all server ports will be exposed. Make sure you install and configure an alternative firewall before using this server in production."
        fi

        sed -i 's/^SELINUX=enforcing/SELINUX=disabled/' /etc/selinux/config
        setenforce 0
    fi
}

check_requirements() {
    [[ -n "${SKIP_REQUIREMENTS:-}" ]] && return

    [[ "$(id -u)" == "0" ]] || die 1 "You must be root to run this script."
    [[ "$(uname)" != "Darwin" ]] || die 1 "macOS is not supported."

    if [[ -f /.dockerenv || -f /run/.containerenv ]] || { tr '\0' '\n' < /proc/1/environ | grep -qi '^container='; }; then
        die 1 "Running inside a container is not supported."
    fi

    local ram_mb
    ram_mb=$(( $(grep MemTotal /proc/meminfo | awk '{print $2}') / 1024 ))
    disk_mb=$(( $(df / --output=avail | tail -1) / 1024 ))
    # a 2 GB server shows 1.8-1.95 GB here, the kernel and the hypervisor keep the rest
    (( ram_mb  >= 1700 )) || die 1 "At least 2 GB RAM required (detected: ${ram_mb} MB)."
    (( disk_mb >= 5120 )) || die 1 "At least 5 GB free disk space required (detected: ${disk_mb} MB)."
}


detect_installed_panels() {
    [[ -n "${SKIP_PANEL_CHECK:-}" ]] && return

    declare -A panels=([/usr/local/admin/]="OpenPanel" [/usr/local/cpanel/whostmgr]="cPanel WHM" [/opt/psa/version]="Plesk" [/usr/local/psa/version]="Plesk" [/usr/local/CyberPanel]="CyberPanel" [/usr/local/directadmin]="DirectAdmin" [/usr/local/mgr5]="ispmanager" [/usr/local/cwpsrv]="CentOS Web Panel (CWP)" [/usr/local/vesta]="VestaCP" [/usr/local/hestia]="HestiaCP" [/usr/local/httpd]="Apache WebServer" [/usr/local/apache2]="Apache WebServer" [/usr/sbin/httpd]="Apache WebServer" [/sbin/httpd]="Apache WebServer" [/usr/lib/nginx]="Nginx WebServer")
    for path in "${!panels[@]}"; do
        [[ -e "$path" ]] || continue
        local name="${panels[$path]}"
        if [[ "$name" == "OpenPanel" ]]; then
            die 1 "OpenPanel is already installed. To update, run: opencli update --force"
        elif [[ "$name" == *WebServer* ]]; then
            die 1 "$name is already installed. OpenPanel requires a clean server with no web servers."
        else
            die 1 "$name is installed. OpenPanel requires a clean server with no control panels."
        fi
    done

    ok "No conflicting panels or web servers found."
}

# --repair wipes /etc/openpanel and the panel database but leaves Linux users and their homes behind, so never run it over existing accounts
refuse_repair_with_users() {
    [[ "$REPAIR" == true ]] || return 0

    local -A found=()
    local name dir
    if command -v mariadb &>/dev/null && [[ -f /etc/my.cnf ]]; then
        while read -r name; do
            [[ -n "$name" ]] && found["$name"]=1
        done < <(timeout 10 mariadb --defaults-extra-file=/etc/my.cnf -D panel -N -se "SELECT username FROM users" 2>/dev/null)
    fi
    # https://github.com/stefanpejcic/OpenPanel/issues/1357
    for dir in "${ETC_DIR}openpanel/core/users"/*/ /home/*/; do
        name=$(basename "$dir")
        [[ "$dir" == /home/* && ! -f "${dir}docker-compose.yml" ]] && continue
        id "$name" &>/dev/null && found["$name"]=1
    done

    (( ${#found[@]} == 0 )) && return 0

    echo -e "${RED}REPAIR REFUSED${RESET} - OpenPanel users already exist on this server: ${!found[*]}" >&2
    echo "--repair reinstalls from scratch: it deletes /etc/openpanel and the panel database (users, plans, domains) but leaves Linux users and /home behind." >&2
    echo "It is only meant to retry a failed first install. To update or fix an existing server, run: opencli update --force" >&2
    exit 1
}

detect_os_and_package_manager() {
    [[ -f /etc/os-release ]] || die 1 "Cannot detect OS: /etc/os-release not found."
    # shellcheck disable=SC1091
    . /etc/os-release
    OS_ID="${ID,,}"
    OS_VERSION_ID="${VERSION_ID:-}"
    OS_CODENAME="${VERSION_CODENAME:-}"
    OS_NAME="${NAME:-}"
    export OS_ID OS_VERSION_ID OS_CODENAME OS_NAME

    case "$OS_ID" in
        ubuntu|debian)               PACKAGE_MANAGER="apt-get" ;;
        fedora|rocky|almalinux|alma|openeuler|ol) PACKAGE_MANAGER="dnf" ;;
        centos)                      PACKAGE_MANAGER="yum" ;;
        *) die 1 "Unsupported OS: $OS_ID" ;;
    esac
    case "$(uname -m)" in
        x86_64|amd64)  architecture="x86_64" ;;
        aarch64|arm64) architecture="aarch64" ;;
        *)             architecture="$(uname -m)" ;;
    esac
}




get_server_ipv4() {
    local ip
    ip=$(curl -sf --max-time 1 -4 "https://ip.openpanel.com" || curl -sf --max-time 3 -4 "https://ifconfig.me/ip")
    [[ -z "$ip" ]] && ip=$(ip -4 addr show scope global | grep -oP '(?<=inet\s)\d+(\.\d+){3}' | head -n1)
    [[ "$ip" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || warn "Could not determine a valid public IPv4 address."
    SERVER_IPV4_ADDRESS="$ip"
}

set_panel_version() {
    if [[ "$CUSTOM_VERSION" == false ]]; then
        local response api_version
        response=$(curl --max-time 1 -4 -s "https://api.openpanel.com/v2/statistics/" || true)
        api_version=$(echo "$response" | grep -oP '"latest_version":"\K[^"]+' || true)
        PANEL_VERSION="$DEFAULT_PANEL_VERSION"
        # whichever is newer wins, the api or the version this script ships with
        if [[ "$api_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            PANEL_VERSION=$(printf '%s\n%s\n' "$api_version" "$DEFAULT_PANEL_VERSION" | sort -V | tail -n1)
        fi
    fi
}

print_header() {
    line
    echo -e "   ____                         _____                      _  "
    echo -e "  / __ \                       |  __ \                    | | "
    echo -e " | |  | | _ __    ___  _ __    | |__) | __ _  _ __    ___ | | "
    echo -e " | |  | || '_ \  / _ \| '_ \   |  ___/ / _\" || '_ \ / _  \| | "
    echo -e " | |__| || |_) ||  __/| | | |  | |    | (_| || | | ||  __/| | "
    echo -e "  \____/ | .__/  \___||_| |_|  |_|     \__,_||_| |_| \___||_| "
    echo -e "         | |                                                  "
    echo -e "         |_|                                   version: ${GREEN}$PANEL_VERSION${RESET} "
    line
    echo -e "  OS: ${GREEN}${OS_NAME^^} ${OS_VERSION_ID}${RESET}  |  Arch: ${GREEN}${architecture^^}${RESET}  |  IP: ${GREEN}${SERVER_IPV4_ADDRESS}${RESET}  |  Engine: ${GREEN}${CONTAINER_ENGINE^^}${RESET}  |  Pkg: ${GREEN}${PACKAGE_MANAGER^^}${RESET}"
    line
}

update_package_manager() {
    [[ "$SKIP_APT_UPDATE" == true ]] && return
    echo "Updating $PACKAGE_MANAGER..."
    case "$PACKAGE_MANAGER" in
        apt-get) run apt-get update -y ;;
        yum|dnf) run $PACKAGE_MANAGER makecache ;;   # metadata only
    esac
}

pkg_install_with_retry() {
    local pkg=$1
    pkg_installed "$pkg" && { echo -e "${GREEN}$pkg already installed, skipping.${RESET}"; return; }

    echo -e "Installing ${GREEN}${pkg}${RESET}..."
    $PACKAGE_MANAGER install -y "$pkg" >/dev/null 2>&1 && return

    case "$pkg" in
        podman-compose) $PACKAGE_MANAGER install -y podman-compose >/dev/null 2>&1; command -v podman-compose &>/dev/null && return ;;
        linux-image-amd64) $PACKAGE_MANAGER install -y linux-image >/dev/null 2>&1 && return ;;
        dbus-user-session) $PACKAGE_MANAGER install -y dbus >/dev/null 2>&1 && return ;;
        uidmap)       $PACKAGE_MANAGER install -y shadow-utils >/dev/null 2>&1 && return ;;
        iptables)     $PACKAGE_MANAGER install -y iptables-nft >/dev/null 2>&1 && return ;;
        netavark|aardvark-dns|crun) warn "Could not install $pkg — podman may fall back to CNI/runc."; return ;;
        quota|systemd-container|slirp4netns|fuse-overlayfs|passt) warn "Could not install $pkg — you may need to install it manually."; return ;;
        systemd-oomd) warn "systemd-oomd is not available on this OS, a thrashing account will not be killed automatically."; return ;;
        rsyslog) warn "Could not install rsyslog, lfd has no log files to read and won't block brute force logins."; return ;;
    esac

    local attempt=1 max=10 delay=5
    until $PACKAGE_MANAGER install -y "$pkg" >/dev/null 2>&1; do
        (( attempt++ ))
        (( attempt > max )) && die 1 "Failed to install $pkg after $max attempts."
        echo "Retry $attempt/$max for $pkg in ${delay}s..."
        sleep $delay
    done
}

install_pkgs_batch() {
    local missing=() pkg
    for pkg in "$@"; do
        if pkg_installed "$pkg"; then
            echo -e "${GREEN}$pkg already installed, skipping.${RESET}"
        else
            missing+=("$pkg")
        fi
    done
    (( ${#missing[@]} )) || { ok "All required packages already present."; return; }

    echo -e "Installing ${GREEN}${#missing[@]}${RESET} packages in one transaction..."
    local opts=()
    [[ "$PACKAGE_MANAGER" =~ ^(dnf|yum)$ ]] && opts=(--setopt=install_weak_deps=False)
    $PACKAGE_MANAGER install -y "${opts[@]}" "${missing[@]}" >/dev/null 2>&1 || warn "Batch install incomplete — retrying the remainder individually."

    _build_pkg_cache
    for pkg in "${missing[@]}"; do
        pkg_installed "$pkg" || pkg_install_with_retry "$pkg"
    done
}

wait_for_pkg_lock() {
    local max_wait=300 waited=0
    while (( waited < max_wait )); do
        if ! fuser /var/lib/dpkg/lock-frontend &>/dev/null 2>&1 && ! pgrep -x 'dnf|yum|rpm' &>/dev/null; then
            return 0
        fi
        echo "Package manager busy. Waiting..."
        sleep 5
        (( waited += 5 ))
    done
    die 1 "Timeout waiting for package manager lock."
}

sync_el_deps() {
    # https://github.com/stefanpejcic/OpenPanel/issues/1060
    [[ "$PACKAGE_MANAGER" =~ ^(dnf|yum)$ ]] || return
    echo "Syncing system libraries to avoid RHEL dependency-metadata gaps (systemd/openssl-libs)..."
    run $PACKAGE_MANAGER distro-sync -y
}

install_packages() {
    echo "Installing required packages..."
    local packages=()
    case "$PACKAGE_MANAGER" in
        apt-get)
            local kernel_pkg="linux-image-amd64"
            [[ "$OS_ID" == "ubuntu" ]] && kernel_pkg="linux-generic"
            # https://github.com/stefanpejcic/OpenPanel/issues/1359
            modinfo quota_v2 >/dev/null 2>&1 && kernel_pkg=""
            [[ -f /etc/needrestart/needrestart.conf ]] && run sed -i "s/#\$nrconf{restart} = 'i';/\$nrconf{restart} = 'a';/g" /etc/needrestart/needrestart.conf
            run $PACKAGE_MANAGER -qq install -y apt-transport-https ca-certificates
            echo 'APT::Acquire::Retries "3";' > /etc/apt/apt.conf.d/80-retries
            run update-ca-certificates
            if [[ "$OS_VERSION_ID" == "12" ]]; then
                run apt install -y python3-venv
                run python3 -m venv /opt/podman-compose
                run /opt/podman-compose/bin/pip install -U pip podman-compose
                run ln -sf /opt/podman-compose/bin/podman-compose /usr/local/bin/podman-compose
                run hash -r
            fi
            packages=(curl openssl git logrotate rsync cron tar dbus-user-session systemd dbus systemd-container systemd-oomd quota uidmap iptables podman crun netavark aardvark-dns slirp4netns passt fuse-overlayfs ${kernel_pkg:+"$kernel_pkg"} default-mysql-client sqlite3)
            # on 12, apt's 1.0.3 next to the venv one got used by the rest of the install (setup_opencli puts /usr/bin first in PATH), so everything after it saw those containers as changed and recreated them
            [[ "$OS_VERSION_ID" == "12" && -x /opt/podman-compose/bin/podman-compose ]] || packages+=(podman-compose)
            ;;
        yum)
            run yum install -y dnf-plugins-core yum-utils epel-release
            packages=(curl openssl git logrotate rsync cronie tar dbus-user-session systemd dbus systemd-container quota uidmap iptables podman podman-compose crun netavark aardvark-dns slirp4netns passt fuse-overlayfs mariadb sqlite3)
            ;;
        dnf)
            if [[ "$OS_ID" == "openeuler" ]]; then
                run dnf install -y dnf-plugins-core yum-utils perl gcc tar
                packages=(tar curl openssl git logrotate rsync ncurses wget cronie systemd dbus systemd-container systemd-oomd quota shadow-utils podman podman-compose crun netavark aardvark-dns passt slirp4netns fuse-overlayfs mariadb sqlite perl-Math-BigInt)
                wait_for_pkg_lock
                install_pkgs_batch "${packages[@]}"
                return
            fi
            # Error: Unable to find a match: podman-compose
            if [[ "$OS_ID" == "ol" ]]; then
                run dnf install -y oracle-epel-release-el10
                run dnf config-manager --enable ol10_u0_developer_EPEL
                run dnf install -y podman-compose
            fi
            run dnf install -y yum-utils epel-release perl gcc
            if [[ -f /etc/fedora-release ]]; then
                packages=(tar openssl git logrotate rsync wget dbus-user-session systemd dbus systemd-container systemd-oomd quota uidmap podman podman-compose crun netavark aardvark-dns slirp4netns passt fuse-overlayfs mysql sqlite perl-Math-BigInt)
            else
                packages=(tar openssl git logrotate rsync ncurses wget systemd dbus systemd-container systemd-oomd quota shadow-utils podman podman-compose crun netavark aardvark-dns slirp4netns passt fuse-overlayfs mariadb sqlite perl-Math-BigInt)
            fi
            ;;
    esac

    wait_for_pkg_lock
    install_pkgs_batch "${packages[@]}"
    if [[ "$OS_ID" =~ ^(almalinux|rocky|centos)$ ]] && [[ "$PACKAGE_MANAGER" =~ ^(dnf|yum)$ ]]; then
        check_kernel_modules_reboot
    fi
}

check_kernel_modules_reboot() {
    [[ "$PACKAGE_MANAGER" =~ ^(dnf|yum)$ ]] || return 0
    # EL10 moved ip_tables, iptable_nat and br_netfilter into kernel-modules-extra, nothing to do when the running kernel has them
    modinfo ip_tables &>/dev/null && return 0

    local running installed
    running=$(uname -r)
    installed=$(rpm -q --qf '%{VERSION}-%{RELEASE}.%{ARCH}\n' kernel 2>/dev/null | sort -V | tail -1)
    if [[ -z "$installed" || "$installed" == *"not installed"* ]]; then
        installed=$(command -v grubby &>/dev/null && grubby --default-kernel 2>/dev/null | sed 's|.*/vmlinuz-||')
        [[ -z "$installed" ]] && installed=$(ls /boot/vmlinuz-* 2>/dev/null | sed 's|.*/vmlinuz-||' | sort -V | tail -1)
    fi

    [[ -n "$installed" ]] || return 0

    if [[ "$running" == "$installed" ]]; then
        # same kernel, so the modules work without a reboot
        run "$PACKAGE_MANAGER" install -y "kernel-modules-extra"
        ok "Running kernel ($running) matches the newest installed kernel."
        return 0
    fi

    warn "Running kernel ($running) is older than the newest installed kernel ($installed)."
    echo "Installing kernel-modules-extra for kernel $installed..."
    run "$PACKAGE_MANAGER" install -y "kernel-modules-extra"

    # the same reboot turns project quotas on, so the install doesn't need a second one for them
    download_opencli
    setup_project_quotas

    echo
    echo "After the reboot you can run the install command again."

    read -rp "Do you want to perform a reboot now? [y/N] (auto-cancel in 15s): " -t 15 answer
    case "$answer" in
        [yY]|[yY][eE][sS])
            echo "Rebooting..."
            reboot
            ;;
        *)
            echo "Reboot skipped - See: https://github.com/stefanpejcic/OpenPanel/issues/745 on why reboot is needed or choose another distribution."
            exit 1
            ;;
    esac
}

download_files() {
    echo "Downloading OpenPanel project repositories from Github..."

    [[ "$REPAIR" == true ]] && rm -rf "$ETC_DIR" /usr/local/opencli /usr/local/opencli /usr/local/admin/

    local branch="110"
    [[ "$architecture" == "aarch64" ]] && branch="armcpu"

    # openpanel-configuration, a beta has its own branch until the version is out
    local config_branch="main"
    [[ "$PANEL_VERSION" == *-beta ]] && config_branch="${PANEL_VERSION%%-beta}"
    echo "Downloading openpanel-configuration to $ETC_DIR"

    local tmp_extract="/tmp/openpanel-configuration-extract"
    rm -rf "$tmp_extract"
    mkdir -p "$tmp_extract"
    curl -fsSL "https://github.com/stefanpejcic/openpanel-configuration/archive/refs/heads/${config_branch}.tar.gz" -o /tmp/main.tar.gz && tar -xzf /tmp/main.tar.gz -C "$tmp_extract" --strip-components=1
    mkdir -p "$ETC_DIR"
    cp -a "${tmp_extract}/." "$ETC_DIR"
    # cp -a drags the user_tmp_t label from /tmp along, put the normal /etc labels back
    command -v restorecon &>/dev/null && restorecon -R "$ETC_DIR" >/dev/null 2>&1 || true
    rm -rf /tmp/main.tar.gz "$tmp_extract"
    [[ -f "$CONFIG_FILE" ]] || die 1 "Config file ${CONFIG_FILE} is missing after downloading configuration from Github."

    # certificate between caddy and the accounts' webservers, own one per server, 644 because the accounts' rootless containers read it
    local certs_dir="${ETC_DIR}nginx/certs"
    mkdir -p "$certs_dir"
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 -subj "/O=OpenPanel/CN=localhost" -addext "basicConstraints=critical,CA:FALSE" -keyout "$certs_dir/cert.key" -out "$certs_dir/cert.crt" >/dev/null 2>&1 || die 1 "Failed to generate the webserver certificate in $certs_dir."
    chmod 644 "$certs_dir/cert.key" "$certs_dir/cert.crt"

    # openadmin, checked against the release's SHA256SUMS and that it runs
    local admin_binary="openadmin-amd64"
    [[ "$architecture" == "aarch64" ]] && admin_binary="openadmin-arm64"
    local admin_url="https://github.com/stefanpejcic/openadmin/releases/download/${PANEL_VERSION%%-beta}"
    echo "Downloading openadmin to /usr/local/admin/$admin_binary"
    mkdir -p /usr/local/admin/
    curl -fsSL --retry 3 "$admin_url/$admin_binary" -o "/usr/local/admin/$admin_binary.new" || die 1 "Failed to download OpenAdmin binary ${admin_binary} from Github."
    local admin_sum
    admin_sum=$(curl -fsSL --retry 3 "$admin_url/SHA256SUMS" | awk -v f="$admin_binary" '$2 == f {print $1}')
    [[ -n "$admin_sum" && "$(sha256sum "/usr/local/admin/$admin_binary.new" | awk '{print $1}')" == "$admin_sum" ]] || { rm -f "/usr/local/admin/$admin_binary.new"; die 1 "Checksum of the downloaded OpenAdmin binary doesn't match SHA256SUMS."; }
    chmod +x "/usr/local/admin/$admin_binary.new"
    "/usr/local/admin/$admin_binary.new" --version >/dev/null 2>&1 || { rm -f "/usr/local/admin/$admin_binary.new"; die 1 "Downloaded OpenAdmin binary ${admin_binary} doesn't run."; }
    mv -f "/usr/local/admin/$admin_binary.new" "/usr/local/admin/$admin_binary"
    sed -i "s|^ExecStart=.*|ExecStart=/usr/local/admin/${admin_binary}|" "/etc/openpanel/openadmin/service/openadmin.service"

    download_opencli
}

# separate step so the EL kernel reboot can set up project quotas with it before download_files runs
download_opencli() {
    local cli_binary="opencli-amd64"
    [[ "$architecture" == "aarch64" ]] && cli_binary="opencli-arm64"
    local cli_url="https://github.com/stefanpejcic/opencli/releases/latest/download"
    echo "Downloading opencli to /usr/local/opencli/opencli"
    mkdir -p /usr/local/opencli/
    curl -fsSL --retry 3 "$cli_url/$cli_binary" -o /usr/local/opencli/opencli.new || die 1 "Failed to download opencli binary ${cli_binary} from Github."
    local cli_sum
    cli_sum=$(curl -fsSL --retry 3 "$cli_url/SHA256SUMS" | awk -v f="$cli_binary" '$2 == f {print $1}')
    [[ -n "$cli_sum" && "$(sha256sum /usr/local/opencli/opencli.new | awk '{print $1}')" == "$cli_sum" ]] || { rm -f /usr/local/opencli/opencli.new; die 1 "Checksum of the downloaded opencli binary doesn't match SHA256SUMS."; }
    chmod 755 /usr/local/opencli/opencli.new
    mv -f /usr/local/opencli/opencli.new /usr/local/opencli/opencli

    # small binary for the accounts' file agents, without it they run from opencli itself and only use more memory
    local agent_binary="${cli_binary/opencli-/opencli-fsagent-}" agent=/usr/local/opencli/opencli-fsagent agent_sum
    agent_sum=$(curl -fsSL --retry 3 "$cli_url/SHA256SUMS" | awk -v f="$agent_binary" '$2 == f {print $1}') || agent_sum=""
    if [[ -n "$agent_sum" ]] && curl -fsSL --retry 3 "$cli_url/$agent_binary" -o "$agent.new" && [[ "$(sha256sum "$agent.new" | awk '{print $1}')" == "$agent_sum" ]]; then
        chmod 755 "$agent.new" && mv -f "$agent.new" "$agent"
    else
        rm -f "$agent.new"
        warn "The file agent binary could not be downloaded, later run: opencli update --cli"
    fi
}

download_config() {
    [[ -f "$CONFIG_FILE" ]] || die 1 "Config file ${CONFIG_FILE} is missing."
    ok "configuration files ready."
}

setup_opencli() {
    echo "Setting up opencli..."
    chmod 755 /usr/local/opencli/opencli
    ln -sf /usr/local/opencli/opencli /usr/local/bin/opencli
    export PATH="/usr/bin:$PATH"
    /usr/local/bin/opencli --help >/dev/null 2>&1 || die 1 "opencli setup failed."
    ok "opencli commands are executable."
}

install_openadmin() {
    echo "Setting up OpenAdmin..."
    local dir="/usr/local/admin/"
    mkdir -p "$dir"

    if [[ "$ADMIN_PORT" != 2087 ]]; then
        sed -i "/# START HOSTNAME DOMAIN #/,/# END HOSTNAME DOMAIN #/ s/\(reverse_proxy localhost:\)[0-9]\+/\1$ADMIN_PORT/" "${ETC_DIR}caddy/Caddyfile"
        sed -i "/redir @openadmin/s/:[0-9]\+/:$ADMIN_PORT/g" "${ETC_DIR}caddy/redirects.conf"
        sed -i "/# openadmin/,/# roundcube/ s/:[0-9]\+/:$ADMIN_PORT/g" "${ETC_DIR}nginx/vhosts/openpanel_proxy.conf"
    fi

    cd "$dir" || die 1 "Failed to open $dir"

    for f in "${ETC_DIR}openadmin/secret.key" "${ETC_DIR}openpanel/secret.key"; do
        [[ -f "$f" ]] || { openssl rand -hex 32 > "$f"; chmod 600 "$f"; }
    done

    sed -i "s|^mail_security_token=.*|mail_security_token=$(openssl rand -hex 16)|" "$CONFIG_FILE"

    cp "${ETC_DIR}openadmin/service/openadmin.service" "${SERVICES_DIR}admin.service"
    run systemctl daemon-reload
    run systemctl enable --now admin

    local waited=0
    until ss -tuln | grep -q ":$ADMIN_PORT" || (( waited >= 120 )); do
        sleep 1; (( waited++ ))
    done
    ss -tuln | grep -q ":$ADMIN_PORT" && ok "OpenAdmin is running on port $ADMIN_PORT." || die 1 "OpenAdmin is not listening on port $ADMIN_PORT."
}

setup_modprobe() {
    echo "Editing loadable kernel modules (drivers) from the Linux kernel..."
    ln -sf "${ETC_DIR}docker/modprobe.txt" /etc/modules-load.d/podman.conf
    modprobe ip_tables
    modprobe iptable_filter
    modprobe iptable_nat
    modprobe br_netfilter

    # CVE-2026-145930 "Dirty Wrap": https://openpanel.com/blog/linux-kernel-dirty-wrap-openpanel/
    local dw_conf=/etc/modprobe.d/90-openpanel-cve-2026-145930.conf
    local dw_bonding=0
    [[ -n "$(ls -A /proc/net/bonding 2>/dev/null)" ]] && dw_bonding=1
    for n in /sys/class/net/*/bonding; do [[ -d "$n" ]] && dw_bonding=1; done
    grep -rqsiE '^[[:space:]]*bonds:|bond[-_](slaves|master|mode|miimon|primary)|^[[:space:]]*type[[:space:]]*=[[:space:]]*bond\b|^[[:space:]]*Kind[[:space:]]*=[[:space:]]*bond\b|^[[:space:]]*Bond[[:space:]]*=' \
        /etc/netplan /etc/network/interfaces /etc/network/interfaces.d /etc/NetworkManager/system-connections /etc/systemd/network 2>/dev/null && dw_bonding=1
    if [[ ! -e "$dw_conf" && "$dw_bonding" -eq 0 ]]; then
        printf '%s\n' \
            '# OpenPanel: CVE-2026-145930 (Dirty Wrap) mitigation, stops the vulnerable kTLS module from loading.' \
            '# Remove this file and reboot once the server runs a kernel with the fix.' \
            'install tls /bin/false' > "$dw_conf"
        chmod 644 "$dw_conf"
        modprobe -r bonding tls 2>/dev/null
    fi
}

fix_selinux_storage_labels() {
    # container-selinux's stock fcontext rules already cover /var/lib/containers
    command -v getenforce &>/dev/null || return 0
    [[ "$(getenforce)" == "Disabled" ]] && return 0
    command -v restorecon &>/dev/null || return 0
    run restorecon -RF /var/lib/containers/storage /run/containers/storage "$SHARED_STORE"
}

# none of the host paths the containers mount (/etc/openpanel, /home, /tmp/redis, /var/log/caddy, /root/initialize.sql) have a container label, so with
# selinux enforcing caddy, redis, mariadb init and the file manager all get permission denied - turn off label separation for containers only, the host stays enforcing
disable_selinux_container_labels() {
    command -v getenforce &>/dev/null || return 0
    [[ "$(getenforce)" == "Disabled" ]] && return 0
    install -D -m 644 "${ETC_DIR}docker/containers/containers.conf.d/99-openpanel-selinux.conf" /etc/containers/containers.conf.d/99-openpanel-selinux.conf
}

podman_setup() {
    # https://pejcic.rs/blog/linux/podman-graph-driver-database-mismatch/
    run podman system reset -f
    install -d -Z /var/lib/containers
    rm -rf ~/.local/share/containers/libpod

    # podman config from the configuration repo: short-name resolution, pasta network (only when pasta exists), storage.conf further down
    local containers_src="${ETC_DIR}docker/containers"
    install -D -m 644 "$containers_src/registries.conf.d/99-openpanel.conf" /etc/containers/registries.conf.d/99-openpanel.conf
    if command -v pasta &>/dev/null; then
        install -D -m 644 "$containers_src/containers.conf.d/99-openpanel-net.conf" /etc/containers/containers.conf.d/99-openpanel-net.conf
    fi

    mkdir -p /var/lib/containers/storage /run/containers/storage "$SHARED_STORE"
    open_shared_store

    find /var/lib/containers/storage /run/containers/storage -mindepth 1 -delete 2>/dev/null || true
    # its additionalimagestores is $SHARED_STORE
    install -m 644 "$containers_src/storage.conf" /etc/containers/storage.conf || die 1 "Failed to install /etc/containers/storage.conf."

    fix_selinux_storage_labels
    disable_selinux_container_labels

    local podman_info_err
    if ! podman_info_err=$(podman info 2>&1 >/dev/null); then
        if [[ "$podman_info_err" == *"graph driver"*"does not match"* || "$podman_info_err" == *"database configuration mismatch"* ]]; then
            warn "Stale podman storage state detected — resetting and retrying..."
            run podman system reset -f
            rm -rf /var/lib/containers/storage/* /run/containers/storage/* 2>/dev/null || true
            podman info >/dev/null 2>&1 || die 1 "podman failed to initialize: $(tail -3 <<< "$podman_info_err")"
        else
            die 1 "podman failed to initialize: $(tail -3 <<< "$podman_info_err")"
        fi
    fi

    run systemctl enable --now podman.socket   # now safe: storage.conf already in place
    run systemctl enable podman-restart.service   # starts restart: always containers on boot, off by default on Ubuntu 26.04
    start_containers_after_csf
    skip_networkd_wait

    command -v podman &>/dev/null && ok "Podman ... ready." || die 1 "Podman is not installed."
}

# csfpost.sh can run podman network reload --all, containers that start at the same moment on boot can be left without a network
# After= does nothing when csf isn't installed
start_containers_after_csf() {
    local dir=/etc/systemd/system/podman-restart.service.d
    mkdir -p "$dir"
    printf '[Unit]\nAfter=csf.service\n' > "$dir/openpanel.conf"
    run systemctl daemon-reload
}

# networkd's wait for the network can only time out after 2 minutes when it has no card to manage, podman-restart.service waits for it on boot
# only where ifupdown brings the network up, network-online.target still waits for that
skip_networkd_wait() {
    local links dir=/etc/systemd/system/systemd-networkd-wait-online.service.d
    systemctl is-enabled --quiet systemd-networkd-wait-online.service 2>/dev/null && systemctl is-enabled --quiet networking.service 2>/dev/null \
        && systemctl is-active --quiet networking.service && ! compgen -G '/etc/systemd/network/*.network' >/dev/null && ! compgen -G '/run/systemd/network/*.network' >/dev/null \
        && links=$(networkctl list --no-pager --no-legend 2>/dev/null) && [ -n "$links" ] && ! awk '$NF != "unmanaged"' <<< "$links" | grep -q . || return 0
    mkdir -p "$dir"
    cat > "$dir/openpanel.conf" <<'CONF'
[Service]
# checked on every boot, with a network configuration for networkd it waits like before
ExecCondition=/bin/sh -c 'for f in /etc/systemd/network/*.network /run/systemd/network/*.network; do [ -e "$$f" ] && exit 0; done; exit 1'
CONF
    run systemctl daemon-reload
}

# https://pejcic.rs/blog/podman/podman-shared-image-store-permissions-rootless/
open_shared_store() {
    chmod -R o+rX "$SHARED_STORE"
    find "$SHARED_STORE" -name '*.lock' -exec chmod o+rw {} + 2>/dev/null || true
    command -v restorecon &>/dev/null && restorecon -R "$SHARED_STORE" >/dev/null 2>&1 || true
}

pull_sytem_images() {
    echo "Pulling shared images..."
    run podman --root "$SHARED_STORE" pull docker.io/library/alpine:latest || die 1 "Failed to pull alpine"
    [[ "$SKIP_DNS_SERVER" == true ]] || { run podman --root "$SHARED_STORE" pull docker.io/ubuntu/bind9:latest; }
    open_shared_store
}

prefetch_shared_images() {
    local compose_dir="${ETC_DIR}docker/compose/2.0"
    local compose_file="${compose_dir}/docker-compose.yml"
    [[ -f "$compose_file" ]] || { warn "Prefetch skipped — compose file not found: $compose_file"; return; }
    [[ -n "${SKIP_REQUIREMENTS:-}" ]] && return

    if (( disk_mb <= 20480 )); then
        echo "Root disk free is $(( disk_mb / 1024 ))GB (<=20GB) — skipping bulk shared-image prefetch."
        return
    fi
    echo "Root disk free is $(( disk_mb / 1024 ))GB — prefetching all shared images in background..."

    (
        cd "$compose_dir" || exit 0

        mapfile -t images < <(podman-compose -f "$compose_file" config 2>/dev/null | grep -oP '^\s*image:\s*\K\S+' | tr -d '"'\''' | sort -u)
        (( ${#images[@]} )) || mapfile -t images < <(grep -oP '^\s*image:\s*\K\S+' "$compose_file" | sed -E 's/\$\{[A-Za-z0-9_]+:-([^}]*)\}/\1/g' | grep -v '\${' | tr -d '"'\''' | sort -u)

        for img in "${images[@]}"; do
            [[ -z "$img" || "$img" == *'${'* ]] && continue
            if podman --root "$SHARED_STORE" pull "$img" >/dev/null 2>&1; then
                echo "[$(date +%T)] prefetch OK:   $img" >> "$LOG_FILE"
            else
                echo "[$(date +%T)] prefetch FAIL: $img" >> "$LOG_FILE"
            fi
            # after every image, not once at the end: users can be created while this is still running
            open_shared_store
        done
    ) >/dev/null 2>&1 &
    disown
}

setup_compose() {
    echo "Setting up Podman Compose and system containers..."

    podman pull docker.io/library/mysql:latest >/dev/null 2>&1 &
    _MYSQL_PULL_PID=$!

    local test_output
    test_output=$(timeout 30 podman run --rm docker.io/library/alpine echo "Hello from Alpine!" 2>&1 || true)
    [[ "$test_output" == *"Hello from Alpine!"* ]] && ok "Podman alpine container ran successfully." || die 1 "Running alpine container failed, error: $test_output"

    echo "Setting up MariaDB..."
    local mysql_cnf="/etc/my.cnf"
    local root_pw; root_pw=$(openssl rand -hex 16)

    if ! command -v mariadb >/dev/null 2>&1; then
        if command -v mysql >/dev/null 2>&1; then
            ln -sf "$(command -v mysql)" /usr/local/bin/mariadb
        fi
    fi

    cd /root || die 1 "No read access to /root"
    rm -f "$mysql_cnf" .env
    cp "${ETC_DIR}docker/compose/docker-compose.yml" /root/docker-compose.yml
    cp "${ETC_DIR}docker/compose/.env"               /root/.env
    cp "${ETC_DIR}mysql/initialize/1.1/plans.sql"    /root/initialize.sql 2>/dev/null || true
    chmod +x "${ETC_DIR}mysql/scripts/dump.sh" "${ETC_DIR}postgres/scripts/dump.sh" "${ETC_DIR}backups/scripts/files-list.sh" "${ETC_DIR}openlitespeed/start.sh"

    sed -i "s/^VERSION=.*$/VERSION=\"$PANEL_VERSION\"/" /root/.env

    # the OpenPanel container runs as the openpanel user that setup_broker created, not as root
    sed -i '/^OPENPANEL_UID=/d; /^OPENPANEL_GID=/d' /root/.env
    printf 'OPENPANEL_UID="%s"\nOPENPANEL_GID="%s"\n' "$(id -u openpanel)" "$(id -g openpanel)" >> /root/.env

    # FTP passive mode address, so the FTP container doesn't have to look it up on every start (sentinel rewrites it on boot if the IP changes)
    # a private IP (NAT, or the interface fallback in get_server_ipv4) is left out and the container detects the public one itself
    if [[ "$SERVER_IPV4_ADDRESS" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] \
       && ! [[ "$SERVER_IPV4_ADDRESS" =~ ^(10\.|127\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.) ]]; then
        if grep -q '^FTP_PASV_ADDRESS=' /root/.env; then
            sed -i "s/^FTP_PASV_ADDRESS=.*/FTP_PASV_ADDRESS=\"$SERVER_IPV4_ADDRESS\"/" /root/.env
        else
            echo "FTP_PASV_ADDRESS=\"$SERVER_IPV4_ADDRESS\"" >> /root/.env
        fi
    fi

    [[ "$USER_PORT" != 2083 ]] && {
        sed -i "s/^PORT=\"[^\"]*\"/PORT=\"$USER_PORT\"/" /root/.env
        sed -i "/redir @openpanel/s/:[0-9]\+/:$USER_PORT/g" "${ETC_DIR}caddy/redirects.conf"
        sed -i "/# openpanel/,/# openadmin/ s/:[0-9]\+/:$USER_PORT/g" "${ETC_DIR}nginx/vhosts/openpanel_proxy.conf"
    }

    sed -i "s|MYSQL_ROOT_PASSWORD=.*|MYSQL_ROOT_PASSWORD=${root_pw}|" /root/.env

    # autoscale container limits based on server resources, min 1 core / 1g, max 6 cores / 8g
    local total_cpus total_ram_gb cpus ram name div name_div
    total_cpus=$(nproc)
    total_ram_gb=$(awk '/MemTotal/{printf "%.0f", $2/1024/1024}' /proc/meminfo)
    for name_div in OPENPANEL:2 CADDY:3; do
        name=${name_div%:*}; div=${name_div#*:}
        cpus=$(( total_cpus / div )); ram=$(( total_ram_gb / div ))
        (( cpus < 1 )) && cpus=1; (( cpus > 6 )) && cpus=6
        (( ram < 1 ))  && ram=1;  (( ram > 8 ))  && ram=8
        sed -i "s/^${name}_CPUS=.*/${name}_CPUS=\"${cpus}.0\"/" /root/.env
        sed -i "s/^${name}_RAM=.*/${name}_RAM=\"${ram}g\"/" /root/.env
    done
    if (( total_cpus >= 4 && total_ram_gb >= 6 )); then
        for name in REDIS MYSQL; do
            sed -i "s/^${name}_CPUS=.*/${name}_CPUS=\"1.0\"/" /root/.env
            sed -i "s/^${name}_RAM=.*/${name}_RAM=\"1g\"/" /root/.env
        done
    fi

    # load alert at 2x the cores like OpenAdmin > Notifications recommends, sentinel accepts 1-100
    local load_alert=$(( total_cpus * 2 ))
    (( load_alert > 100 )) && load_alert=100
    sed -i "s/^load=.*/load=${load_alert}/" "${ETC_DIR}openadmin/config/notifications.ini"

    ln -s "${ETC_DIR}mysql/host_my.cnf" "$mysql_cnf"
    sed -i "s|password = .*|password = ${root_pw}|" "${ETC_DIR}mysql/host_my.cnf"
    sed -i "s|password = .*|password = ${root_pw}|" "${ETC_DIR}mysql/container_my.cnf"
    # these hold the MySQL root password, only root reads them
    chmod 600 "${ETC_DIR}mysql/host_my.cnf" "${ETC_DIR}mysql/container_my.cnf"

    [[ "$OS_ID" == "almalinux" ]] && sed -i 's/mysql\/mysql-server/mysql/g' /root/docker-compose.yml
    if [[ "$OS_ID" == "debian" ]]; then
        run apt install -y apparmor apparmor-utils
        [[ "$OS_VERSION_ID" == "12" ]] && sed -i '/^[[:space:]]*openpanel_network:[[:space:]]*$/{N;s/openpanel_network:\n[[:space:]]*ipv4_address:[[:space:]]*[0-9.]*/- openpanel_network/}' /root/docker-compose.yml
        [[ "$OS_VERSION_ID" == "13" ]] && grep -q "skip-ssl" "$mysql_cnf" || echo "skip-ssl = true" >> "$mysql_cnf"
    fi

    # every compose edit has to land before the first `up`: podman-compose labels containers with a hash of the whole config and an `up` that finds another hash
    # recreates the service and its deps, so the first `opencli user-add` (it starts openpanel) restarted mysql in the middle of its INSERT
    pin_bind_ip

    # openpanel mounts imunify's rpc socket dir, without the dir podman won't start the container
    install -d -m 755 /run/defence360agent
    echo "d /run/defence360agent 0755 root root -" > /etc/tmpfiles.d/openpanel-imunify.conf

    [[ "$REPAIR" == true ]] && {
        run podman-compose -f /root/docker-compose.yml down
        run podman volume rm root_mysql
    }

    wait "$_MYSQL_PULL_PID" 2>/dev/null || true

    run podman-compose -f /root/docker-compose.yml up -d openpanel_mysql

    local cid; cid=$(podman ps -q --filter "name=openpanel_mysql")
    [[ -n "$cid" ]] || die 1 "MySQL container is not running."

    # the first start runs initialize.sql with networking off, and the cron from the housekeeping step runs sentinel, which recreates a mysql that doesn't answer and leaves the panel schema half-built
    local waited=0
    until mariadb -e "SELECT 1" &>/dev/null || (( waited >= 180 )); do
        sleep 2; (( waited += 2 ))
    done
    (( waited < 180 )) && ok "MySQL service started." || warn "MySQL is still not answering after 180s, check: podman logs openpanel_mysql"

    ln -sf / /hostfs 2>/dev/null || true
}

pin_bind_ip() {
    [[ "$SKIP_DNS_SERVER" == true ]] && return
    echo "Pinning BIND9 to the server's real IP because Podman's aardvark-dns holds port 53 on each bridge gateway IP..."
    BIND_IP=$(hostname -I | awk '{print $1}')
    sed -i -E 's#^( *- *")([0-9.]+:)?(53:53/(tcp|udp)")#\1'"$BIND_IP"':\3#' /root/docker-compose.yml
}

setup_bind() {
    [[ "$SKIP_DNS_SERVER" == true ]] && { echo "Skipping BIND (--skip-dns-server)."; return; }
    echo "Setting up BIND DNS..."
    install -d -m 755 /etc/bind
    cp -r "${ETC_DIR}bind9/"* /etc/bind/

    if [[ "$OS_ID" == "ubuntu" || "$OS_ID" == "debian" ]]; then
        local resolved_conf="/etc/systemd/resolved.conf"
        if [ -f "$resolved_conf" ]; then
            grep -q "^DNSStubListener=no" "$resolved_conf" || echo "DNSStubListener=no" >> "$resolved_conf"
            systemctl restart systemd-resolved
        fi
    fi

    local rndc_key="/etc/bind/rndc.key"
    if [[ ! -f "$rndc_key" ]]; then
        run timeout 90 podman run --rm -v /etc/bind/:/etc/bind/:Z --entrypoint=/bin/sh docker.io/ubuntu/bind9:latest -c 'rndc-confgen -a -A hmac-sha256 -b 256 -c /etc/bind/rndc.key'
        [[ -f "$rndc_key" ]] && ok "rndc.key generated." || warn "Could not generate rndc.key — DNS zone reloads may not work."
    fi

    find /etc/bind/ -type d -print0 | xargs -0 chmod 755
    # rndc.key is the RNDC control secret for the shared DNS server; keep it owner-only, not world-readable
    find /etc/bind/ -type f ! -name rndc.key -print0 | xargs -0 chmod 644
    [[ -f "$rndc_key" ]] && chmod 640 "$rndc_key"
}

# OpenSSH 9.8+ logs login failures as sshd-session[PID], Sentinel's SSH rules only match sshd[PID] so lfd never blocked SSH brute force (#1349)
# the group is non-capturing so the IP/user capture numbers the rules read don't move, and the file is put back if it no longer compiles
patch_sentinel_sshd_session() {
    local regex=/usr/local/csf/lib/Sentinel/RegexMain.pm
    [[ -f "$regex" ]] || return 0
    grep -qF 'sshd\[' "$regex" || return 0
    cp -p "$regex" "$regex.bak"
    perl -pi -e 's/sshd\\\[/sshd(?:-session)?\\[/g' "$regex"
    if perl -I/usr/local/csf/lib -c "$regex" >/dev/null 2>&1 && ! grep -qF 'sshd\[' "$regex"; then
        rm -f "$regex.bak"
    else
        mv -f "$regex.bak" "$regex"
        warn "Could not patch $regex for OpenSSH 9.8+ log lines, lfd may not block SSH brute force."
    fi
}

# the images are pulled in the background at the same time, so it can be slow. wget itself doesn't retry when DNS fails
download_sentinel() {
    local i
    for i in 1 2 3 4 5; do
        (( i > 1 )) && sleep 5
        wget --timeout=30 --tries=1 --inet4-only -O csf.tgz https://raw.githubusercontent.com/sentinelfirewall/sentinel/main/csf.tgz >/dev/null 2>&1 \
            && tar -tzf csf.tgz >/dev/null 2>&1 && return 0
    done
    rm -f csf.tgz
    return 1
}

setup_firewall() {
    if [[ "$SKIP_FIREWALL" == true ]]; then
        echo "Skipping firewall (--skip-firewall)."
        sed -i 's/,csf//g' "${ETC_DIR}openadmin/config/notifications.ini"
        if command -v jq &>/dev/null; then
            jq 'map(select(.real_name != "csf" and .real_name != "lfd"))' /etc/openpanel/openadmin/config/services.json > /tmp/services.tmp.json && mv /tmp/services.tmp.json /etc/openpanel/openadmin/config/services.json
        fi
        return
    fi

    echo "Installing Sentinel Firewall..."

    # lfd only reads log files like /var/log/auth.log, on journald-only systems (Ubuntu 26.04) they don't exist and nothing gets blocked
    if ! command -v rsyslogd &>/dev/null; then
        pkg_install_with_retry rsyslog
    fi
    command -v rsyslogd &>/dev/null && run systemctl enable --now rsyslog

    mkdir -p /usr/local/admin/modules/security/
    wget --timeout=3 --tries=3 --inet4-only -O /usr/local/admin/modules/security/csf.pl https://raw.githubusercontent.com/stefanpejcic/openadmin/refs/heads/main/modules/security/csf.pl  >/dev/null 2>&1

    download_sentinel || die 1 "Failed to download Sentinel Firewall (csf.tgz) from raw.githubusercontent.com, check the network and DNS of the server."
    tar -xzf csf.tgz; rm -f csf.tgz
    ( cd csf && sh install.sh >/dev/null 2>&1 )
    rm -rf csf

    if [[ "$PACKAGE_MANAGER" == "dnf" ]]; then
        run dnf install -y wget curl yum-utils #policycoreutils-python-utils
        run dnf install -y libwww-perl || run dnf install -y perl-libwww-perl
        [[ -f /etc/fedora-release ]] && run yum --allowerasing install perl -y
    else
        run apt-get install -y perl libwww-perl libgd-dev libgd-perl libgd-graph-perl
    fi
    patch_sentinel_sshd_session

    if ! command -v iptables &>/dev/null; then
        pkg_install_with_retry iptables
        command -v iptables &>/dev/null || { warn "iptables not available — skipping Sentinel Firewall installation."; return; }
    fi

    # podman forwarding, container rules after every csf reload and csf lists on published ports (#1466), from the configuration repo
    install -m 755 "${ETC_DIR}csf/csfpre.sh" "${ETC_DIR}csf/csfpost.sh" /usr/local/csf/bin/ || die 1 "Failed to install csfpre.sh and csfpost.sh."

    # netavark bridge is podman0; cni-podman0 kept for CNI fallback
    # FASTSTART=0: at boot FASTSTART restores the iptables snapshot from shutdown (stale netavark rules for the old
    # container IPs) and skips csfpre/csfpost, which broke container -> own-IP:587 until a manual `csf -r`
    sed -i -e 's/TESTING = "1"/TESTING = "0"/' -e 's/RESTRICT_SYSLOG = "0"/RESTRICT_SYSLOG = "3"/' -e 's/ETH_DEVICE_SKIP = ""/ETH_DEVICE_SKIP = "podman0,podman1,podman2,podman3"/' -e 's/FASTSTART = "1"/FASTSTART = "0"/' -e 's/^DENY_IP_LIMIT = .*/DENY_IP_LIMIT = "500"/' -e 's/^DENY_TEMP_IP_LIMIT = .*/DENY_TEMP_IP_LIMIT = "250"/' /etc/csf/csf.conf
    cp "${ETC_DIR}csf/csf.blocklists" /etc/csf/csf.blocklists

    # lfd watches the mail server log, so failed SMTP AUTH, IMAP and POP3 logins get blocked like SSH (#1465).
    # The file appears when the mail server is installed, lfd starts reading it then.
    local mail_log=/usr/local/mail/openmail/docker-data/dms/mail-logs/mail.log
    sed -i -e "s|^SMTPAUTH_LOG = .*|SMTPAUTH_LOG = \"$mail_log\"|" -e "s|^POP3D_LOG = .*|POP3D_LOG = \"$mail_log\"|" -e "s|^IMAPD_LOG = .*|IMAPD_LOG = \"$mail_log\"|" \
        -e 's/^LF_POP3D = .*/LF_POP3D = "10"/' -e 's/^LF_IMAPD = .*/LF_IMAPD = "10"/' /etc/csf/csf.conf
    # webmail logs in from the podman gateway, a mistyped password there must not block the gateway
    local net
    for net in 10.88.0.0/16 10.89.0.0/16; do
        grep -qx "$net" /etc/csf/csf.ignore || echo "$net" >> /etc/csf/csf.ignore
    done

    local email; email=$(grep -E "^e-mail=" "$CONFIG_FILE" | cut -d= -f2 || true)
    [[ -n "$email" ]] && sed -i "s/LF_ALERT_TO = \"\"/LF_ALERT_TO = \"$email\"/" /etc/csf/csf.conf

    open_csf_port() {
        local type=$1 port=$2
        local conf="/etc/csf/csf.conf"
        for dir in "$type" "${type/4/6}"; do
            grep -q "${dir} = .*${port}" "$conf" || sed -i "s/${dir} = \"\(.*\)\"/${dir} = \"\1,${port}\"/" "$conf"
        done
    }

    local ssh_port; ssh_port=$(grep -Po "(?<=Port[ =])\d+" /etc/ssh/sshd_config 2>/dev/null || echo 22)
    for p in 3306 465 "$USER_PORT" "$ADMIN_PORT"; do open_csf_port TCP_OUT "$p"; done
    for p in 22 53 80 443 2053 8888 "$USER_PORT" "$ADMIN_PORT" "32768:60999" 21 "21000:21010" "$ssh_port"; do
        open_csf_port TCP_IN "$p"
    done

    # SMTP restrictions on by default, after the ports above so its csf -r doesn't lock out a custom ssh port
    run /usr/local/bin/opencli email-smtp-block on || warn "Could not enable SMTP restrictions, enable them on OpenAdmin > Security > SMTP restrictions."
    run systemctl enable csf
    run systemctl restart csf
    run systemctl restart lfd
    run systemctl restart podman.socket

    install -m 755 /dev/null /usr/sbin/sendmail
    command -v csf &>/dev/null && ok "Sentinel Firewall installed." || fail "Sentinel Firewall not installed properly."
}

configure_caddy_extras() {
    sed -i "s/example\.net/$SERVER_IPV4_ADDRESS/g" "${ETC_DIR}caddy/redirects.conf" 2>/dev/null || true
    grep -qE '^127\.0\.0\.1\s+localhost' /etc/hosts || echo "127.0.0.1 localhost" >> /etc/hosts
}

set_hostname() {
    if [ "$SET_HOSTNAME_NOW" == false ]; then
        local local_ips
        local_ips=$(ip -4 addr show scope global | grep -oP '(?<=inet\s)\d+(\.\d+){3}')
        if echo "$local_ips" | grep -qw "$SERVER_IPV4_ADDRESS"; then
            echo "Setting shortlived SSL for IP address $SERVER_IPV4_ADDRESS"
            SET_HOSTNAME_NOW=true
            new_hostname="$SERVER_IPV4_ADDRESS"
        fi
    fi

    [[ "$SET_HOSTNAME_NOW" != true ]] && return

    if [[ -n "$separate_panel_domain" && "$separate_panel_domain" =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]]; then
        if [[ "$separate_panel_domain" != "$new_hostname" ]]; then
            cat >> "${ETC_DIR}caddy/Caddyfile" <<EOF

# START USERPANEL DOMAIN #
$separate_panel_domain {
    reverse_proxy localhost:2083
}
http://$separate_panel_domain {
    reverse_proxy localhost:2083
}
# END USERPANEL DOMAIN #
EOF
            touch "${ETC_DIR}caddy/domains/${separate_panel_domain}.conf"
        fi
    fi

    if [[ -n "$new_hostname" ]]; then
        if [[ "$new_hostname" =~ ^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]]; then
            sed -i "s/example\.net/$new_hostname/g" "${ETC_DIR}caddy/Caddyfile"
            # /webmail follows the webmail.<hostname> block just written, so Email Settings shows it instead of ip:8080
            sed -i "s|^redir @webmail .*|redir @webmail https://webmail.$new_hostname/ 301|" "${ETC_DIR}caddy/redirects.conf"
        elif [[ "$new_hostname" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
            if grep -q "# START HOSTNAME IP #" "${ETC_DIR}caddy/Caddyfile"; then
                sed -i "/# START HOSTNAME IP #/,/# END HOSTNAME IP #/ s/[0-9]\{1,3\}\.[0-9]\{1,3\}\.[0-9]\{1,3\}\.[0-9]\{1,3\}/$new_hostname/" "${ETC_DIR}caddy/Caddyfile"
            else
                local admin_port
                admin_port=$(/usr/local/bin/opencli admin port)
                local ip_block="# START HOSTNAME IP #\n${new_hostname} {\n  tls {\n    reuse_private_keys\n    issuer acme {\n      profile shortlived\n    }\n  }\n  reverse_proxy localhost:${admin_port}\n}\n# END HOSTNAME IP #\n"
                sed -i "s|# START HOSTNAME DOMAIN #|${ip_block}# START HOSTNAME DOMAIN #|" "${ETC_DIR}caddy/Caddyfile"
            fi
        else
            echo "Hostname '$new_hostname' is not a valid FQDN nor an IPv4 address. OpenAdmin will use detected IP: $SERVER_IPV4_ADDRESS"
        fi
    fi
}

generate_ssl() {
    [[ "$SET_HOSTNAME_NOW" != true ]] && return
    local hostname
    hostname=$(awk '/# START HOSTNAME DOMAIN #/{f=1;next}/# END HOSTNAME DOMAIN #/{f=0}f{print $1;exit}' "${ETC_DIR}caddy/Caddyfile")

    if [[ -z "$hostname" || "$hostname" == "example.net" ]]; then
        hostname=$(awk '/# START HOSTNAME IP #/{f=1;next}/# END HOSTNAME IP #/{f=0}f{print $1;exit}' "${ETC_DIR}caddy/Caddyfile")
    fi
    [[ -z "$hostname" || "$hostname" == "example.net" ]] && return

    if [[ "$USE_SELFSIGNED" == true ]]; then
        local ssl_dir="${ETC_DIR}caddy/ssl/custom/$hostname"
        mkdir -p "$ssl_dir"
        openssl genrsa -out "$ssl_dir/$hostname.key" 2048
        openssl req -new -x509 -key "$ssl_dir/$hostname.key" -out "$ssl_dir/$hostname.crt" -days 365 -subj "/CN=$hostname"
        run systemctl restart admin
        echo "Self-signed certificate created. Remove $ssl_dir to allow Let's Encrypt later."
        return
    fi

    cd /root && run podman-compose -f /root/docker-compose.yml up -d caddy
    for attempt in {1..3}; do
        echo "SSL attempt $attempt for $hostname..."
        # no -f: OpenPanel isn't started before the first account, a 502 over a valid certificate is still working SSL
        if curl -4 -s -m 20 -o /dev/null "https://$hostname"; then
            ok "SSL ready. OpenAdmin is now using HTTPS."; run systemctl restart admin; return
        fi
        run podman restart caddy; sleep 5
    done
    warn "SSL generation failed. HTTP will be used for panel access."
    echo "Error was: $(podman logs --tail 100 caddy 2>&1 | grep -Ei 'tls|acme|certificate|renew|obtain|challenge' | tail -1)"
}

# output goes to the housekeeping log, so a failure shows why
configure_waf() {
    /usr/local/bin/opencli waf "$([[ "$CORAZA" == true ]] && printf '%s' enable || printf '%s' disable)" -y
}

setup_redis() {
    # sticky bit (1777, like /tmp): accounts' containers can still create their own redis sockets here,
    # but can't rename, replace or delete another account's socket files
    install -d -m 1777 /tmp/redis
    echo "d /tmp/redis 1777 root root -" > /etc/tmpfiles.d/openpanel-redis.conf
}

enable_disk_quotas() {
    echo "Enabling disk quotas..."
    local fstab="/etc/fstab"
    if ! grep -E '^\S+\s+/\s+' "$fstab" | grep -q "usrquota"; then
        sed -i -E '/\s+\/\s+/s/(\S+)(\s+\/\s+\S+\s+\S+)(\s+[0-9]+\s+[0-9]+)$/\1\2,usrquota,grpquota\3/' "$fstab"
    fi
    run systemctl daemon-reload
    run quotaoff -a
    run mount -o remount,usrquota,grpquota /
    run quotacheck -cum / -f
    run quotaon -a
    repquota -u / > "/tmp/repquota" 2>/dev/null && ok "Disk quotas enabled." || fail "Quota check failed."
    setup_project_quotas
}

# a user quota only counts files owned by the account's own uid, its containers write as subuids (databases, files made by PHP),
# project quotas count every file in its home: on ext4 the initramfs turns them on at the next boot, on xfs the kernel's rootflags do
# (also user quotas, xfs ignores the usrquota,grpquota added to fstab above), nothing changes until then
setup_project_quotas() {
    if run /usr/local/opencli/opencli user-quota --enable-project; then
        ok "Project quotas set up."
    else
        warn "Project quotas not set up, disk limits count only files owned by each account's own uid. Details: opencli user-quota --enable-project"
    fi
}

# shown last, the limits only count files written by containers once the server has rebooted
project_quota_notice() {
    quotaon -pP / 2>/dev/null | grep -q "^project quota on / .* is on" && return 0
    # ext4: the initramfs hook turns the features on, xfs: rootflags=...pquota mounts / with them
    [[ -d /usr/lib/dracut/modules.d/99openpanel-quota || -f /etc/initramfs-tools/scripts/local-premount/openpanel-quota ]] \
        || grep -qE '^GRUB_CMDLINE_LINUX=.*rootflags=[^" ]*pquota' /etc/default/grub 2>/dev/null || return 0
    warn "Reboot the server to turn on project disk quotas. Until then disk and inode limits count only files owned by each account's own user, not databases or files its websites create."
}

set_container_cpu_limits() {
    install -D -m 644 "${ETC_DIR}systemd/user@.service.d/delegate.conf" /etc/systemd/system/user@.service.d/delegate.conf
    run systemctl daemon-reload
}

# tenants run rootless in user.slice, sshd and OpenAdmin in system.slice, caddy/openpanel/mysql as rootful containers in machine.slice
# weights only matter under contention, so one overloaded account can't starve the host services; MemoryLow keeps their memory from being reclaimed for it
set_slice_priorities() {
    local ram_mb low_mb
    ram_mb=$(awk '/^MemTotal:/{print int($2/1024)}' /proc/meminfo)
    low_mb=$(( ram_mb / 8 ))
    (( low_mb > 2048 )) && low_mb=2048
    (( low_mb < 256 )) && low_mb=256
    run systemctl set-property system.slice CPUWeight=1000 IOWeight=1000 MemoryLow=${low_mb}M
    run systemctl set-property machine.slice CPUWeight=1000 IOWeight=1000 MemoryLow=${low_mb}M
    run systemctl set-property user.slice CPUWeight=100 IOWeight=100
}

# systemd-oomd kills the thrashing cgroup under user.slice once its memory pressure stays above the limit, instead of the whole server freezing
setup_oomd() {
    [[ -r /proc/pressure/memory ]] || { warn "Kernel PSI is disabled (add psi=1 to the kernel cmdline), skipping systemd-oomd."; return 0; }
    systemctl cat systemd-oomd.service &>/dev/null || return 0
    run systemctl set-property user.slice ManagedOOMMemoryPressure=kill ManagedOOMMemoryPressureLimit=60%
    run systemctl enable --now systemd-oomd
}

# the openpanel container has no root podman socket, it asks this broker on the host to run the opencli commands it may use
setup_broker() {
    # the broker lets this user in, the OpenPanel container runs as it
    id -u openpanel >/dev/null 2>&1 || useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin openpanel \
        || die 1 "Failed to create the openpanel user."
    install -m 644 "${ETC_DIR}systemd/openpanel-broker.tmpfiles" /etc/tmpfiles.d/openpanel-broker.conf
    systemd-tmpfiles --create /etc/tmpfiles.d/openpanel-broker.conf
    cp "${ETC_DIR}systemd/openpanel-broker.service" /etc/systemd/system/openpanel-broker.service
    # each account's file agent, opencli user-add turns on its socket
    cp "${ETC_DIR}systemd/openpanel-fsagent@.socket" "${ETC_DIR}systemd/openpanel-fsagent@.service" /etc/systemd/system/
    # root-run agent of the panel's write dirs outside homes, the panel has no file caps
    cp "${ETC_DIR}systemd/openpanel-fsagent-system.socket" "${ETC_DIR}systemd/openpanel-fsagent-system.service" /etc/systemd/system/
    run systemctl daemon-reload
    run systemctl enable --now openpanel-broker openpanel-fsagent-system.socket
}

# runs last: install_openadmin makes secret.key, setup_compose chmods container_my.cnf 600 and setup_log_dirs makes core/users, all after setup_broker
grant_panel_secrets() {
    # only the panel writes these, so they are simply its own
    for d in "${ETC_DIR}"*/archives "${ETC_DIR}matomo/credentials" "${ETC_DIR}wordpress/screenshots" "${ETC_DIR}openpanel/usage" "${ETC_DIR}openpanel/versions" /var/log/openpanel/user; do
        mkdir -p "$d" && chown -R openpanel:openpanel "$d"
    done
    # downloaded lists the panel keeps, an old empty one makes it download them
    for f in php/extensions_table.json openpanel/php/api_versions.json; do
        mkdir -p "$(dirname "/etc/openpanel/$f")"
        [ -s "/etc/openpanel/$f" ] || { echo '{}' > "/etc/openpanel/$f" && touch -d '2000-01-01' "/etc/openpanel/$f"; }
        chown openpanel:openpanel "/etc/openpanel/$f"
    done
    # gavran.env is made on first use as 0600 root:root by OpenAdmin, out of the panel's reach: made now so the chgrp below reaches
    # it, OpenAdmin keeps a file that exists (WriteFile keeps mode and group)
    mkdir -p /etc/openpanel/gavran
    [ -e /etc/openpanel/gavran/gavran.env ] || (umask 077; : > /etc/openpanel/gavran/gavran.env)
    # what the panel reads but only root may, its group gets read; opencli rewrites these in place, so owner and mode stay
    for f in openpanel/conf/openpanel.config openpanel/secret.key mysql/container_my.cnf gavran/gavran.env backups/backup.env gavran openpanel/core/users; do
        [ -e "/etc/openpanel/$f" ] && chgrp openpanel "/etc/openpanel/$f" && chmod g+rX,o-rwx "/etc/openpanel/$f"
    done
}

# io.weight is ignored by the none/mq-deadline schedulers NVMe and VPS disks use, io.cost enforces the slice and per-plan IOWeight on any scheduler, reapplied at boot by the unit
setup_iocost() {
    cp "${ETC_DIR}systemd/openpanel-iocost.service" /etc/systemd/system/openpanel-iocost.service
    run systemctl daemon-reload
    run systemctl enable --now openpanel-iocost
}

configure_premium() {
    [[ "$SET_PREMIUM" != true ]] && return
    LICENSE="Enterprise"
    timeout 300 /usr/local/bin/opencli license "$license_key"
}

configure_imunifyav() {
    [[ "$IMUNIFY_AV" == true ]] && run /usr/local/bin/opencli imunify install && run /usr/local/bin/opencli imunify start
}

# openadmin controls the debian unit names (ssh, cron) but EL only ships sshd and crond, alias them or the services and ssh pages fail with "unit not found"
alias_unit() {
    local name=$1 real=$2 path
    systemctl cat "${name}.service" &>/dev/null && return 0
    path=$(systemctl show -p FragmentPath --value "${real}.service" 2>/dev/null)
    [[ -n "$path" ]] || return 0
    ln -sf "$path" "/etc/systemd/system/${name}.service"
    run systemctl daemon-reload
}

configure_ssh() {
    ln -sf "${ETC_DIR}ssh/admin_welcome.sh" /etc/profile.d/welcome.sh
    chmod +x /etc/profile.d/welcome.sh
    [[ -f /etc/ssh/sshd_config ]] || return
    sed -i "s/[#]LoginGraceTime [[:digit:]]m/LoginGraceTime 1m/" /etc/ssh/sshd_config
    [[ -f /etc/pam.d/sshd ]] && sed -i '/pam_motd\.so/s/^/#/' /etc/pam.d/sshd

    if [[ "$PACKAGE_MANAGER" == "apt-get" ]]; then
        grep -q "^DebianBanner no" /etc/ssh/sshd_config || echo "DebianBanner no" >> /etc/ssh/sshd_config
    fi
    run systemctl restart sshd 2>/dev/null || run systemctl restart ssh
    alias_unit ssh sshd
    ok "SSH configured."
}

setup_cron() {
    install -m 600 -o root -g root "${ETC_DIR}cron" /etc/cron.d/openpanel
    # cron jobs of all accounts depend on it, so systemd starts it again if it ends for any reason except systemctl stop
    local unit=cron
    [[ "$PACKAGE_MANAGER" =~ ^(dnf|yum)$ ]] && unit=crond
    mkdir -p "/etc/systemd/system/$unit.service.d"
    printf '# cron jobs of all accounts depend on it\n[Unit]\nStartLimitIntervalSec=0\n\n[Service]\nRestart=always\nRestartSec=5\n' > "/etc/systemd/system/$unit.service.d/openpanel.conf"
    run systemctl daemon-reload
    [[ "$PACKAGE_MANAGER" =~ ^(dnf|yum)$ ]] && { run restorecon -R /etc/cron.d; run systemctl restart crond; }
    alias_unit cron crond
    ok "Cron configured."
}

setup_logrotate() { /usr/local/bin/opencli server-logrotate; }

setup_log_dirs() {
    local log_dir="/var/log/openpanel"
    install -d -m 755 "$log_dir" "$log_dir/user"
    # admin logs, domlogs/waf logs of every domain and accounts' activity logs are read only by root
    install -d -m 750 "$log_dir/admin" /var/log/caddy
    install -d -m 700 "${ETC_DIR}openpanel/core/users"
}

# zswap for accounts needs the kernel's per-cgroup writeback switch and systemd 256+ for MemoryZSwapWriteback, without them accounts stay on MemorySwapMax=0
zswap_supported() {
    [[ -w /sys/module/zswap/parameters/enabled ]] || return 1
    [[ -f /sys/fs/cgroup/system.slice/memory.zswap.writeback ]] || return 1
    local sd; sd=$(systemctl --version 2>/dev/null | awk 'NR==1{print $2}')
    [[ "$sd" =~ ^[0-9]+$ ]] && (( sd >= 256 ))
}

setup_swap() {
    [[ -n "$(swapon -s)" ]] && { echo "Swap already exists, skipping."; return; }

    create_swap() {
        fallocate -l "${SWAP_FILE}G" /swapfile
        chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile
        echo "/swapfile none swap sw 0 0" >> /etc/fstab
        ok "Created ${SWAP_FILE}G swap file."
    }

    local ram_gb zswap=false
    ram_gb=$(awk '/MemTotal/{printf "%.0f", $2/1024/1024}' /proc/meminfo)
    zswap_supported && zswap=true

    auto_size() {
        if   (( ram_gb <= 2  )); then SWAP_FILE=$(( ram_gb * 2 ))
        elif (( ram_gb <= 4  )); then SWAP_FILE=$ram_gb
        elif (( ram_gb <= 8  )); then SWAP_FILE=4
        elif (( ram_gb <= 32 )); then SWAP_FILE=8
        # zswap keeps a swap slot for every compressed page, so big servers get swap too
        elif [[ "$zswap" == true ]]; then SWAP_FILE=$(( ram_gb / 4 > 16 ? 16 : ram_gb / 4 ))
        else echo "RAM is ${ram_gb}GB — skipping swap creation."; return 1
        fi
    }

    if [[ "$SETUP_SWAP_ANYWAY" == true || "$zswap" == true ]] || (( ram_gb <= 32 )); then
        if [[ -z "$SWAP_FILE" ]]; then
            auto_size || return
        elif ! [[ "$SWAP_FILE" =~ ^[0-9]+$ && "$SWAP_FILE" -ge 1 && "$SWAP_FILE" -le 10 ]]; then
            warn "Invalid swap size '$SWAP_FILE'. Auto-sizing based on RAM."
            auto_size || return
        fi
        local free_gb; free_gb=$(df -BG --output=avail / | tail -1 | tr -dc 0-9)
        (( free_gb < SWAP_FILE + 10 )) && { warn "Only ${free_gb}GB free on /, skipping the ${SWAP_FILE}G swap file."; return; }
        create_swap
    else
        echo "RAM is ${ram_gb}GB — skipping swap creation."
    fi
}

setup_zswap() {
    zswap_supported || { echo "zswap needs kernel zswap writeback control and systemd 256+, accounts keep swap off."; return 0; }
    [[ -n "$(swapon --noheadings)" ]] || { warn "No swap, skipping zswap."; return 0; }
    cp "${ETC_DIR}systemd/openpanel-zswap.service" "${ETC_DIR}systemd/openpanel-reclaim.service" "${ETC_DIR}systemd/openpanel-reclaim.timer" /etc/systemd/system/
    run systemctl daemon-reload
    run systemctl enable --now openpanel-zswap
    # the kernel only reclaims under pressure, the timer squeezes idle accounts' cold memory into zswap every 5 minutes
    run systemctl enable --now openpanel-reclaim.timer
    ok "zswap enabled, accounts' cold memory is compressed in RAM and never written to disk."
}

# the files live in the configuration repo so they can be tuned, copied once so an update never overwrites a tweak
setup_sysctl() {
    local src="${ETC_DIR}sysctl" ram_gb
    ram_gb=$(awk '/MemTotal/{printf "%.0f", $2/1024/1024}' /proc/meminfo)
    local files=(90-openpanel.conf) f
    (( ram_gb > 8 )) && files+=(91-openpanel-dirty.conf)
    [[ "$(cat /sys/module/zswap/parameters/enabled 2>/dev/null)" == Y ]] && files+=(92-openpanel-zswap.conf)
    for f in "${files[@]}"; do
        [[ -f "/etc/sysctl.d/$f" ]] || cp "$src/$f" /etc/sysctl.d/
    done
    sysctl --system >/dev/null 2>&1 && ok "Kernel settings applied from /etc/sysctl.d/9*-openpanel*.conf." || warn "Could not apply the kernel settings, run: sysctl --system"
}

# before the first account, a database only gives the memory back when it restarts; never and madvise stay as they are
setup_thp() {
    local thp=/sys/kernel/mm/transparent_hugepage/enabled conf=/etc/tmpfiles.d/openpanel-thp.conf
    [[ -w "$thp" && ! -e "$conf" ]] && grep -qF '[always]' "$thp" || return 0
    install -m 644 "${ETC_DIR}systemd/openpanel-thp.tmpfiles" "$conf"
    systemd-tmpfiles --create "$conf"
    grep -qF '[madvise]' "$thp" && ok "Transparent huge pages set to madvise, databases use less RAM." || warn "Could not set transparent huge pages to madvise, run: systemd-tmpfiles --create $conf"
}

# zswap needs the swap file and the swappiness line needs zswap, so these run in order
setup_memory() {
    setup_swap
    setup_zswap
    setup_sysctl
    setup_thp
}

hetzner_fix() {
    [[ -f /etc/hetzner-build ]] || return
    echo "Hetzner detected — adding Cloudflare DNS resolvers..."
    mv /etc/resolv.conf /etc/resolv.conf.bak
    printf "nameserver 1.1.1.1\nnameserver 1.0.0.1\n" > /etc/resolv.conf
    command -v podman &>/dev/null || run $PACKAGE_MANAGER install -y podman
}

clean_cache() { run $PACKAGE_MANAGER clean all 2>/dev/null || true; }

start_system_containers() {
    podman pull docker.io/openpanel/openpanel:$PANEL_VERSION >/dev/null 2>&1 &
}

run_housekeeping_parallel() {
    echo "Running housekeeping steps.."

    declare -A _jobs=()

    _run_bg() {
        local name=$1 fn=$2
        ( $fn ) >"/tmp/hk_${name}.log" 2>&1 &
        _jobs["$name"]=$!
    }

    _run_bg "cron"       setup_cron
    _run_bg "logrotate"  setup_logrotate
    _run_bg "ssh"        configure_ssh
    _run_bg "log_dirs"   setup_log_dirs
    _run_bg "memory"     setup_memory
    _run_bg "waf"        configure_waf
    _run_bg "redis"      setup_redis
    _run_bg "quotas"     enable_disk_quotas
    _run_bg "cpu_limits" set_container_cpu_limits
    _run_bg "slices"     set_slice_priorities
    _run_bg "oomd"       setup_oomd
    _run_bg "iocost"     setup_iocost
    _run_bg "modprobe"   setup_modprobe

    local failed=0
    for name in "${!_jobs[@]}"; do
        if ! wait "${_jobs[$name]}"; then
            fail "Housekeeping step '$name' failed:"
            cat "/tmp/hk_${name}.log"
            failed=1
        fi
    done
    [[ "$failed" -eq 0 ]] && ok "All housekeeping steps completed." || warn "Some housekeeping steps failed — see log above."
}

create_admin_account() {
    if [[ "$SET_ADMIN_USERNAME" == true ]]; then
        new_username="$custom_username"
    else
        # picked locally, sourcing a script from github as root just for a name isn't worth it
        local left=(brave calm clever eager gentle happy jolly keen lucky mighty nimble proud quick sharp steady swift witty bold bright cool)
        local right=(falcon otter tiger panda raven fox lynx heron wolf badger eagle bison koala gecko orca puma yak cobra moose crane)
        new_username="${left[RANDOM % ${#left[@]}]}_${right[RANDOM % ${#right[@]}]}$(( RANDOM % 10 ))"
    fi

    if [[ "$SET_ADMIN_PASSWORD" == true && "$custom_password" =~ ^[A-Za-z0-9]{5,30}$ ]]; then
        new_password="$custom_password"
    else
        [[ "$SET_ADMIN_PASSWORD" == true ]] && warn "Provided password is invalid — generating a secure one."
        new_password=$(head /dev/urandom | tr -dc A-Za-z0-9 | head -c 16)
    fi

    sqlite3 "${ETC_DIR}openadmin/users.db" "CREATE TABLE IF NOT EXISTS user (id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', is_active BOOLEAN DEFAULT 1 NOT NULL, totp_secret TEXT, totp_enabled BOOLEAN DEFAULT 0 NOT NULL);" 2>/dev/null || true
    # admin password hashes and 2FA secrets live here, and the panel config holds API keys: the config stays readable by the
    # openpanel group grant_panel_secrets gave it, the OpenPanel container runs as that user
    chmod 600 "${ETC_DIR}openadmin/users.db" 2>/dev/null || true
    chmod 640 "$CONFIG_FILE" 2>/dev/null || true
    /usr/local/bin/opencli admin new "$new_username" "$new_password" --super >/dev/null 2>&1 || true

    local count; count=$(sqlite3 "${ETC_DIR}openadmin/users.db" "SELECT COUNT(*) FROM user WHERE username = '$new_username';" 2>/dev/null || echo 0)

    if [[ "$count" -eq 0 ]]; then
        die 1 "Failed to create Admin account - is sqlite3 installed?"
    fi

    display_logins
    systemctl restart admin
}

extra_step_for_podman() {
    systemctl reset-failed podman.socket 2>/dev/null || true
    systemctl restart podman.socket 2>/dev/null || true
}

# keeps accounts away from the DNS server of the system containers, sentinel sets the rules again every 5 minutes and after a reboot
guard_root_dns() {
    timeout 60 /usr/local/bin/opencli sentinel --dns-guard </dev/null >/dev/null 2>&1 || warn "The DNS server of the system containers is not protected from accounts yet, run: opencli sentinel --dns-guard"
}

display_logins() {
    { : > /dev/tty; } 2>/dev/null && exec > /dev/tty 2>&1
    echo ""
    printf "${GREEN}OpenPanel %s %s installed successfully ${RESET}in %dm %ds\n" "$LICENSE" "$PANEL_VERSION" "$minutes" "$seconds"
    line
    /usr/local/bin/opencli admin
    echo -e "  Username: ${GREEN}${new_username}${RESET}"
    echo -e "  Password: ${GREEN}${new_password}${RESET}"
    line
    exec > >(tee -a "$LOG_FILE") 2>&1
}

run_post_install() {
    [[ -z "$post_install_path" ]] && return
    echo "Running post-install script: $post_install_path"
    if [[ "$post_install_path" =~ ^https?:// ]]; then
        local tmp; tmp=$(mktemp)
        wget -q -O "$tmp" "$post_install_path" || { warn "Failed to download post-install script."; return; }
        chmod +x "$tmp"; bash "$tmp"; rm -f "$tmp"
    else
        bash "$post_install_path"
    fi
}

support_message() {
    line
    cat <<MSG
🎉 Thank you for choosing OpenPanel!

  Getting started:  https://openpanel.com/docs/admin/intro/#post-install-steps
  Report issues:    https://github.com/stefanpejcic/OpenPanel/issues/new/choose
  Discord:          https://discord.openpanel.com/
  Discussions:      https://github.com/stefanpejcic/OpenPanel/discussions
MSG
    line
}

# asks the master from the invite to add this server, the master syncs its settings here before answering
join_cluster() {
    [[ -z "${cluster_invite:-}" ]] && return
    local bin
    for bin in /usr/local/admin/openadmin-amd64 /usr/local/admin/openadmin-arm64 ""; do
        [[ -x "$bin" ]] && break
    done
    [[ -n "$bin" ]] || { warn "OpenAdmin binary not found, add this server to the cluster from the master."; return; }
    echo "Joining the multi-server cluster..."
    # admin was just (re)started, wait until it serves https since the master calls back to it
    local i
    for i in $(seq 1 30); do
        curl -sk -o /dev/null --max-time 2 "https://127.0.0.1:${ADMIN_PORT:-2087}/login" && break
        sleep 2
    done
    if "$bin" cluster-enroll "$cluster_invite" "${new_hostname:-$(hostname)}"; then
        echo "[✔] Joined the cluster."
    else
        warn "Could not join the cluster. Generate a new install command or join code on the master and add this server from System > Multi-Server."
    fi
}

clean_notifications() {
    echo > /var/log/openpanel/admin/notifications.log
}

# small built-in progress bar on the last terminal line, used to be sourced as root from a third-party repo
setup_progress_bar() {
    _pb_tty=false
    [[ -t 1 ]] && command -v tput &>/dev/null && _pb_tty=true
}

enable_trapping() {
    trap 'destroy_scroll_area; exit 130' INT
}

setup_scroll_area() {
    $_pb_tty || return 0
    local lines; lines=$(tput lines)
    printf '\n\0337\033[0;%sr\0338\033[1A' "$((lines - 1))"
}

draw_progress_bar() {
    $_pb_tty || return 0
    local pct=$1 lines cols width filled
    lines=$(tput lines); cols=$(tput cols)
    width=$(( cols - 17 )); (( width < 10 )) && width=10
    filled=$(( width * pct / 100 ))
    printf '\0337\033[%s;0f\033[0K Progress: [%3d%%] [' "$lines" "$pct"
    printf '%*s' "$filled" '' | tr ' ' '#'
    printf '%*s' "$(( width - filled ))" '' | tr ' ' '.'
    printf ']\0338'
}

destroy_scroll_area() {
    $_pb_tty || return 0
    local lines; lines=$(tput lines)
    printf '\0337\033[0;%sr\0338\033[%s;0f\033[0K' "$lines" "$lines"
}

STEPS=(
    update_package_manager
    sync_el_deps
    install_packages
    hetzner_fix
    download_files          # before podman_setup: it installs storage.conf and the containers.conf.d files from the configuration repo
    podman_setup
    pull_sytem_images
    download_config
    prefetch_shared_images
    setup_opencli
    setup_broker
    install_openadmin
    setup_compose
    setup_bind
    setup_firewall
    configure_premium
    configure_caddy_extras
    set_hostname
    generate_ssl
    configure_imunifyav
    run_housekeeping_parallel
    grant_panel_secrets     # after every step that makes or chmods a secret the panel reads
    clean_cache
    start_system_containers
    enable_grants           # after the OpenPanel container runs
    limit_panel_db          # after openpanel_mysql runs and grants are on
)

# grants: the broker signs logins, then it and the file agents act for an account only with its grant; on only once the
# OpenPanel version has grants (OPENPANEL_GRANTS in its compose environment) and the broker made its key
enable_grants() {
    [ -e /etc/openpanel/openpanel/grant.enforce ] && return 0
    local i
    for i in $(seq 1 20); do
        [ -s /etc/openpanel/openpanel/grant.pub ] && break
        sleep 1
    done
    if [ ! -s /etc/openpanel/openpanel/grant.pub ]; then
        echo "Grants not turned on: openpanel-broker made no key, check: systemctl status openpanel-broker"
        return 0
    fi
    # the compose file always asks for them, only a panel from 2.0.40 on has them
    local v
    v=$(sed -n 's/^VERSION="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' /root/.env 2>/dev/null | head -1)
    v=${v:-$PANEL_VERSION}
    if ! grep -q 'OPENPANEL_GRANTS=1' /root/docker-compose.yml || [ "$(printf '%s\n' 2.0.40 "$v" | sort -V | head -1)" != 2.0.40 ]; then
        echo "Grants not turned on: this OpenPanel version doesn't have them. After it's updated run: touch /etc/openpanel/openpanel/grant.enforce"
        return 0
    fi
    touch /etc/openpanel/openpanel/grant.enforce && chmod 644 /etc/openpanel/openpanel/grant.enforce
    echo "Grants on: users log in again once, OpenPanel then reaches an account's files and commands only while it's logged in"
}

# OpenPanel gets a database user of its own that can't read or write logins, the broker changes them; before it had root's password
limit_panel_db() {
    [ -e /etc/openpanel/openpanel/grant.enforce ] || return 0
    local i out
    for i in $(seq 1 30); do
        out=$(timeout 60 /usr/local/opencli/opencli db-panel-user </dev/null 2>&1 | tail -1)
        case "$out" in
            changed) podman restart -t 5 openpanel </dev/null >/dev/null 2>&1; echo "OpenPanel has its own database login"; return 0 ;;
            present) return 0 ;;
        esac
        sleep 2
    done
    echo "OpenPanel uses the default database login: $out - run this later: opencli db-panel-user && podman restart openpanel"
}

run_installation() {
    enable_trapping
    setup_scroll_area
    local total=${#STEPS[@]} current=0
    for step in "${STEPS[@]}"; do
        s=$(date +%s); $step; e=$(date +%s)
        echo "[TIMING] $step: $((e-s))s" >> "$LOG_FILE"
        (( current++ )); draw_progress_bar $(( current * 100 / total ))
    done
    destroy_scroll_area
}

# Main
(
flock -n 200 || { echo "Another install is already running."; exit 1; }
detect_os_and_package_manager
parse_args "$@"
[[ -r /root && -w /root ]] || { echo "No read/write access to /root."; exit 1; }
get_server_ipv4
set_panel_version
print_header
check_requirements
detect_installed_panels
refuse_repair_with_users
echo -e "Starting OpenPanel installation process..."
start=$(date +%s)

setup_progress_bar
_build_pkg_cache
run_installation
duration=$(($(date +%s) - start))
minutes=$((duration / 60))
seconds=$((duration % 60))
support_message
create_admin_account
extra_step_for_podman
guard_root_dns
clean_notifications
join_cluster
run_post_install
project_quota_notice
exit 0   # everything that stops the install exits with an error before this
) 200>/root/openpanel_install.lock
status=$?

rm -f /root/openpanel_install.lock
exit "$status"
