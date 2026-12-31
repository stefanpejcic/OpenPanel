package backups

import (
	"context"
	"errors"
	"io"
	"net/http"
	"regexp"

	"github.com/Azure/azure-sdk-for-go/sdk/storage/azblob"
)

var azureAccountRe = regexp.MustCompile(`\{\{\s*\.AccountName\s*\}\}`)

// azureStore is the remoteStore implementation for the "azure" backup.env section (Azure Blob Storage).
type azureStore struct {
	config map[string]string
}

func (s *azureStore) clientOptions() *azblob.ClientOptions {
	opts := &azblob.ClientOptions{}
	opts.Transport = &http.Client{Transport: remoteTransport(s.config, false)}
	return opts
}

func (s *azureStore) client() (*azblob.Client, string, error) {
	container := s.config["AZURE_STORAGE_CONTAINER_NAME"]
	if container == "" {
		return nil, "", errors.New("AZURE_STORAGE_CONTAINER_NAME is not configured")
	}

	if connStr := s.config["AZURE_STORAGE_CONNECTION_STRING"]; connStr != "" {
		c, err := azblob.NewClientFromConnectionString(connStr, s.clientOptions())
		if err != nil {
			return nil, "", err
		}
		return c, container, nil
	}

	account := s.config["AZURE_STORAGE_ACCOUNT_NAME"]
	key := s.config["AZURE_STORAGE_PRIMARY_ACCOUNT_KEY"]
	if account == "" || key == "" {
		return nil, "", errors.New("AZURE_STORAGE_ACCOUNT_NAME/AZURE_STORAGE_PRIMARY_ACCOUNT_KEY (or AZURE_STORAGE_CONNECTION_STRING) are not configured")
	}

	cred, err := azblob.NewSharedKeyCredential(account, key)
	if err != nil {
		return nil, "", err
	}

	// the backup tool fills in the account name by itself, the default address in backup.env has it
	serviceURL := azureAccountRe.ReplaceAllLiteralString(s.config["AZURE_STORAGE_ENDPOINT"], account)
	if serviceURL == "" {
		serviceURL = "https://" + account + ".blob.core.windows.net/"
	}

	c, err := azblob.NewClientWithSharedKeyCredential(serviceURL, cred, s.clientOptions())
	if err != nil {
		return nil, "", err
	}
	return c, container, nil
}

func (s *azureStore) List(ctx context.Context) ([]remoteFile, error) {
	client, container, err := s.client()
	if err != nil {
		return nil, err
	}

	var files []remoteFile
	pager := client.NewListBlobsFlatPager(container, nil)
	for pager.More() {
		page, err := pager.NextPage(ctx)
		if err != nil {
			return nil, err
		}
		if page.Segment == nil {
			continue
		}
		for _, item := range page.Segment.BlobItems {
			if item.Name == nil {
				continue
			}
			f := remoteFile{Name: *item.Name}
			if item.Properties != nil && item.Properties.ContentLength != nil {
				f.Size = *item.Properties.ContentLength
			}
			files = append(files, f)
		}
	}
	return files, nil
}

func (s *azureStore) Open(ctx context.Context, filename string) (io.ReadCloser, error) {
	client, container, err := s.client()
	if err != nil {
		return nil, err
	}
	resp, err := client.DownloadStream(ctx, container, filename, nil)
	if err != nil {
		return nil, err
	}
	return resp.Body, nil
}
