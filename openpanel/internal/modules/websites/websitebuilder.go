// Package websites (this file) implements the GrapesJS drag-and-drop HTML site builder's install/edit/detach/remove routes. Kept in this package (rather than its own) so it can reuse getContainerFromDatabase/ContainerInfo/splitDomainAndFolder without exporting them.
package websites

import (
	"context"
	"database/sql"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// getAndValidateSite looks up a site by ID and confirms it belongs to userID before returning its domain and install path.
func getAndValidateSite(ctx context.Context, a *appctx.App, userID int, siteID string) (selectedDomain, installPath string, ok bool) {
	var domocroot sql.NullString
	var domain sql.NullString
	var siteType sql.NullString
	row := a.DB.QueryRowContext(ctx, `
		SELECT sites.site_name, domains.docroot, sites.type
		FROM sites
		JOIN domains ON domains.domain_id = sites.domain_id
		WHERE sites.id = ?`, siteID)
	if err := row.Scan(&domain, &domocroot, &siteType); err != nil {
		return "", "", false
	}
	if t := strings.ToLower(siteType.String); t != "websitebuilder" && t != "sitebuilder" {
		return "", "", false
	}
	selectedDomain = domain.String
	installPath = domocroot.String

	apexDomain, folder := splitDomainAndFolder(selectedDomain)
	if !a.CheckDomainBelongsToUser(ctx, userID, apexDomain) || !isSafeWebsiteSubpath(folder) {
		return "", "", false
	}
	// a site in a subfolder keeps its files there, not in the domain's docroot
	if folder != "" && installPath != "" {
		installPath = strings.TrimRight(installPath, "/") + "/" + strings.Trim(folder, "/")
	}
	return selectedDomain, installPath, true
}

func deleteSiteFromDB(ctx context.Context, a *appctx.App, userID int, siteID string) error {
	_, err := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE id = ?", siteID)
	if err != nil {
		return err
	}
	_ = a.Cache.Delete(ctx, cacheKeyUserWebsites(userID))
	return nil
}

// handleWebsiteBuilderRemove deletes the generated site files and the site's database row.
func handleWebsiteBuilderRemove(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	_ = r.ParseForm()
	siteID := r.Form.Get("id")

	selectedDomain, installPath, ok := getAndValidateSite(ctx, a, userID, siteID)
	if !ok {
		web.FlashRedirect(a, w, r, "error", "No data found for the provided site ID", "/sites")
		return
	}
	if installPath == "" {
		web.FlashRedirect(a, w, r, "error", "Website not found in the database", "/sites")
		return
	}

	realInstallPath := strings.Replace(installPath, "/var/www/html/", "", 1)
	volume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + realInstallPath
	_ = tenantfs.Remove(filepath.Join(volume, "index.html"))
	_ = tenantfs.Remove(filepath.Join(volume, "style.css"))
	_ = tenantfs.Remove(filepath.Join(volume, "tailwind.css"))
	_ = tenantfs.Remove(filepath.Join(volume, "contact.php"))
	_ = tenantfs.Remove(builderFormHostPath(userContext, selectedDomain))

	if delErr := deleteSiteFromDB(ctx, a, userID, siteID); delErr != nil {
		message := "An error occurred during website deletion."
		web.Flash(a, w, r, "error", message)
		_, _ = w.Write([]byte(message))
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "removed Website Builder for "+selectedDomain, reqip.ClientIP(r))
	message := "Website deleted successfully!"
	web.Flash(a, w, r, "success", message)
	_, _ = w.Write([]byte(message))
}

// handleWebsiteBuilderDetach removes the site's database row without touching its files on disk.
func handleWebsiteBuilderDetach(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	_ = r.ParseForm()
	siteID := r.Form.Get("id")

	selectedDomain, _, ok := getAndValidateSite(ctx, a, userID, siteID)
	if !ok {
		web.FlashRedirect(a, w, r, "error", "No data found for the provided site ID", "/sites")
		return
	}

	if delErr := deleteSiteFromDB(ctx, a, userID, siteID); delErr != nil {
		message := "An error occurred during website detachment."
		web.Flash(a, w, r, "error", message)
		_, _ = w.Write([]byte(message))
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "detached Website Builder for "+selectedDomain, reqip.ClientIP(r))
	message := "Website detached successfully!"
	web.Flash(a, w, r, "success", message)
	_, _ = w.Write([]byte(message))
}

// handleWebsiteBuilderEdit serves the GrapesJS editor on GET and saves the submitted HTML/CSS to disk on POST.
func handleWebsiteBuilderEdit(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	domainParam := r.URL.Query().Get("domain")
	if domainParam == "" {
		http.Redirect(w, r, "/sites", http.StatusFound)
		return
	}

	websiteParam := domainParam
	domain, folderParam := splitDomainAndFolder(domainParam)

	if !a.CheckDomainBelongsToUser(ctx, userID, domain) || !isSafeWebsiteSubpath(folderParam) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	container, found := getContainerFromDatabase(a, r, domainParam)
	if !found {
		http.NotFound(w, r)
		return
	}

	var docroot string
	row := a.DB.QueryRowContext(ctx, "SELECT docroot FROM domains WHERE domain_url = ?", domain)
	if scanErr := row.Scan(&docroot); scanErr != nil {
		web.FlashRedirect(a, w, r, "error", "Unable to detect docroot for the domain.", "/sites")
		return
	}
	if folderParam != "" {
		docroot = docroot + "/" + folderParam
	}

	cmsType := strings.ToLower(container.Type)
	if cmsType != "websitebuilder" && cmsType != "sitebuilder" {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid action"})
		return
	}

	strippedPath := strings.TrimPrefix(docroot, "/var/www/html/")
	htmlSiteDocroot := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strippedPath
	htmlFile := filepath.Join(htmlSiteDocroot, "index.html")
	cssFile := filepath.Join(htmlSiteDocroot, "style.css")
	twFile := filepath.Join(htmlSiteDocroot, "tailwind.css")
	contactFile := filepath.Join(htmlSiteDocroot, "contact.php")
	formFile := builderFormHostPath(userContext, websiteParam)
	form := builderForm{}
	if data, readErr := tenantfs.ReadFile(formFile); readErr == nil {
		form, _ = parseBuilderForm(data)
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		meta := builderMeta{
			Title:       r.Form.Get("seo_title"),
			Description: r.Form.Get("seo_description"),
			Image:       r.Form.Get("seo_image"),
			Favicon:     r.Form.Get("seo_favicon"),
			Lang:        r.Form.Get("seo_lang"),
			NoIndex:     r.Form.Get("seo_noindex") == "1",
		}.clean(websiteParam)

		port, _ := strconv.Atoi(r.Form.Get("form_port"))
		newForm := builderForm{
			To: r.Form.Get("form_to"), From: r.Form.Get("form_from"), Subject: r.Form.Get("form_subject"),
			Host: r.Form.Get("form_host"), Port: port, Secure: r.Form.Get("form_secure"),
			User: r.Form.Get("form_user"), Pass: r.Form.Get("form_pass"),
			NoVerify: r.Form.Get("form_noverify") == "1", Thanks: r.Form.Get("form_thanks"),
		}
		// a blank password in the editor means keep the saved one
		if newForm.Pass == "" {
			newForm.Pass = form.Pass
		}
		newForm, formErr := newForm.validate()
		if formErr != "" {
			http.Error(w, builderFormErrText(a, r, formErr), http.StatusBadRequest)
			return
		}
		body := builderWireForms(r.Form.Get("html"), newForm.enabled())
		// tailwind.css is what the editor's Tailwind built for the classes on the page, so the live site needs no CDN
		files := []struct {
			path, content string
		}{
			{htmlFile, builderDocument(body, meta)},
			{cssFile, r.Form.Get("css")},
			{twFile, r.Form.Get("tailwind")},
		}

		if mkErr := tenantfs.MkdirAll(htmlSiteDocroot, 0o755); mkErr != nil {
			http.Error(w, mkErr.Error(), http.StatusInternalServerError)
			return
		}
		uid, uidErr := a.GetUID(ctx, userContext)
		for _, f := range files {
			if writeErr := tenantfs.WriteFile(f.path, []byte(f.content), 0o644); writeErr != nil {
				http.Error(w, writeErr.Error(), http.StatusInternalServerError)
				return
			}
			if uidErr == nil {
				_ = tenantfs.Chown(f.path, uid, uid)
			}
		}

		// mail settings live outside the docroot, contact.php only knows where to find them
		if newForm.enabled() {
			if mkErr := tenantfs.MkdirAll(filepath.Dir(formFile), 0o755); mkErr != nil {
				http.Error(w, mkErr.Error(), http.StatusInternalServerError)
				return
			}
			for _, f := range []struct {
				path    string
				content []byte
			}{{formFile, newForm.file()}, {contactFile, []byte(builderContactPHP(builderFormContainerPath(websiteParam)))}} {
				if writeErr := tenantfs.WriteFile(f.path, f.content, 0o644); writeErr != nil {
					http.Error(w, writeErr.Error(), http.StatusInternalServerError)
					return
				}
				if uidErr == nil {
					_ = tenantfs.Chown(f.path, uid, uid)
				}
			}
			if uidErr == nil {
				_ = tenantfs.Chown(filepath.Dir(formFile), uid, uid)
			}
		} else {
			_ = tenantfs.Remove(contactFile)
			_ = tenantfs.Remove(formFile)
		}

		_, _ = w.Write([]byte("Saved successfully"))
		return
	}

	htmlContent := ""
	meta := builderMeta{Title: websiteParam, Lang: "en"}
	if data, readErr := tenantfs.ReadFile(htmlFile); readErr == nil {
		htmlContent = builderBodyContent(string(data))
		meta = builderReadMeta(string(data), websiteParam)
	}
	cssContent := ""
	if data, readErr := tenantfs.ReadFile(cssFile); readErr == nil {
		cssContent = string(data)
	}

	renderGrapesJSEditor(a, w, r, websiteParam, htmlContent, cssContent, meta, form.forEditor())
}

func builderFormErrText(a *appctx.App, r *http.Request, code string) string {
	switch code {
	case formErrRecipient:
		return web.Tr(a, r, "Contact form: the recipient is not a valid email address.")
	case formErrSender:
		return web.Tr(a, r, "Contact form: the sender is not a valid email address.")
	case formErrHost:
		return web.Tr(a, r, "Contact form: enter the SMTP server hostname.")
	default:
		return web.Tr(a, r, "Contact form: the SMTP username or password has a line break in it.")
	}
}

// builderFormHostPath is where a site's contact form settings live on the host, next to the docroots but outside them
func builderFormHostPath(userContext, site string) string {
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/.websitebuilder/" + builderFormKey(site) + ".php"
}

// builderFormContainerPath is the same file as php inside the user's webserver sees it
func builderFormContainerPath(site string) string {
	return "/var/www/html/.websitebuilder/" + builderFormKey(site) + ".php"
}

// RegisterWebsiteBuilder wires the website builder's routes onto mux.
func RegisterWebsiteBuilder(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "website_builder")(h)
	}

	mux.Handle("POST /website-builder/remove", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleWebsiteBuilderRemove(a, w, r) }))
	mux.Handle("POST /website-builder/detach", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleWebsiteBuilderDetach(a, w, r) }))
	mux.Handle("/website-builder/edit", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleWebsiteBuilderEdit(a, w, r) }))
	mux.Handle("/website-builder/install", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleWebsiteBuilderInstall(a, w, r) }))
}
