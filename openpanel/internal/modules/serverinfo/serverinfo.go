// Package serverinfo implements the server information page, current/historical resource usage pages, and the /json/system/hosting/* endpoints those pages fetch from.
package serverinfo

import (
	"net/http"
	"os"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"syscall"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
)

func injected(a *appctx.App, r *http.Request) (data map[string]any, err error) {
	userID, _ := auth.UserID(r)
	return a.InjectData(r.Context(), userID)
}

// platformInfo holds the uname-derived fields shown on the server info page
type platformInfo struct {
	System, Node, Release, Version, Machine, Processor string
}

func unameToString(b [65]int8) string {
	buf := make([]byte, 0, len(b))
	for _, c := range b {
		if c == 0 {
			break
		}
		buf = append(buf, byte(c))
	}
	return string(buf)
}

// getPlatformInfo reads system/node/release/version/machine via syscall.Uname (no subprocess needed), and shells out to `uname -p` for the processor field, which has no equivalent in the uname struct
func getPlatformInfo() platformInfo {
	var info platformInfo
	var uts syscall.Utsname
	if err := syscall.Uname(&uts); err == nil {
		info.System = unameToString(uts.Sysname)
		info.Node = unameToString(uts.Nodename)
		info.Release = unameToString(uts.Release)
		info.Version = unameToString(uts.Version)
		info.Machine = unameToString(uts.Machine)
	}
	// uname -p prints "unknown" on most Linux builds, /proc/cpuinfo has the real model and isn't namespaced, so the container sees the host CPU
	if raw, err := os.ReadFile("/proc/cpuinfo"); err == nil {
		info.Processor = cpuModel(string(raw))
	}
	if info.Processor == "" {
		if out, err := exec.Command("uname", "-p").Output(); err == nil && strings.TrimSpace(string(out)) != "unknown" {
			info.Processor = strings.TrimSpace(string(out))
		}
	}
	return info
}

// cpuModel is "Intel Xeon Processor (Cascadelake)" from /proc/cpuinfo, ARM boards name it Hardware or CPU part instead of model name
func cpuModel(cpuinfo string) string {
	for _, line := range strings.Split(cpuinfo, "\n") {
		k, v, _ := strings.Cut(line, ":")
		switch strings.TrimSpace(k) {
		case "model name", "Hardware", "cpu model":
			if v = strings.TrimSpace(v); v != "" {
				return v
			}
		}
	}
	return ""
}

// withPlanCores adds the plan's cores to the CPU model, /proc/cpuinfo counts the ones of the whole server
func withPlanCores(model, planCPU string) string {
	cores, err := strconv.ParseFloat(strings.TrimSpace(planCPU), 64)
	if model == "" || err != nil || cores <= 0 {
		return model
	}
	unit := " cores"
	if cores == 1 {
		unit = " core"
	}
	return model + " · " + strconv.FormatFloat(cores, 'f', -1, 64) + unit
}

var (
	uptimeRE  = regexp.MustCompile(`up (.*?),`)
	loadAvgRE = regexp.MustCompile(`load average: (.*)$`)
)

// getUptimeAndLoad shells out to `uptime` and regex-extracts the two pieces callers actually want
func getUptimeAndLoad() (uptime, loadAvg string) {
	out, err := exec.Command("uptime").Output()
	if err != nil {
		return err.Error(), ""
	}
	output := strings.TrimSpace(string(out))
	if m := uptimeRE.FindStringSubmatch(output); m != nil {
		uptime = strings.TrimSpace(m[1])
	}
	if m := loadAvgRE.FindStringSubmatch(output); m != nil {
		loadAvg = strings.TrimSpace(m[1])
	}
	return uptime, loadAvg
}

// humanValue is the shared {pct, human} shape used throughout resource_usage.txt's JSON lines
type humanValue struct {
	Pct   float64 `json:"pct"`
	Human string  `json:"human"`
}

// humanOnly is a size with its human form, the bandwidth limit comes in bits instead of bytes
type humanOnly struct {
	Bytes int64  `json:"bytes"`
	Bits  int64  `json:"bits"`
	Human string `json:"human"`
}

// ResourceUsageLine is the shared per-line schema of /home/<context>/resource_usage.txt, used by both the current-usage page (last line only) and the usage-history page (every line)
type ResourceUsageLine struct {
	Timestamp string `json:"timestamp"`
	CPU       struct {
		Usage humanValue `json:"usage"`
		Total humanValue `json:"total"`
	} `json:"cpu"`
	Memory struct {
		UsagePct  float64   `json:"usage_pct"`
		Used      humanOnly `json:"used"`
		Total     humanOnly `json:"total"`
		Available humanOnly `json:"available"`
	} `json:"memory"`
	Bandwidth struct {
		TotalSent humanOnly `json:"total_sent"`
		Limit     humanOnly `json:"limit"`
		UsagePct  float64   `json:"usage_pct"`
	} `json:"bandwidth"`
	Tasks struct {
		Current  int     `json:"current"`
		Limit    int     `json:"limit"`
		UsagePct float64 `json:"usage_pct"`
	} `json:"tasks"`
	Warning string `json:"warning"`
}

// CPUPct is usage as a share of the plan's cores, the file's pct fields count 100 per core
func (l ResourceUsageLine) CPUPct() int {
	if l.CPU.Total.Pct <= 0 {
		return int(l.CPU.Usage.Pct + 0.5)
	}
	return int(l.CPU.Usage.Pct*100/l.CPU.Total.Pct + 0.5)
}
