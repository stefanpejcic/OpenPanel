package git

import "testing"

func TestFreeRepoName(t *testing.T) {
	repos := []Repo{{Name: "shop"}, {Name: "shop-2"}}
	if got := freeRepoName(repos, "shop"); got != "shop-3" {
		t.Errorf("got %q", got)
	}
	if got := freeRepoName(repos, "blog"); got != "blog" {
		t.Errorf("got %q", got)
	}
}
