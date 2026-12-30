package appinstall

import (
	"context"
	"errors"
	"os"
	"slices"
	"strings"
	"sync"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/git"
)

// fakeRepo is path -> content, it remembers what was read
type fakeRepo struct {
	files map[string]string
	mu    sync.Mutex
	reads []string
}

func (f *fakeRepo) List(_ context.Context, dir string) ([]git.RepoEntry, error) {
	seen := map[string]bool{}
	var out []git.RepoEntry
	for path, body := range f.files {
		if dir != "" {
			if !strings.HasPrefix(path, dir+"/") {
				continue
			}
			path = strings.TrimPrefix(path, dir+"/")
		}
		name, _, nested := strings.Cut(path, "/")
		if seen[name] {
			continue
		}
		seen[name] = true
		e := git.RepoEntry{Name: name, Type: "file", Size: int64(len(body))}
		if nested {
			e.Type = "dir"
		}
		out = append(out, e)
	}
	return out, nil
}

func (f *fakeRepo) Read(_ context.Context, name string) ([]byte, error) {
	f.mu.Lock()
	f.reads = append(f.reads, name)
	f.mu.Unlock()
	if f.files[name] == "broken" {
		return nil, errors.New("no answer")
	}
	return []byte(f.files[name]), nil
}

func TestFetchForDetect(t *testing.T) {
	cases := []struct {
		name  string
		kind  Kind
		files map[string]string
		cmd   string
		reads []string
	}{
		{"node", NodeJS, map[string]string{"package.json": `{"scripts":{"start":"node x"}}`, "src/index.js": "", "huge.bin": "x"}, "npm start", []string{"package.json"}},
		{"flask", Python, map[string]string{"app.py": "from flask import Flask\napp = Flask(__name__)", "requirements.txt": "flask"}, "flask --app app:app", []string{"app.py", "requirements.txt"}},
		{"rails", Ruby, map[string]string{"Gemfile": "", "config/application.rb": "", "bin/rails": ""}, "rails server", nil},
		{"spring", Java, map[string]string{"pom.xml": "spring-boot"}, "spring-boot:run", []string{"pom.xml"}},
		{"dotnet", DotNet, map[string]string{"Shop.csproj": "<TargetFramework>net9.0</TargetFramework>"}, "dotnet out/Shop.dll", []string{"Shop.csproj"}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			src := &fakeRepo{files: c.files}
			dir, err := fetchForDetect(context.Background(), src)
			if err != nil {
				t.Fatal(err)
			}
			defer os.RemoveAll(dir)
			plan, err := detectForKind(dir, c.kind)
			if err != nil || !strings.Contains(plan.StartCmd, c.cmd) {
				t.Fatalf("plan %+v, err %v", plan, err)
			}
			slices.Sort(src.reads)
			if !slices.Equal(src.reads, c.reads) {
				t.Errorf("read %v, want %v", src.reads, c.reads)
			}
		})
	}

	t.Run("a file that can't be read", func(t *testing.T) {
		if dir, err := fetchForDetect(context.Background(), &fakeRepo{files: map[string]string{"package.json": "broken"}}); err == nil || dir != "" {
			t.Errorf("dir %q, err %v", dir, err)
		}
	})
	t.Run("names can't leave the temp folder", func(t *testing.T) {
		dir, err := fetchForDetect(context.Background(), &evilRepo{})
		if err != nil {
			t.Fatal(err)
		}
		defer os.RemoveAll(dir)
		if entries, _ := os.ReadDir(dir); len(entries) != 0 {
			t.Errorf("wrote %v", entries)
		}
	})
}

type evilRepo struct{ fakeRepo }

func (*evilRepo) List(context.Context, string) ([]git.RepoEntry, error) {
	return []git.RepoEntry{{Name: "../evil.csproj", Type: "file"}, {Name: "../../package.json", Type: "file"}}, nil
}
