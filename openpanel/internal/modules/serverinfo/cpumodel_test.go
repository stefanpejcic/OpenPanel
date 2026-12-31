package serverinfo

import "testing"

func TestCPUModel(t *testing.T) {
	x86 := "processor\t: 0\nmodel name\t: Intel Xeon Processor (Cascadelake)\n\nprocessor\t: 1\nmodel name\t: Intel Xeon Processor (Cascadelake)\n"
	if got := cpuModel(x86); got != "Intel Xeon Processor (Cascadelake)" {
		t.Errorf("x86 = %q", got)
	}
	arm := "processor\t: 0\nBogoMIPS\t: 48.00\nHardware\t: BCM2835\n"
	if got := cpuModel(arm); got != "BCM2835" {
		t.Errorf("arm = %q", got)
	}
	if got := cpuModel("flags: sse\n"); got != "" {
		t.Errorf("no model = %q", got)
	}
}

func TestWithPlanCores(t *testing.T) {
	for _, tc := range []struct{ model, cpu, want string }{
		{"Intel Xeon", "2", "Intel Xeon · 2 cores"},
		{"Intel Xeon", "1", "Intel Xeon · 1 core"},
		{"Intel Xeon", "0.5", "Intel Xeon · 0.5 cores"},
		{"Intel Xeon", "0", "Intel Xeon"},
		{"Intel Xeon", "", "Intel Xeon"},
		{"", "2", ""},
	} {
		if got := withPlanCores(tc.model, tc.cpu); got != tc.want {
			t.Errorf("withPlanCores(%q, %q) = %q, want %q", tc.model, tc.cpu, got, tc.want)
		}
	}
}
