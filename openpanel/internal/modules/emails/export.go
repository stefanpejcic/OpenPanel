package emails

import (
	"encoding/csv"
	"net/http"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
)

type exportRow struct{ Email, Quota string }

// exportRows reads the mailbox list lines, only keeps the picked addresses when there are any
func exportRows(lines, only []string) []exportRow {
	picked := map[string]bool{}
	for _, e := range only {
		picked[strings.ToLower(e)] = true
	}
	var rows []exportRow
	for _, line := range lines {
		parts := strings.Fields(line)
		if len(parts) < 2 || (len(picked) > 0 && !picked[strings.ToLower(parts[1])]) {
			continue
		}
		row := exportRow{Email: parts[1]}
		if len(parts) >= 6 {
			row.Quota = parts[5]
		}
		rows = append(rows, row)
	}
	return rows
}

// handleEmailExport streams the current user's mailboxes as a CSV download (email, password, quota columns; password is always blank), ?email= limits it to the ones ticked on the Emails page
func handleEmailExport(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	domains, _ := a.AllDomainsForUser(ctx, userID)
	userDomains := domainSet(domains)
	currentEmailsList := GetEmailList(ctx, a, userID, currentUsername, userDomains)

	rows := exportRows(currentEmailsList, r.URL.Query()["email"])

	w.Header().Set("Content-Type", "text/csv")
	w.Header().Set("Content-Disposition", `attachment; filename="mailboxes-`+currentUsername+`.csv"`)

	cw := csv.NewWriter(w)
	_ = cw.Write([]string{"email", "password", "quota"})
	for _, rrow := range rows {
		_ = cw.Write([]string{rrow.Email, "", rrow.Quota})
	}
	cw.Flush()

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "exported mailbox list ("+strconv.Itoa(len(rows))+" addresses)", ipAddress)
}
