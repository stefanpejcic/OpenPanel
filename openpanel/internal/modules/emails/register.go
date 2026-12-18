package emails

import (
	"context"
	"net/http"
	"sync"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// RegisterAccounts wires the email account routes onto mux.
func RegisterAccounts(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "emails")(h)
	}

	mux.Handle("GET /emails/new", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsNew(a, w, r) }))
	mux.Handle("POST /emails/new", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsNew(a, w, r) }))
	mux.Handle("GET /emails/sent-this-hour", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleSentThisHour(a, w, r) }))
	mux.Handle("GET /emails/mx-check", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsMXCheck(a, w, r) }))

	mux.Handle("GET /emails", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmails(a, w, r) }))
	mux.Handle("POST /emails", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmails(a, w, r) }))
	mux.Handle("DELETE /emails", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmails(a, w, r) }))
	mux.Handle("GET /emails/edit/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmails(a, w, r) }))
	mux.Handle("POST /emails/edit/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmails(a, w, r) }))
	mux.Handle("DELETE /emails/edit/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmails(a, w, r) }))
	mux.Handle("POST /emails/bulk", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		web.ServeBulkDispatch(a, mux, w, r, accountsBulkActions(web.RequestTranslator(a, r), ""), accountsBulkRoute)
	}))

	mux.Handle("POST /emails/orphans/delete", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleOrphansDelete(a, w, r) }))
	mux.Handle("GET /emails/delete", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsDelete(a, w, r) }))
	mux.Handle("GET /emails/delete/{address}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsDelete(a, w, r) }))

	mux.Handle("GET /emails/info/{address}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsServerInfo(a, w, r) }))
	mux.Handle("GET /emails/configuration/{type}/{account}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailConfiguration(a, w, r) }))
}

// RegisterAliases wires the email alias routes onto mux.
func RegisterAliases(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_aliases")(h)
	}

	mux.Handle("GET /emails/aliases", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliases(a, w, r) }))
	mux.Handle("GET /emails/aliases/new", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasNew(a, w, r) }))
	mux.Handle("POST /emails/aliases/new", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasNew(a, w, r) }))
	mux.Handle("GET /emails/aliases/delete", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasDeletePage(a, w, r) }))
	mux.Handle("GET /emails/aliases/delete/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasDeletePage(a, w, r) }))
	mux.Handle("GET /emails/aliases/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasDetail(a, w, r) }))
	mux.Handle("POST /emails/aliases/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasDetail(a, w, r) }))
	mux.Handle("DELETE /emails/aliases/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAliasDetail(a, w, r) }))
	mux.Handle("POST /emails/aliases/bulk", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		web.ServeBulkDispatch(a, mux, w, r, aliasesBulkActions(web.RequestTranslator(a, r)), aliasesBulkRoute)
	}))

	// API gets the same email_aliases gate as the page
	apiregistry.Handle(mux, a, "email_aliases", "GET /api/emails/aliases", func(w http.ResponseWriter, r *http.Request) { apiEmailAliasesList(a, w, r) })
	apiregistry.Handle(mux, a, "email_aliases", "POST /api/emails/aliases", func(w http.ResponseWriter, r *http.Request) { apiEmailAliasesCreate(a, w, r) })
	apiregistry.Handle(mux, a, "email_aliases", "GET /api/emails/aliases/{email...}", func(w http.ResponseWriter, r *http.Request) { apiEmailAliasDetailGet(a, w, r) })
	apiregistry.Handle(mux, a, "email_aliases", "POST /api/emails/aliases/{email...}", func(w http.ResponseWriter, r *http.Request) { apiEmailAliasDetailPost(a, w, r) })
	apiregistry.Handle(mux, a, "email_aliases", "DELETE /api/emails/aliases/{email...}", func(w http.ResponseWriter, r *http.Request) { apiEmailAliasDetailDelete(a, w, r) })
}

// RegisterDefault wires the default (catch-all) alias routes onto mux.
func RegisterDefault(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_default")(h)
	}

	mux.Handle("GET /emails/default/", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDefaultAlias(a, w, r) }))
	mux.Handle("POST /emails/default/", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDefaultAlias(a, w, r) }))
	mux.Handle("GET /emails/default/{domain}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDefaultAlias(a, w, r) }))
	mux.Handle("POST /emails/default/{domain}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDefaultAlias(a, w, r) }))

	// API gets the same email_default gate as the page
	apiregistry.Handle(mux, a, "email_default", "GET /api/emails/default/{domain}", func(w http.ResponseWriter, r *http.Request) { apiEmailDefaultGet(a, w, r) })
	apiregistry.Handle(mux, a, "email_default", "PUT /api/emails/default/{domain}", func(w http.ResponseWriter, r *http.Request) { apiEmailDefaultPut(a, w, r) })
}

// RegisterDeliverability wires the email deliverability routes onto mux.
func RegisterDeliverability(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_deliverability")(h)
	}

	mux.Handle("GET /emails/deliverability", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailsDeliverability(a, w, r) }))
	mux.Handle("GET /emails/deliverability/{domain}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailDeliverabilityDomain(a, w, r) }))
	mux.Handle("POST /emails/deliverability/{domain}/dkim", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleGenerateDKIM(a, w, r) }))

	// API gets the same email_deliverability gate as the page
	apiregistry.Handle(mux, a, "email_deliverability", "GET /api/emails/deliverability", func(w http.ResponseWriter, r *http.Request) { apiEmailDeliverabilityAll(a, w, r) })
	apiregistry.Handle(mux, a, "email_deliverability", "GET /api/emails/deliverability/{domain}", func(w http.ResponseWriter, r *http.Request) { apiEmailDeliverabilityDomain(a, w, r) })
	apiregistry.Handle(mux, a, "email_deliverability", "POST /api/emails/deliverability/{domain}/dkim", func(w http.ResponseWriter, r *http.Request) { handleGenerateDKIM(a, w, r) })
}

// RegisterExport wires the email export route onto mux.
func RegisterExport(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_export")(h)
	}

	mux.Handle("GET /emails/export", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleEmailExport(a, w, r) }))
}

// RegisterFilters wires the mail filter (Sieve) routes onto mux.
func RegisterFilters(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_filters")(h)
	}

	mux.Handle("GET /emails/filter", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFiltersForUser(a, w, r) }))
	mux.Handle("GET /emails/filter/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFilterForEmail(a, w, r) }))
	mux.Handle("GET /emails/filter/{email}/gui", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFilterGUI(a, w, r) }))
	mux.Handle("POST /emails/filter/{email}/gui", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFilterGUI(a, w, r) }))
	mux.Handle("GET /emails/filter/{email}/raw", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFilterRaw(a, w, r) }))
	mux.Handle("POST /emails/filter/{email}/raw", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFilterRaw(a, w, r) }))

	// API gets the same email_filters gate as the page
	apiregistry.Handle(mux, a, "email_filters", "GET /api/emails/filters/{email...}", func(w http.ResponseWriter, r *http.Request) { apiEmailFilterGet(a, w, r) })
	apiregistry.Handle(mux, a, "email_filters", "PUT /api/emails/filters/{email...}", func(w http.ResponseWriter, r *http.Request) { apiEmailFilterPut(a, w, r) })
}

// RegisterImport wires the email import routes onto mux.
func RegisterImport(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_import")(h)
	}

	mux.Handle("GET /emails/import", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleImportEmails(a, w, r) }))
	mux.Handle("POST /emails/import", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleImportEmails(a, w, r) }))
	mux.Handle("POST /emails/import/confirm", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleConfirmEmailImport(a, w, r) }))
}

// RegisterMigrate wires the IMAP migration (imapsync) routes onto mux.
func RegisterMigrate(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_migrate")(h)
	}

	mux.Handle("GET /emails/migrate", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleMigratePage(a, w, r) }))
	mux.Handle("POST /emails/migrate", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleMigrateStart(a, w, r) }))
	mux.Handle("POST /emails/migrate/test", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleMigrateTest(a, w, r) }))
	mux.Handle("POST /emails/migrate/cancel", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleMigrateCancel(a, w, r) }))
	mux.Handle("GET /emails/migrate/status", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleMigrateStatus(a, w, r) }))
	mux.Handle("GET /emails/migrate/log/{id}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleMigrateLog(a, w, r) }))
}

var webmailInitOnce sync.Once

// RegisterWebmail wires the webmail routes onto mux, and ensures the webmail master user exists once - only when "webmail" is an enabled module, since that's the only time this function is called at all
func RegisterWebmail(mux *http.ServeMux, a *appctx.App) {
	webmailInitOnce.Do(func() {
		defer func() {
			if r := recover(); r != nil {
				// never let a webmail setup failure abort the rest of RegisterAll
			}
		}()
		ensureMasterUser(context.Background())
	})

	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "webmail")(h)
	}

	mux.Handle("GET /webmail/{email}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleWebmailLogin(a, w, r) }))
	mux.Handle("GET /webmail/", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleWebmailLogin(a, w, r) }))
}
