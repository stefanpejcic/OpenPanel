package php

import "testing"

func TestParsePHPInfo(t *testing.T) {
	got := parsePHPInfo(`phpinfo()
PHP Version => 8.5.14

Additional .ini files parsed => /conf.d/apcu.ini,
/conf.d/zip.ini

This program makes use of the Zend Scripting Language Engine:
Zend Engine v4.5.14, Copyright (c) Zend Technologies

 _______________________________________________________________________


Configuration

bcmath

BCMath support => enabled

Directive => Local Value => Master Value
bcmath.scale => 2 => 0
auto_append_file => no value => no value

Additional Modules

Module Name

Environment

Variable => Value
EMPTY => 

PHP License
This program is free software
`)
	if len(got) != 4 {
		t.Fatalf("sections: %+v", got)
	}
	if got[0].Name != "PHP" || len(got[0].Rows) != 2 || got[0].Rows[1].Value != "/conf.d/apcu.ini, /conf.d/zip.ini" || len(got[0].Notes) != 2 {
		t.Errorf("first section: %+v", got[0])
	}
	b := got[1]
	if b.Name != "bcmath" || len(b.Rows) != 3 || b.Rows[0].HasMaster || !b.Rows[1].Changed() || b.Rows[2].Changed() {
		t.Errorf("bcmath: %+v", b)
	}
	if got[2].Name != "Environment" || got[2].Rows[0].Key != "EMPTY" || got[2].Rows[0].Value != "" {
		t.Errorf("environment: %+v", got[2])
	}
	if got[3].Name != "PHP License" || len(got[3].Notes) != 1 || got[3].Rows != nil {
		t.Errorf("license: %+v", got[3])
	}
	if s := parsePHPInfo(""); len(s) != 0 {
		t.Errorf("empty: %+v", s)
	}
}
