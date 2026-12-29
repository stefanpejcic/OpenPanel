// Package tinyphotogallery installs and manages TinyPhotoGallery, one PHP file and a photos/ folder
package tinyphotogallery

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

var cms = cmsapp.New(cmsapp.App{
	Install:       handleInstallStream,
	InstallFields: []string{"domain_id", "subdirectory"},
	Slug:          "tinyphotogallery",
	Name:          "TinyPhotoGallery",
	DBMode:        cmsapp.DBNone,
})

func Register(mux *http.ServeMux, a *appctx.App)    { cms.Register(mux, a) }
func RegisterAPI(mux *http.ServeMux, a *appctx.App) { cms.RegisterAPI(mux, a) }
