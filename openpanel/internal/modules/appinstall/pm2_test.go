package appinstall

import "testing"

func TestValidatePM2SettingsStartupFile(t *testing.T) {
	s := pm2Settings{Version: "22", Workdir: "/var/www/html/example.com", CPU: "1", RAM: "1", PIDs: "100", CustomCmd: "npm start"}
	if errs := validatePM2Settings(s); len(errs) != 0 {
		t.Errorf("empty startup file refused: %v", errs)
	}
	s.StartupFile = "index.js"
	if errs := validatePM2Settings(s); len(errs) != 1 {
		t.Errorf("startup file outside /var/www/html accepted: %v", errs)
	}
}
