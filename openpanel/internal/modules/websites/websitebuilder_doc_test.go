package websites

import (
	"strings"
	"testing"
)

func TestBuilderBodyContent(t *testing.T) {
	// what the old editor saved: a nested body and the css inline
	old := "<!DOCTYPE html><html><head><link href=\"x\"></head><body>\n<body><h1>Hi</h1></body>\n<style>h1{color:red}</style>\n</body></html>"
	got := builderBodyContent(old)
	if !strings.Contains(got, "<h1>Hi</h1>") || !strings.Contains(got, "<style>h1{color:red}</style>") || strings.Contains(got, "<head>") {
		t.Fatalf("old format: %q", got)
	}
	if got := builderBodyContent("<p>bare</p>"); got != "<p>bare</p>" {
		t.Fatalf("no body: %q", got)
	}
}

func TestBuilderDocumentRoundTrip(t *testing.T) {
	m := builderMeta{Title: "a<b>", Description: "  shop \n for \"x\"  ", Image: "https://example.com/og.png", Favicon: "javascript:alert(1)", Lang: "sr-Latn", NoIndex: true}.clean("fallback")
	doc := builderDocument(`<body id="top"><p>x</p></body>`, m)
	if !strings.Contains(doc, `<title>a&lt;b&gt;</title>`) || !strings.Contains(doc, `href="tailwind.css?v=`) || strings.Contains(doc, "cdn.") || strings.Contains(doc, "javascript:") {
		t.Fatalf("doc: %s", doc)
	}
	if strings.Count(doc, "<body") != 1 {
		t.Fatalf("body wrapped twice: %s", doc)
	}
	got := builderReadMeta(doc, "fallback")
	want := builderMeta{Title: "a<b>", Description: `shop for "x"`, Image: "https://example.com/og.png", Lang: "sr-Latn", NoIndex: true}
	if got != want {
		t.Fatalf("meta round trip: %+v", got)
	}
	if got := strings.TrimSpace(builderBodyContent(builderDocument("<p>x</p>", builderMeta{Title: "t"}.clean("t")))); got != "<p>x</p>" {
		t.Fatalf("body round trip: %q", got)
	}
	if got := builderReadMeta("<p></p>", "fallback"); got.Title != "fallback" || got.Lang != "en" {
		t.Fatalf("defaults: %+v", got)
	}
	if bad := (builderMeta{Lang: `en" onload="x`}).clean("t"); bad.Lang != "en" {
		t.Fatalf("lang: %q", bad.Lang)
	}
}

func TestBuilderWireForms(t *testing.T) {
	in := `<form style="margin:0"><input name="email"/></form><form action="https://example.com/f"><input/></form>`
	on := builderWireForms(in, true)
	if !strings.Contains(on, `<form action="contact.php" method="post" style="margin:0">`+builderHoneypot) || !strings.Contains(on, `action="https://example.com/f"`) {
		t.Fatalf("on: %s", on)
	}
	if again := builderWireForms(on, true); again != on {
		t.Fatalf("not idempotent: %s", again)
	}
	if off := builderWireForms(on, false); off != in {
		t.Fatalf("off: %s", off)
	}
}

func TestBuilderFormValidate(t *testing.T) {
	if f, msg := (builderForm{}).validate(); msg != "" || f.enabled() {
		t.Fatal("empty recipient should just turn it off")
	}
	f, msg := builderForm{To: "you@example.com", Host: "mail.example.com", User: "site@example.com", Secure: "ssl"}.validate()
	if msg != "" || f.From != "site@example.com" || f.Port != 465 || f.Subject == "" {
		t.Fatalf("%q %+v", msg, f)
	}
	if _, msg := (builderForm{To: "you@example.com", Host: "bad host;rm", User: "a@example.com"}).validate(); msg == "" {
		t.Fatal("bad host accepted")
	}
	if _, msg := (builderForm{To: "x@example.com\r\nBcc: y@example.com", Host: "h", User: "a@example.com"}).validate(); msg == "" {
		t.Fatal("header injection accepted")
	}
	saved, ok := parseBuilderForm(builderForm{To: "you@example.com", Pass: "secret"}.file())
	if !ok || saved.Pass != "secret" || saved.forEditor().Pass != "" || !saved.forEditor().HasPass {
		t.Fatalf("%+v", saved)
	}
}
