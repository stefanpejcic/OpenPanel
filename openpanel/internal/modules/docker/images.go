package docker

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// changeImageTag stops the service, saves the tag and starts it again if it was running, startErr says why it didn't
func changeImageTag(ctx context.Context, userContext, service, tag string) (stopped bool, startErr string) {
	// leaving the page must not end this with the service down
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Minute)
	defer cancel()
	wasRunning := alreadyRunning(ctx, userContext, service)
	envVar, _ := imageTagVar(userContext, service)
	if !ManageContainer(ctx, userContext, service, "deactivate", "").Success {
		return false, ""
	}
	if msg := SetEnvValue(userContext, envVar, tag); msg != "" {
		return true, msg
	}
	if wasRunning {
		if res := ManageContainer(ctx, userContext, service, "activate", ""); !res.Success {
			return true, res.Message
		}
	}
	return true, ""
}

// handleContainersChangeImage changes a service's image tag, or, with no service in the path, shows the picker of services to change
func handleContainersChangeImage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	service := r.PathValue("service")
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

	if service != "" {
		if !imageChangeable(service) {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "The image of %(service)s can't be changed.", "service", service), "/containers/image/change")
			return
		}
		if r.Method == http.MethodPost {
			_ = r.ParseForm()
			value := strings.TrimSpace(r.Form.Get("new_tag"))
			if !imageTagRE.MatchString(value) {
				web.FlashRedirect(a, w, r, "error", "Invalid image tag.", fmt.Sprintf("/containers/image/change/%s", service))
				return
			}
			stopped, startErr := changeImageTag(ctx, userContext, service, value)
			if stopped {
				_ = logger.RecordUserAction(a.Config, username, fmt.Sprintf("changed image tag for %s to %s", service, value), reqip.ClientIP(r))
				if startErr != "" {
					web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Failed to start %(service)s: %(message)s", "service", service, "message", startErr), "/containers/image/change")
					return
				}
				web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Successfully changed image tag for %(service)s to %(value)s!", "service", service, "value", value), "/containers/image/change")
				return
			}
			web.FlashRedirect(a, w, r, "error", "Failed to stop the service in order to delete old image.", fmt.Sprintf("/containers/image/change/%s", service))
			return
		}

		if r.URL.Query().Get("output") == "json" {
			envVar, defaultTag := imageTagVar(userContext, service)
			currentVersion, _ := GetEnvValue(userContext, envVar)
			if currentVersion == "" {
				currentVersion = defaultTag
			}
			writeJSON(w, []any{service, currentVersion})
			return
		}
		renderChangeImagePage(a, w, r, userContext, service)
		return
	}

	if r.URL.Query().Get("output") == "json" {
		composeData, err := podmanmanager.LoadComposeConfig(ctx, userContext)
		if err != nil {
			composeData = map[string]any{"error": web.Tr(a, r, "Failed to fetch container data"), "details": err.Error()}
		}
		writeJSON(w, composeData)
		return
	}
	renderChangeImagePage(a, w, r, userContext, "")
}
