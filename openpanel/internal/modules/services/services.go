// Package services provides a simplified, filtered view of the docker-compose services list (excluding all but the currently-active webserver/mysql engine) with enable/disable/restart actions and a real-time status/log widget, built on top of internal/modules/docker's existing podman CLI layer.
package services

import (
	"encoding/json"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"net/http"
	"sync"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// Register wires the services routes onto mux, gated behind the "services" feature flag
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "services")(h)
	}
	mux.Handle("/services/", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleManageService(a, w, r)
	}))
	mux.Handle("/services/{service}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleManageService(a, w, r)
	}))
	mux.Handle("POST /services/bulk", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleServicesBulk(a, w, r)
	}))
	// the services page's log widget (_service_log.html) hard-depends on this route, so it's registered here rather than with the other JSON helper endpoints
	mux.Handle("GET /json/containers/log/{service_name}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleViewLog(a, w, r)
	}))
}

var webserverServices = map[string]bool{
	"apache": true, "nginx": true, "openresty": true, "openlitespeed": true, "litespeed": true,
}
var mysqlServices = map[string]bool{"mysql": true, "mariadb": true}

// FilterServices shows only the currently-active webserver and mysql engine, hides every other webserver/mysql service, and passes everything else through unchanged
func FilterServices(all []string, webserver, mysqlType string) []string {
	var result []string
	for _, s := range all {
		if s == webserver || s == mysqlType || (!webserverServices[s] && !mysqlServices[s]) {
			result = append(result, s)
		}
	}
	return result
}

// handleManageService renders the service picker (no service selected) or a single service's detail/status page, and applies enable/disable/restart actions posted from that page
func handleManageService(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	service := r.PathValue("service")
	// an empty name is /services/ itself, which renders the service picker below
	if service != "" && !podmanmanager.ValidName(service) {
		http.Error(w, "invalid service name", http.StatusBadRequest)
		return
	}

	userID, _ := auth.UserID(r)
	injected, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := injected["current_username"].(string)
	userContext, _ := injected["context"].(string)

	// a YAML parse error returns a plain 500 with no flash message since there's no render afterward to pop one - a missing compose file isn't distinguished from "no services yet" since LoadCompose already treats it as empty, not an error
	composeData, err := docker.LoadCompose(userContext)
	if err != nil {
		http.Error(w, "Error reading services.", http.StatusInternalServerError)
		return
	}
	allServices := composeServiceNames(composeData)

	webserver, _ := docker.GetEnvValue(userContext, "WEB_SERVER")
	mysqlType, _ := docker.GetEnvValue(userContext, "MYSQL_TYPE")
	allowedServices := FilterServices(allServices, webserver, mysqlType)

	if service == "" {
		// the list posts row actions here with the service named in the form
		if r.Method == http.MethodPost {
			_ = r.ParseForm()
			if target := r.Form.Get("service"); containsString(allowedServices, target) {
				HandleServiceAction(a, r, r.Form.Get("action"), target, userContext, username)
			}
		}
		statuses := make([]docker.ContainerStatus, len(allowedServices))
		var wg sync.WaitGroup
		for i, s := range allowedServices {
			wg.Add(1)
			go func() {
				defer wg.Done()
				statuses[i] = docker.GetContainerStatus(ctx, userContext, s)
			}()
		}
		wg.Wait()
		renderServicesListPage(a, w, r, allowedServices, statuses, webserver, mysqlType)
		return
	}

	if !containsString(allowedServices, service) {
		// plain 403 with no flash message since there's no render afterward to pop one
		http.Error(w, "Service '"+service+"' does not exist.", http.StatusForbidden)
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		HandleServiceAction(a, r, r.Form.Get("action"), service, userContext, username)
	}

	status := docker.GetContainerStatus(ctx, userContext, service)

	if r.URL.Query().Get("output") == "json" {
		actions := []string{"enable", "restart"}
		if status.State == "running" {
			actions = []string{"disable"}
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"service": service, "actions": actions,
			"container_state": status.State, "health_status": status.Health,
		})
		return
	}

	renderServiceDetailPage(a, w, r, service, userContext, status)
}

// HandleServiceAction applies an enable/disable/restart action and queues a flash message on the request's session object without persisting it - unlike every other handler here this route falls through to rendering the same page instead of redirecting, and gorilla/sessions caches one session per request so the later flash.Pop during that render reuses this exact object and does the real Save/Set-Cookie write
func HandleServiceAction(a *appctx.App, r *http.Request, action, service, userContext, username string) {
	sess, _ := a.Sessions.Get(r, session.CookieName)

	switch action {
	case "restart":
		result := docker.ManageContainer(r.Context(), userContext, service, "restart", "")
		if result.Success {
			_ = logger.RecordUserAction(a.Config, username, "restarted service "+service, reqip.ClientIP(r))
			flash.Add(sess, "success", web.Tr(a, r, "%(service)s service is now restarted.", "service", service))
		} else {
			msg := result.Message
			if msg == "" {
				msg = web.Tr(a, r, "Failed to restart the %(service)s service.", "service", service)
			}
			flash.Add(sess, "error", msg)
		}
	case "enable", "disable":
		dockerAction := "deactivate"
		successMsg := web.Tr(a, r, "%(service)s service is now disabled.", "service", service)
		failMsg := web.Tr(a, r, "Failed to stop the %(service)s service.", "service", service)
		if action == "enable" {
			dockerAction = "activate"
			successMsg = web.Tr(a, r, "%(service)s service is now enabled.", "service", service)
			failMsg = web.Tr(a, r, "Failed to start the %(service)s service.", "service", service)
		}
		result := docker.ManageContainer(r.Context(), userContext, service, dockerAction, "")
		if result.Success {
			_ = logger.RecordUserAction(a.Config, username, action+"d service "+service, reqip.ClientIP(r))
			flash.Add(sess, "success", successMsg)
		} else {
			flash.Add(sess, "error", web.Tr(a, r, "%(fail_msg)s Try restart.", "fail_msg", failMsg))
		}
	}
}

func handleViewLog(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	serviceName := r.PathValue("service_name")

	userID, _ := auth.UserID(r)
	injected, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := injected["context"].(string)
	if userContext == "" {
		userContext = "default"
	}

	body, status := docker.FetchContainerLog(ctx, a, userContext, serviceName, 100)
	w.Header().Set("Content-Type", "text/plain")
	w.WriteHeader(status)
	_, _ = w.Write([]byte(body))
}

func composeServiceNames(composeData map[string]any) []string {
	services, _ := composeData["services"].(map[string]any)
	names := make([]string, 0, len(services))
	for name := range services {
		names = append(names, name)
	}
	return names
}

func containsString(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}
