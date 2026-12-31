package emails

import (
	"net/http"
	"net/url"
	"slices"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// maxQuota is the plan's max_email_quota, "0" or "" when there is none
func accountsBulkActions(t i18n.Translator, maxQuota string) []web.BulkAction {
	quotaHint := t.Get("0 = unlimited")
	if maxQuota != "" && maxQuota != "0" {
		quotaHint = t.Get("Maximum allowed: ") + maxQuota
	}
	return []web.BulkAction{
		{Key: "suspension", Label: t.Get("Suspend / Unsuspend"), Confirm: t.Get("For the selected accounts:"),
			Input: &web.BulkInput{Type: "select", Options: []web.BulkOption{
				{Value: "suspend_in", Label: t.Get("Suspend incoming")},
				{Value: "suspend_out", Label: t.Get("Suspend outgoing")},
				{Value: "unsuspend_in", Label: t.Get("Unsuspend incoming")},
				{Value: "unsuspend_out", Label: t.Get("Unsuspend outgoing")},
			}}},
		{Key: "quota", Label: t.Get("Change quota"), Confirm: t.Get("New mailbox size (GB) for the selected accounts:"),
			Input: &web.BulkInput{Type: "number", Min: "0", Step: "any", Placeholder: "GB", Hint: quotaHint}},
		{Key: "password", Label: t.Get("Change password"), Confirm: t.Get("Set this password for the selected accounts:"), Input: &web.BulkInput{Type: "password", Placeholder: t.Get("New password")}},
		{Key: "delete", Label: t.Get("Delete"), Confirm: t.Get("Delete the selected email accounts?"), Danger: true,
			Input: &web.BulkInput{Type: "checkbox", Default: "0", Placeholder: t.Get("Also permanently delete their stored emails")}},
	}
}

// withExportAction puts Export before Delete, the page turns it into a CSV download
func withExportAction(t i18n.Translator, actions []web.BulkAction) []web.BulkAction {
	export := web.BulkAction{Key: "export", Label: t.Get("Export"), Feature: "email_export", Client: true}
	return slices.Insert(actions, len(actions)-1, export)
}

func aliasesBulkActions(t i18n.Translator) []web.BulkAction {
	return []web.BulkAction{
		{Key: "add_target", Label: t.Get("Add destination"), Confirm: t.Get("Also deliver the selected aliases to:"), Input: &web.BulkInput{Type: "email", Placeholder: "name@example.com"}},
		{Key: "delete", Label: t.Get("Delete"), Confirm: t.Get("Delete the selected aliases?"), Danger: true},
	}
}

// accountsBulkRoute sends each account through the Manage page's POST (or DELETE) /emails/edit/{email}
func accountsBulkRoute(action, value, email string) (*web.BulkCall, web.BulkResult) {
	path := "/emails/edit/" + url.PathEscape(email)
	form := url.Values{}
	switch action {
	case "suspension":
		switch value {
		case "suspend_in":
			form.Set("incoming", "suspend")
		case "unsuspend_in":
			form.Set("incoming", "allow")
		case "suspend_out":
			form.Set("outgoing", "suspend")
		case "unsuspend_out":
			form.Set("outgoing", "allow")
		default:
			return web.Skip("Unknown bulk action.")
		}
	case "quota":
		form.Set("gb", value)
		form.Set("format", "G")
	case "password":
		form.Set("email_password", value)
	case "delete":
		return web.Call(web.BulkCall{Method: http.MethodDelete, Path: path, JSON: map[string]any{"delete_emails": value == "1"}})
	default:
		return web.Skip("Unknown bulk action.")
	}
	return web.Call(web.BulkCall{Method: http.MethodPost, Path: path, Form: form})
}

func aliasesBulkRoute(action, value, alias string) (*web.BulkCall, web.BulkResult) {
	path := "/emails/aliases/" + url.PathEscape(alias)
	switch action {
	case "add_target":
		return web.Call(web.BulkCall{Method: http.MethodPost, Path: path, Form: url.Values{"target": {value}}})
	case "delete":
		return web.Call(web.BulkCall{Method: http.MethodDelete, Path: path, JSON: map[string]any{"delete_all": true}})
	}
	return web.Skip("Unknown bulk action.")
}

func defaultBulkActions(t i18n.Translator) []web.BulkAction {
	return []web.BulkAction{
		{Key: "catchall", Label: t.Get("Set destination"), Confirm: t.Get("Deliver mail to unknown addresses at the selected domains to:"), Input: &web.BulkInput{Type: "email", Placeholder: "name@example.com"}},
		{Key: "remove", Label: t.Get("Remove catch-all"), Confirm: t.Get("Remove the catch-all for the selected domains? Emails to unknown addresses will be rejected."), Danger: true},
	}
}

func defaultBulkRoute(action, value, domain string) (*web.BulkCall, web.BulkResult) {
	form := url.Values{}
	switch action {
	case "catchall":
		form.Set("destination", value)
	case "remove":
		form.Set("destination", "")
	default:
		return web.Skip("Unknown bulk action.")
	}
	return web.Call(web.BulkCall{Method: http.MethodPost, Path: "/emails/default/" + url.PathEscape(domain), Form: form})
}
