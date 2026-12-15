package websites

import (
	"encoding/json"
	"net/mail"
	"regexp"
	"strconv"
	"strings"
)

// builderForm is the contact form's mail setup, kept outside the site's docroot so the smtp password is never served
type builderForm struct {
	To       string `json:"to"`
	From     string `json:"from"`
	Subject  string `json:"subject"`
	Host     string `json:"host"`
	Port     int    `json:"port"`
	Secure   string `json:"secure"`
	User     string `json:"user"`
	Pass     string `json:"pass,omitempty"`
	NoVerify bool   `json:"noverify"`
	Thanks   string `json:"thanks"`
	HasPass  bool   `json:"haspass,omitempty"`
}

// the first line stops php from printing the file if someone points a browser at it
const builderFormGuard = "<?php exit; ?>\n"

var (
	builderHostRE   = regexp.MustCompile(`^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$`)
	builderFormRE   = regexp.MustCompile(`(?is)<form\b([^>]*)>(.*?)</form\s*>`)
	builderActionRE = regexp.MustCompile(`(?is)\saction\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)`)
	builderMethodRE = regexp.MustCompile(`(?is)\smethod\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)`)
	builderKeyRE    = regexp.MustCompile(`[^a-zA-Z0-9.-]+`)
)

// why validate refused the settings, the handler turns these into translated text
const (
	formErrRecipient = "recipient"
	formErrSender    = "sender"
	formErrHost      = "host"
	formErrLogin     = "login"
)

func (f builderForm) enabled() bool { return f.To != "" }

func validEmail(s string) bool {
	a, err := mail.ParseAddress(s)
	return err == nil && a.Address == s && !strings.ContainsAny(s, "<>\r\n")
}

// validate checks what the editor sent, an empty recipient turns the form off
func (f builderForm) validate() (builderForm, string) {
	oneLine := func(s string) string { return strings.Join(strings.Fields(s), " ") }
	f.To, f.From, f.Host, f.User = strings.TrimSpace(f.To), strings.TrimSpace(f.From), strings.TrimSpace(f.Host), strings.TrimSpace(f.User)
	f.Subject, f.Thanks = oneLine(f.Subject), oneLine(f.Thanks)
	if f.To == "" {
		return builderForm{}, ""
	}
	if !validEmail(f.To) {
		return f, formErrRecipient
	}
	if f.From == "" {
		f.From = f.User
	}
	if !validEmail(f.From) {
		return f, formErrSender
	}
	if !builderHostRE.MatchString(f.Host) {
		return f, formErrHost
	}
	switch f.Secure {
	case "ssl", "tls", "none":
	default:
		f.Secure = "tls"
	}
	if f.Port <= 0 || f.Port > 65535 {
		f.Port = map[string]int{"ssl": 465, "tls": 587, "none": 25}[f.Secure]
	}
	if strings.ContainsAny(f.User+f.Pass, "\r\n") {
		return f, formErrLogin
	}
	if f.Subject == "" {
		f.Subject = "New message from your website"
	}
	if f.Thanks == "" {
		f.Thanks = "Thank you, your message has been sent."
	}
	return f, ""
}

func builderFormKey(site string) string {
	return strings.Trim(builderKeyRE.ReplaceAllString(site, "_"), "_")
}

func parseBuilderForm(data []byte) (builderForm, bool) {
	var f builderForm
	if err := json.Unmarshal([]byte(strings.TrimPrefix(string(data), builderFormGuard)), &f); err != nil {
		return builderForm{}, false
	}
	return f, true
}

func (f builderForm) file() []byte {
	f.HasPass = false
	b, _ := json.MarshalIndent(f, "", "  ")
	return []byte(builderFormGuard + string(b) + "\n")
}

// forEditor leaves the password out, the editor only learns whether one is set
func (f builderForm) forEditor() builderForm {
	f.HasPass = f.Pass != ""
	f.Pass = ""
	return f
}

// builderWireForms points forms that have no action of their own at contact.php and adds a honeypot field, or undoes that when the form is off
func builderWireForms(body string, on bool) string {
	return builderFormRE.ReplaceAllStringFunc(body, func(form string) string {
		m := builderFormRE.FindStringSubmatch(form)
		attrs, inner := m[1], m[2]
		action := ""
		if a := builderActionRE.FindStringSubmatch(attrs); a != nil {
			action = strings.TrimSpace(strings.Trim(a[1], `"'`))
		}
		if action != "" && action != "contact.php" {
			return form
		}
		attrs = builderActionRE.ReplaceAllString(attrs, "")
		attrs = builderMethodRE.ReplaceAllString(attrs, "")
		inner = strings.ReplaceAll(inner, builderHoneypot, "")
		if !on {
			return "<form" + attrs + ">" + inner + "</form>"
		}
		return `<form action="contact.php" method="post"` + attrs + ">" + builderHoneypot + inner + "</form>"
	})
}

const builderHoneypot = `<input type="text" name="_hp" value="" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0"/>`

// builderContactPHP is the form handler written next to index.html, it talks smtp itself since php's mail() has no sendmail in these containers
func builderContactPHP(configPath string) string {
	return strings.ReplaceAll(contactPHPTemplate, "__CONFIG__", strconv.Quote(configPath))
}

const contactPHPTemplate = `<?php
// written by the OpenPanel website builder on every save, edit the contact form in the builder instead
$path = __CONFIG__;
$raw = @file_get_contents($path);
$cfg = $raw === false ? null : json_decode(preg_replace('/^<\?php exit; \?>\n/', '', $raw), true);

function page($title, $text) {
    header('Content-Type: text/html; charset=UTF-8');
    $t = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
    $m = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
    echo "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"><meta name=\"robots\" content=\"noindex\"><title>$t</title><link rel=\"stylesheet\" href=\"tailwind.css\"></head>";
    echo "<body style=\"font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;\"><div style=\"max-width:32rem;text-align:center\"><h1 style=\"font-size:1.5rem;margin:0 0 12px\">$t</h1><p style=\"color:#4b5563;margin:0 0 24px\">$m</p><a href=\"./\" style=\"color:#4f46e5\">&larr; Back to the website</a></div></body></html>";
    exit;
}

function cut($s, $n) { return function_exists('mb_substr') ? mb_substr($s, 0, $n) : substr($s, 0, $n); }

function oneline($s) { return trim(preg_replace('/[\r\n]+/', ' ', (string)$s)); }

function smtp_send($c, $subject, $body, $replyTo) {
    $verify = empty($c['noverify']);
    $ctx = stream_context_create(array('ssl' => array('verify_peer' => $verify, 'verify_peer_name' => $verify, 'peer_name' => $c['host'], 'SNI_enabled' => true)));
    $remote = ($c['secure'] === 'ssl' ? 'ssl://' : 'tcp://') . $c['host'] . ':' . (int)$c['port'];
    $fp = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) return 'connect to ' . $remote . ' failed: ' . $errstr;
    stream_set_timeout($fp, 20);
    $cmd = function ($line, $expect) use ($fp) {
        if ($line !== null) fwrite($fp, $line . "\r\n");
        $resp = '';
        while (($l = fgets($fp, 1024)) !== false) {
            $resp .= $l;
            if (strlen($l) < 4 || $l[3] === ' ') break;
        }
        if (!in_array((int)substr($resp, 0, 3), (array)$expect, true)) throw new Exception(trim($resp) === '' ? 'no reply from server' : trim($resp));
        return $resp;
    };
    try {
        $cmd(null, 220);
        $ehlo = 'EHLO ' . preg_replace('/[^a-zA-Z0-9.-]/', '', isset($_SERVER['SERVER_NAME']) ? $_SERVER['SERVER_NAME'] : 'localhost');
        $cmd($ehlo, 250);
        if ($c['secure'] === 'tls') {
            $cmd('STARTTLS', 220);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new Exception('STARTTLS handshake failed');
            $cmd($ehlo, 250);
        }
        if ($c['user'] !== '') {
            $cmd('AUTH LOGIN', 334);
            $cmd(base64_encode($c['user']), 334);
            $cmd(base64_encode($c['pass']), 235);
        }
        $cmd('MAIL FROM:<' . $c['from'] . '>', 250);
        $cmd('RCPT TO:<' . $c['to'] . '>', array(250, 251));
        $cmd('DATA', 354);
        $site = oneline(isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : 'website');
        $h = array(
            'Date: ' . date('r'),
            'From: =?UTF-8?B?' . base64_encode($site) . '?= <' . $c['from'] . '>',
            'To: <' . $c['to'] . '>',
            'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . preg_replace('/^.*@/', '', $c['from']) . '>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        );
        if ($replyTo !== '') $h[] = 'Reply-To: <' . $replyTo . '>';
        $cmd(implode("\r\n", $h) . "\r\n\r\n" . rtrim(chunk_split(base64_encode($body), 76, "\r\n")) . "\r\n.", 250);
        try { $cmd('QUIT', 221); } catch (Exception $e) {}
    } catch (Exception $e) {
        fclose($fp);
        return $e->getMessage();
    }
    fclose($fp);
    return '';
}

if (!is_array($cfg) || empty($cfg['to'])) page('Form not set up', 'This form is not connected to an email address yet.');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Location: ./'); exit; }
$thanks = $cfg['thanks'] !== '' ? $cfg['thanks'] : 'Thank you, your message has been sent.';
// bots fill every field, people never see this one
if (!empty($_POST['_hp'])) page('Thank you', $thanks);

// at most 5 messages per visitor every 10 minutes
$ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '';
$rl = sys_get_temp_dir() . '/opwb_' . md5($ip . '|' . $path);
$hits = array_filter(array_map('intval', @file($rl) ?: array()), function ($t) { return $t > time() - 600; });
if (count($hits) >= 5) page('Please wait', 'Too many messages were sent from your connection. Try again in a few minutes.');
$hits[] = time();
@file_put_contents($rl, implode("\n", $hits));

$lines = array();
$replyTo = '';
$n = 0;
foreach ($_POST as $k => $v) {
    if ($k === '_hp' || is_array($v) || ++$n > 30) continue;
    $v = cut((string)$v, 5000);
    if ($replyTo === '' && stripos($k, 'mail') !== false && filter_var(trim($v), FILTER_VALIDATE_EMAIL)) $replyTo = oneline($v);
    $lines[] = ucfirst(str_replace(array('-', '_'), ' ', oneline(cut($k, 60)))) . ":\n" . $v . "\n";
}
if (!$lines) page('Nothing to send', 'The form was empty.');
$body = implode("\n", $lines) . "\n--\nSent from the contact form on " . oneline(isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '') . ' by ' . $ip . "\n";

$err = smtp_send($cfg, oneline($cfg['subject']), $body, $replyTo);
if ($err !== '') {
    error_log('website builder contact form: ' . $err);
    page('Message not sent', 'Something went wrong while sending your message. Please try again later.');
}
page('Thank you', $thanks);
`
