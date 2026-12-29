package joomla

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/githubapi"
)

// latestJoomlaVersion asks GitHub for the latest stable tag, used when the form's version is empty
func latestJoomlaVersion(ctx context.Context) (string, error) {
	body, err := githubapi.Get(ctx, "https://api.github.com/repos/joomla/joomla-cms/releases/latest", 10*time.Second)
	if err != nil {
		return "", err
	}

	var release struct {
		TagName string `json:"tag_name"`
	}
	if decodeErr := json.Unmarshal(body, &release); decodeErr != nil {
		return "", decodeErr
	}
	if release.TagName == "" {
		return "", errors.New("GitHub returned no Joomla release")
	}
	return release.TagName, nil
}
