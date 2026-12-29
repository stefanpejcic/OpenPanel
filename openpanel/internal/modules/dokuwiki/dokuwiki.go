// Package dokuwiki installs and manages DokuWiki, install.go writes its config files itself and deletes install.php
package dokuwiki

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

var cms = cmsapp.New(cmsapp.App{
	Install:        handleInstallStream,
	InstallFields:  []string{"domain_id", "subdirectory", "admin_email", "admin_user", "admin_password", "admin_full_name", "site_title"},
	CloneAfterCopy: cloneSetTitle,
	CloneVersion:   cloneVersion,
	Update:         handleDokuwikiUpdate,
	CanClone:       true,
	APICloneForm:   apiCloneForm,
	APIUpdate:      cmsapp.SiteQueryPost("dokuwiki", handleDokuwikiUpdate),
	Slug:           "dokuwiki",
	Name:           "DokuWiki",
	DBMode:         cmsapp.DBNone,
})

func Register(mux *http.ServeMux, a *appctx.App)    { cms.Register(mux, a) }
func RegisterAPI(mux *http.ServeMux, a *appctx.App) { cms.RegisterAPI(mux, a) }
