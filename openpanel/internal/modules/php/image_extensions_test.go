package php

import "testing"

func TestParseImageExtensions(t *testing.T) {
	active, disabled, ok := parseImageExtensions("[PHP Modules]\nCore\nZend OPcache\ngd\n\n[Zend Modules]\n" + imageExtensionsMark + "\ndocker-php-ext-gd.ini\ndocker-php-ext-xdebug.ini.disabled\n")
	if !ok || !active["core"] || !active["gd"] || !active["zend opcache"] || active["[php modules]"] {
		t.Fatalf("active = %v, ok = %v", active, ok)
	}
	if len(disabled) != 1 || !disabled["xdebug"] {
		t.Fatalf("disabled = %v", disabled)
	}
	// cut off output or php not running must fall back to the container, not list everything as not installed
	for _, out := range []string{"", "[PHP Modules]\nCore\n", imageExtensionsMark + "\n"} {
		if _, _, ok := parseImageExtensions(out); ok {
			t.Errorf("%q must not be accepted", out)
		}
	}
}
