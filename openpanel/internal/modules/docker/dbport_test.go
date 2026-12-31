package docker

import "testing"

func TestDatabasePortEnv(t *testing.T) {
	for _, c := range []struct {
		db, container string
		on            bool
		port, publish string
	}{
		{"MYSQL", "3306", true, "32770:3306", "${MYSQL_PORT}"},
		{"MYSQL", "3306", false, "127.0.0.1:32770:3306", ""},
		{"POSTGRES", "5432", true, "32770:5432", "${POSTGRES_PORT}"},
		{"POSTGRES", "5432", false, "127.0.0.1:32770:5432", ""},
	} {
		if port, publish := databasePortEnv(c.db, c.container, "32770", c.on); port != c.port || publish != c.publish {
			t.Errorf("%s on=%v: %q %q", c.db, c.on, port, publish)
		}
	}
}
