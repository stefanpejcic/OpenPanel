package processmanager

import (
	"bytes"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// RegisterAPI wires the process manager JSON API routes onto mux.
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "process_manager", "GET /api/process-manager", func(w http.ResponseWriter, r *http.Request) { apiProcessList(a, w, r) })
	apiregistry.Handle(mux, a, "process_manager", "DELETE /api/process-manager/{pid}", func(w http.ResponseWriter, r *http.Request) { apiProcessKill(a, w, r) })
}

// apiProcessList returns every process running across the user's containers
func apiProcessList(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	processes, procErr := getPodmanProcesses(r.Context(), userContext)
	if procErr != nil {
		writeJSONError(w, http.StatusInternalServerError, procErr.Error())
		return
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"processes": processes, "count": len(processes)})
}

// containerOfPID finds the container of a PID. Every container has its own numbers, so the same PID can be in several of them and then the caller has to name one
func containerOfPID(processes []Process, pid, want string) (container string, status int, msg string) {
	var found []string
	for _, p := range processes {
		if p.PID == pid && (want == "" || p.Container == want) {
			found = append(found, p.Container)
		}
	}
	switch len(found) {
	case 0:
		return "", http.StatusForbidden, "PID not found or not allowed"
	case 1:
		return found[0], 0, ""
	}
	return "", http.StatusConflict, "PID " + pid + " runs in several containers, add ?container= with one of: " + strings.Join(found, ", ")
}

// apiProcessKill kills a process inside the container, the PID is the container's own
func apiProcessKill(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, username, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	pidStr := r.PathValue("pid")
	pidInt, atoiErr := strconv.Atoi(pidStr)
	if atoiErr != nil || pidInt <= 0 {
		writeJSONError(w, http.StatusBadRequest, "Invalid PID")
		return
	}

	processes, procErr := getPodmanProcesses(ctx, userContext)
	if procErr != nil {
		writeJSONError(w, http.StatusInternalServerError, procErr.Error())
		return
	}

	container, status, msg := containerOfPID(processes, pidStr, r.URL.Query().Get("container"))
	if msg != "" {
		writeJSONError(w, status, msg)
		return
	}
	if pidInt == mainPID {
		writeJSONError(w, http.StatusConflict, mainProcessMsg(web.RequestTranslator(a, r), container))
		return
	}

	argv := podmanmanager.PodmanArgv(userContext, "exec", "--user", "root", container, "kill", "-9", strconv.Itoa(pidInt))
	cmd := podmanmanager.Command(ctx, userContext, argv)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if runErr := cmd.Run(); runErr != nil {
		writeJSONError(w, http.StatusInternalServerError, stderr.String())
		return
	}

	_ = logger.RecordUserAction(a.Config, username, fmt.Sprintf("terminated process %d via API", pidInt), reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": fmt.Sprintf("Process %d killed successfully", pidInt)})
}
