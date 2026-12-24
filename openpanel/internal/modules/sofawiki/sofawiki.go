// Package sofawiki installs and manages SofaWiki, it has no database, releases, admin login or maintenance mode
package sofawiki

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

var cms = cmsapp.New(cmsapp.App{
	Install:       handleInstallStream,
	InstallFields: []string{"domain_id", "subdirectory", "admin_email"},
	CloneVersion:  func(*cmsapp.Clone) string { return "master" },
	CanClone:      true,
	APICloneForm:  apiCloneForm,
	Slug:          "sofawiki",
	Name:          "SofaWiki",
	DBMode:        cmsapp.DBNone,
})

func Register(mux *http.ServeMux, a *appctx.App)    { cms.Register(mux, a) }
func RegisterAPI(mux *http.ServeMux, a *appctx.App) { cms.RegisterAPI(mux, a) }
