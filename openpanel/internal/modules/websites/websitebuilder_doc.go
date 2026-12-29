package websites

import (
	"html"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var (
	builderBodyOpenRE  = regexp.MustCompile(`(?is)<body\b[^>]*>`)
	builderBodyCloseRE = regexp.MustCompile(`(?is)</body\s*>`)
	builderTitleRE     = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
)

// builderMeta is what the editor's SEO dialog edits, kept in index.html's head
type builderMeta struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	Image       string `json:"image"`
	Favicon     string `json:"favicon"`
	Lang        string `json:"lang"`
	NoIndex     bool   `json:"noindex"`
}

var (
	builderLangRE   = regexp.MustCompile(`^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$`)
	builderHTMLLang = regexp.MustCompile(`(?is)<html[^>]*\blang="([^"]*)"`)
)

func builderAttr(doc, tagRE string) string {
	m := regexp.MustCompile(`(?is)` + tagRE).FindStringSubmatch(doc)
	if m == nil {
		return ""
	}
	return strings.TrimSpace(html.UnescapeString(m[1]))
}

// builderReadMeta pulls the SEO fields back out of a saved index.html
func builderReadMeta(doc, fallbackTitle string) builderMeta {
	m := builderMeta{
		Description: builderAttr(doc, `<meta\s+name="description"\s+content="([^"]*)"`),
		Image:       builderAttr(doc, `<meta\s+property="og:image"\s+content="([^"]*)"`),
		Favicon:     builderAttr(doc, `<link\s+rel="icon"\s+href="([^"]*)"`),
		Lang:        builderAttr(doc, builderHTMLLang.String()),
		NoIndex:     strings.Contains(strings.ToLower(builderAttr(doc, `<meta\s+name="robots"\s+content="([^"]*)"`)), "noindex"),
	}
	if t := builderTitleRE.FindStringSubmatch(doc); t != nil {
		m.Title = strings.TrimSpace(html.UnescapeString(t[1]))
	}
	if m.Title == "" {
		m.Title = fallbackTitle
	}
	if m.Lang == "" {
		m.Lang = "en"
	}
	return m
}

// builderURL drops anything that isn't a plain web or relative link
func builderURL(u string) string {
	u = strings.TrimSpace(u)
	l := strings.ToLower(u)
	if strings.HasPrefix(l, "http://") || strings.HasPrefix(l, "https://") || strings.HasPrefix(l, "/") || (u != "" && !strings.Contains(l, ":")) {
		return u
	}
	return ""
}

func (m builderMeta) clean(fallbackTitle string) builderMeta {
	m.Title = strings.TrimSpace(m.Title)
	if m.Title == "" {
		m.Title = fallbackTitle
	}
	m.Description = strings.Join(strings.Fields(m.Description), " ")
	m.Image = builderURL(m.Image)
	m.Favicon = builderURL(m.Favicon)
	if !builderLangRE.MatchString(m.Lang) {
		m.Lang = "en"
	}
	return m
}

// builderBodyContent pulls what's inside <body> so the editor gets components, not a whole document
func builderBodyContent(doc string) string {
	open := builderBodyOpenRE.FindStringIndex(doc)
	if open == nil {
		return doc
	}
	rest := doc[open[1]:]
	// last </body>, older saves nested a second body inside
	closes := builderBodyCloseRE.FindAllStringIndex(rest, -1)
	if len(closes) == 0 {
		return rest
	}
	return rest[:closes[len(closes)-1][0]]
}

// builderDocument wraps the editor's body html into the published index.html
func builderDocument(body string, m builderMeta) string {
	body = strings.TrimSpace(body)
	if !strings.HasPrefix(strings.ToLower(body), "<body") {
		body = "<body>\n" + body + "\n</body>"
	}
	e := html.EscapeString
	var head strings.Builder
	head.WriteString("\t<meta charset=\"UTF-8\">\n\t<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n")
	head.WriteString("\t<title>" + e(m.Title) + "</title>\n")
	head.WriteString("\t<meta property=\"og:title\" content=\"" + e(m.Title) + "\">\n")
	if m.Description != "" {
		head.WriteString("\t<meta name=\"description\" content=\"" + e(m.Description) + "\">\n")
		head.WriteString("\t<meta property=\"og:description\" content=\"" + e(m.Description) + "\">\n")
	}
	if m.Image != "" {
		head.WriteString("\t<meta property=\"og:image\" content=\"" + e(m.Image) + "\">\n")
	}
	if m.Favicon != "" {
		head.WriteString("\t<link rel=\"icon\" href=\"" + e(m.Favicon) + "\">\n")
	}
	if m.NoIndex {
		head.WriteString("\t<meta name=\"robots\" content=\"noindex, nofollow\">\n")
	}
	// query string so browsers pick up new css right after a save
	v := strconv.FormatInt(time.Now().Unix(), 10)
	head.WriteString("\t<link rel=\"stylesheet\" href=\"tailwind.css?v=" + v + "\">\n")
	head.WriteString("\t<link rel=\"stylesheet\" href=\"style.css?v=" + v + "\">\n")
	return "<!DOCTYPE html>\n<html lang=\"" + e(m.Lang) + "\">\n<head>\n" + head.String() + "</head>\n" + body + "\n</html>\n"
}
