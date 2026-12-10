package backups

import (
	"context"
	"errors"
	"io"
	"strings"
	"testing"
	"testing/iotest"
)

func filterDump(t *testing.T, dump string, roles ...string) (string, int) {
	t.Helper()
	have := map[string]bool{"postgres": true}
	for _, r := range roles {
		have[r] = true
	}
	f := newPgRoleFilter(strings.NewReader(dump), func(role string) bool { return have[role] })
	out, err := io.ReadAll(f)
	if err != nil {
		t.Fatal(err)
	}
	return string(out), f.skipped
}

func TestPgRoleFilterDropsStatementsForMissingRoles(t *testing.T) {
	dump := `SET statement_timeout = 0;
CREATE TABLE public.posts (id integer, body text);
ALTER TABLE public.posts OWNER TO olduser;
ALTER FUNCTION public.f(integer, text) OWNER TO "Old ""User";
ALTER SCHEMA app OWNER TO olduser;
GRANT SELECT ON TABLE public.posts TO reader;
GRANT ALL ON TABLE public.posts TO olduser WITH GRANT OPTION;
REVOKE ALL ON SCHEMA public FROM olduser;
ALTER DEFAULT PRIVILEGES FOR ROLE olduser IN SCHEMA public GRANT SELECT ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON TABLES TO reader;
REVOKE USAGE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO PUBLIC;
ALTER TABLE public.posts OWNER TO postgres;
ALTER TABLE ONLY public.posts ADD CONSTRAINT posts_pkey PRIMARY KEY (id);
`
	want := `SET statement_timeout = 0;
CREATE TABLE public.posts (id integer, body text);
REVOKE USAGE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO PUBLIC;
ALTER TABLE public.posts OWNER TO postgres;
ALTER TABLE ONLY public.posts ADD CONSTRAINT posts_pkey PRIMARY KEY (id);
`
	got, skipped := filterDump(t, dump)
	if got != want {
		t.Errorf("filtered dump:\n%s\nwant:\n%s", got, want)
	}
	if skipped != 8 {
		t.Errorf("skipped %d statements, want 8", skipped)
	}
}

func TestPgRoleFilterKeepsStatementsForRolesOnTheServer(t *testing.T) {
	dump := `ALTER TABLE public.posts OWNER TO appuser;
GRANT SELECT ON TABLE public.posts TO "Read Only";
ALTER DEFAULT PRIVILEGES FOR ROLE appuser IN SCHEMA public REVOKE ALL ON TABLES FROM "Read Only";
`
	got, skipped := filterDump(t, dump, "appuser", "Read Only")
	if got != dump || skipped != 0 {
		t.Errorf("a dump for roles the server has changed (%d skipped):\n%s", skipped, got)
	}
}

// rows, function bodies and strings that only look like owner statements are data, not statements
func TestPgRoleFilterLeavesDataAlone(t *testing.T) {
	dump := `\restrict abc
CREATE FUNCTION public.fix() RETURNS void
    LANGUAGE plpgsql
    AS $_$
BEGIN
ALTER TABLE public.posts OWNER TO olduser;
EXECUTE $q$
GRANT ALL ON TABLE public.posts TO olduser;
$q$;
END;
$_$;
INSERT INTO public.notes VALUES (1, 'first line
GRANT ALL ON TABLE public.posts TO olduser;
it''s still the string');
INSERT INTO public.notes VALUES (2, E'escaped \' quote
ALTER TABLE x OWNER TO olduser;
');
/* a comment
ALTER TABLE public.posts OWNER TO olduser;
*/
-- ALTER TABLE public.posts OWNER TO olduser;
COMMENT ON TABLE public."odd;name" IS 'x';
COPY public.posts (id, body) FROM stdin;
1	hello
ALTER TABLE public.posts OWNER TO olduser;
GRANT ALL ON TABLE public.posts TO olduser;
2	it's a 'quote and a $tag$
\.
COPY public.empty (id) FROM stdin;
\.
SELECT pg_catalog.setval('public.posts_id_seq', 2, true);
\unrestrict abc
`
	got, skipped := filterDump(t, dump)
	if got != dump || skipped != 0 {
		t.Errorf("data was changed (%d skipped):\n%s", skipped, got)
	}

	// and the lexer is back at statement level after all of it
	got, skipped = filterDump(t, dump+"ALTER TABLE public.posts OWNER TO olduser;\n")
	if got != dump || skipped != 1 {
		t.Errorf("statement after the data wasn't dropped (%d skipped)", skipped)
	}
}

func TestPgRoleFilterLongLinesAndSmallReads(t *testing.T) {
	long := strings.Repeat("x'$\\", 60<<10)
	dump := "COPY public.big (body) FROM stdin;\n" + long + "\n\\.\n" +
		"INSERT INTO public.big VALUES ('" + strings.Repeat("y", 200<<10) + "');\n" +
		"ALTER TABLE public.big OWNER TO olduser;\n" +
		"SELECT 1;"
	want := strings.Replace(dump, "ALTER TABLE public.big OWNER TO olduser;\n", "", 1)

	f := newPgRoleFilter(iotest.OneByteReader(strings.NewReader(dump)), func(role string) bool { return false })
	out, err := io.ReadAll(iotest.OneByteReader(f))
	if err != nil {
		t.Fatal(err)
	}
	if string(out) != want {
		t.Errorf("long lines came out changed, %d bytes for %d", len(out), len(want))
	}
}

func TestPgRoleFilterPassesReadErrors(t *testing.T) {
	boom := errors.New("connection reset")
	f := newPgRoleFilter(io.MultiReader(strings.NewReader("SELECT 1;\nSELECT"), iotest.ErrReader(boom)), func(string) bool { return true })
	out, err := io.ReadAll(f)
	if !errors.Is(err, boom) || string(out) != "SELECT 1;\nSELECT" {
		t.Errorf("got %q, %v", out, err)
	}
}

func TestRestoreWithoutCopyIsTheDefault(t *testing.T) {
	db := &fakeDB{exists: true, content: "old", failWith: map[string]error{"broken": errors.New("ERROR 1064 near line 3")}}
	useFakeDB(t, db)

	if err := restoreDumpWith(context.Background(), "u", "mysql", "shop", strings.NewReader("new"), false); err != nil {
		t.Fatal(err)
	}
	if db.saves != 0 || db.content != "new" {
		t.Errorf("saves=%d content=%q, want no copy and the new content", db.saves, db.content)
	}

	err := restoreDumpWith(context.Background(), "u", "mysql", "shop", strings.NewReader("broken"), false)
	if err == nil || !strings.Contains(err.Error(), "ERROR 1064") || !strings.Contains(err.Error(), "left incomplete") {
		t.Errorf("error should carry the client's message and say the database is incomplete, got %v", err)
	}
	if db.saves != 0 || len(db.replaces) != 2 {
		t.Errorf("saves=%d replaces=%d, nothing should be copied or put back without the opt-in", db.saves, len(db.replaces))
	}

	db.failWith["locked"] = &dropError{errors.New("database is being accessed by other users")}
	err = restoreDumpWith(context.Background(), "u", "mysql", "shop", strings.NewReader("locked"), false)
	if err == nil || !strings.Contains(err.Error(), "nothing was changed") {
		t.Errorf("a failed drop should say nothing was changed, got %v", err)
	}
}

func TestRestoreWithCopyPutsTheDatabaseBack(t *testing.T) {
	db := &fakeDB{exists: true, content: "old", failWith: map[string]error{"broken": errors.New("ERROR 1064 near line 3")}}
	useFakeDB(t, db)

	p := newRestoreProgress(0)
	err := restoreDumpWith(withProgress(context.Background(), p), "u", "mysql", "shop", strings.NewReader("broken"), true)
	if err == nil || !strings.Contains(err.Error(), "put back") || db.content != "old" || db.saves != 1 {
		t.Errorf("err=%v content=%q saves=%d, want the old database back", err, db.content, db.saves)
	}
	var steps []string
	for _, st := range p.view().Steps {
		steps = append(steps, st.Step)
	}
	if got := strings.Join(steps, ","); got != "db_copy,database" {
		t.Errorf("steps %q, want the copy shown as its own step", got)
	}
}

func TestKeepDBCopyFormValue(t *testing.T) {
	for v, want := range map[string]bool{"": false, "0": false, "false": false, "1": true, "true": true, "on": true} {
		form := map[string][]string{"keep_db_copy": {v}}
		if keepDBCopy(form) != want {
			t.Errorf("keep_db_copy=%q: got %v", v, !want)
		}
	}
}
