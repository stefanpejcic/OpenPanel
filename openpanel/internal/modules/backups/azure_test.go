package backups

import "testing"

func TestAzureEndpointGetsTheAccountName(t *testing.T) {
	for endpoint, want := range map[string]string{
		"": "https://example.blob.core.windows.net/",
		"https://{{ .AccountName }}.blob.core.windows.net/": "https://example.blob.core.windows.net/",
		"https://storage.example.com/{{.AccountName}}":      "https://storage.example.com/example/",
	} {
		s := &azureStore{config: map[string]string{"AZURE_STORAGE_ACCOUNT_NAME": "example", "AZURE_STORAGE_PRIMARY_ACCOUNT_KEY": "a2V5", "AZURE_STORAGE_CONTAINER_NAME": "backups", "AZURE_STORAGE_ENDPOINT": endpoint}}
		c, _, err := s.client()
		if err != nil {
			t.Fatal(err)
		}
		if got := c.URL(); got != want && got+"/" != want {
			t.Errorf("%q: got %s, want %s", endpoint, got, want)
		}
	}
}
