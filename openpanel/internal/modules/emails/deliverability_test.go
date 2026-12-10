package emails

import (
	"context"
	"errors"
	"testing"
)

const sampleDKIMTxt = "mail._domainkey\tIN\tTXT\t( \"v=DKIM1; h=sha256; k=rsa; \"\n\t  \"p=AAAA\"\n\t  \"BBBB\" )  ; ----- DKIM key mail for example.com\n"

func TestParseDKIMRecord(t *testing.T) {
	got, ok := parseDKIMRecord(sampleDKIMTxt)
	if !ok || got != "v=DKIM1; h=sha256; k=rsa; p=AAAABBBB" {
		t.Fatalf("parseDKIMRecord = %q, %v", got, ok)
	}
	if _, ok := parseDKIMRecord("no quotes here"); ok {
		t.Fatal("expected no record from a file without quoted chunks")
	}
}

func TestReadDKIMExpectedRecordFallsBackToMailserver(t *testing.T) {
	old := readMailserverDKIMFile
	t.Cleanup(func() { readMailserverDKIMFile = old })

	var asked string
	readMailserverDKIMFile = func(_ context.Context, domain string) ([]byte, error) {
		asked = domain
		return []byte(sampleDKIMTxt), nil
	}
	got, ok, _ := readDKIMExpectedRecord(context.Background(), "example.com")
	if !ok || got != "v=DKIM1; h=sha256; k=rsa; p=AAAABBBB" || asked != "example.com" {
		t.Fatalf("got %q, %v (asked %q)", got, ok, asked)
	}

	readMailserverDKIMFile = func(context.Context, string) ([]byte, error) { return nil, errors.New("no mailserver") }
	if _, ok, noKey := readDKIMExpectedRecord(context.Background(), "example.com"); ok || noKey {
		t.Fatal("an unreachable mail server must not look like a missing key")
	}
}

func TestReadDKIMExpectedRecordRejectsPaths(t *testing.T) {
	old := readMailserverDKIMFile
	t.Cleanup(func() { readMailserverDKIMFile = old })
	readMailserverDKIMFile = func(context.Context, string) ([]byte, error) {
		t.Fatal("mail server read for a bad domain")
		return nil, nil
	}
	for _, d := range []string{"", "../etc", "a/b", `a\b`, "x..y"} {
		if _, ok, _ := readDKIMExpectedRecord(context.Background(), d); ok {
			t.Fatalf("accepted %q", d)
		}
	}
}

func TestDKIMStatusFor(t *testing.T) {
	cases := []struct {
		cur   string
		curOK bool
		exp   string
		expOK bool
		want  string
	}{
		{"", false, "v=DKIM1; p=A", true, "missing"},
		{"", false, "", false, "missing"},
		{"v=DKIM1; p=A", true, "", false, "unverified"},
		{"v=DKIM1; p=A", true, "v=DKIM1; p=A ", true, "ok"},
		{"v=DKIM1; p=A", true, "v=DKIM1; p=B", true, "mismatch"},
	}
	for _, c := range cases {
		if got := dkimStatusFor(c.cur, c.curOK, c.exp, c.expOK); got != c.want {
			t.Errorf("dkimStatusFor(%q,%v,%q,%v) = %q, want %q", c.cur, c.curOK, c.exp, c.expOK, got, c.want)
		}
	}
}
