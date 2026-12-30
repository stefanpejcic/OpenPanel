package autoinstaller

import (
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/dockertemplates"
)

const (
	catWebsites = "Websites"
	catShops    = "Shops"
	catForums   = "Forums & wikis"
	catTools    = "Files & tools"
	catCode     = "Code"
	catAI       = "AI"
	catDocker   = "Docker"
)

var categories = []string{catWebsites, catShops, catForums, catTools, catCode, catAI, catDocker}

// app is one card, Module is the feature it needs and Count its key in the site counts
type app struct {
	ID, Module, Href, Name, Desc, Category, Keywords, Count string
}

// apps are in the order they're shown, the first two the user has are the big cards
var apps = []app{
	{"wordpress", "wordpress", "/wordpress/install", "WordPress", "Blogs, company sites and shops", catWebsites, "cms shop woocommerce", "wordpress"},
	{"website-builder", "website_builder", "/website-builder/install", "Website builder", "Drag and drop pages, no code", catWebsites, "html landing page", "sitebuilder"},
	{"joomla", "joomla", "/joomla/install", "Joomla", "Sites with many sections and authors", catWebsites, "cms portal", "joomla"},
	{"drupal", "drupal", "/drupal/install", "Drupal", "Large, structured content sites", catWebsites, "cms", "drupal"},
	{"prestashop", "prestashop", "/prestashop/install", "PrestaShop", "Online shop", catShops, "store e-commerce ecommerce", "prestashop"},
	{"opencart", "opencart", "/opencart/install", "OpenCart", "Simple online shop", catShops, "store e-commerce ecommerce", "opencart"},
	{"phpbb", "phpbb", "/phpbb/install", "phpBB", "Classic forum", catForums, "board community", "phpbb"},
	{"flarum", "flarum", "/flarum/install", "Flarum", "Modern, simple forum", catForums, "board community", "flarum"},
	{"mediawiki", "mediawiki", "/mediawiki/install", "MediaWiki", "The wiki behind Wikipedia", catForums, "docs", "mediawiki"},
	{"dokuwiki", "dokuwiki", "/dokuwiki/install", "DokuWiki", "Small wiki, no database", catForums, "docs", "dokuwiki"},
	{"sofawiki", "sofawiki", "/sofawiki/install", "SofaWiki", "Small wiki in PHP, no database", catForums, "docs", "sofawiki"},
	{"nextcloud", "nextcloud", "/nextcloud/install", "Nextcloud", "Your own file storage and calendar", catTools, "cloud drive sync", "nextcloud"},
	{"matomo", "matomo", "/matomo/install", "Matomo", "Visitor statistics you own", catTools, "analytics marketing", "matomo"},
	{"moodle", "moodle", "/moodle/install", "Moodle", "Online courses", catTools, "education school lms", "moodle"},
	{"ojs", "ojs", "/ojs/install", "Open Journal Systems (OJS)", "Journals and peer review", catTools, "education publishing", "ojs"},
	{"tinyphotogallery", "tinyphotogallery", "/tinyphotogallery/install", "TinyPhotoGallery", "One page photo gallery", catTools, "images", "tinyphotogallery"},
	{"tinyfilemanager", "tinyfilemanager", "/tinyfilemanager/install", "TinyFileManager", "File manager in one PHP file", catTools, "files", "tinyfilemanager"},
	{"nodejs", "nodejs", "/nodejs/install", "Node.js", "Express, Next.js and other apps", catCode, "nodejs javascript react api", "node"},
	{"python", "python", "/python/install", "Python", "Django, Flask and FastAPI apps", catCode, "api", "python"},
	{"php", "php", "/php/install", "PHP", "Laravel, Symfony and Composer projects", catCode, "framework", "php"},
	{"ruby", "ruby", "/ruby/install", "Ruby", "Rails and other Ruby apps", catCode, "", "ruby"},
	{"java", "java", "/java/install", "Java", "Spring Boot and other JAR apps", catCode, "", "java"},
	{"dotnet", "dotnet", "/dotnet/install", ".NET", "ASP.NET Core apps", catCode, "dotnet csharp", "dotnet"},
	{"containers", "docker", "/containers/new", "Docker image", "Run any image from a registry", catDocker, "container", ""},
}

// SiteModules are the features that let a plan have websites, a plain container isn't one
func SiteModules() []string {
	var out []string
	for _, ap := range apps {
		if ap.Category != catDocker {
			out = append(out, ap.Module)
		}
	}
	return out
}

// SiteApp is one app that makes a website, Sites is how many of them the user has
type SiteApp struct {
	ID, Name, Href string
	Sites          int
}

// SiteApps are the ones in the plan, in the order of this page, types are the types of the user's sites
func SiteApps(allowed map[string]bool, types []string) []SiteApp {
	counts := map[string]int{}
	for _, t := range types {
		countSite(counts, t)
	}
	var out []SiteApp
	for _, ap := range apps {
		if ap.Category != catDocker && allowed[ap.Module] {
			out = append(out, SiteApp{ap.ID, ap.Name, ap.Href, counts[ap.Count]})
		}
	}
	return out
}

// templateCategory puts the AI templates under their own filter, all others are under Docker
func templateCategory(t dockertemplates.Template) string {
	if strings.EqualFold(t.Category, "AI") {
		return catAI
	}
	return catDocker
}

type categoryCount struct {
	Name  string
	Count int
}

// TemplateCat is templateCategory for the page
func (d AutoinstallerPageData) TemplateCat(t dockertemplates.Template) string {
	return templateCategory(t)
}

// setApps splits the apps into the ones the user can install and the ones the plan doesn't have
func (d *AutoinstallerPageData) setApps() {
	counts := map[string]int{}
	var upsell, disabled []string
	for _, ap := range apps {
		switch {
		case d.UserAllowed[ap.Module]:
			d.Apps = append(d.Apps, ap)
			counts[ap.Category]++
		case d.UpsellAllowed[ap.Module]:
			upsell = append(upsell, ap.Name)
		default:
			disabled = append(disabled, ap.Name)
		}
	}
	for _, t := range d.DockerTemplates {
		counts[templateCategory(t)]++
	}
	for _, c := range categories {
		if counts[c] > 0 {
			d.Categories = append(d.Categories, categoryCount{c, counts[c]})
			d.Total += counts[c]
		}
	}
	d.Featured = d.Apps[:min(2, len(d.Apps))]
	d.LockedCount = len(upsell) + len(disabled)
	d.UpsellApps, d.DisabledApps = strings.Join(upsell, ", "), strings.Join(disabled, ", ")
}
