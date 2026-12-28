---
sidebar_label: "PHP mail() and SMTP"
description: "Why PHP mail() returns false with 'sendmail: not found' on OpenPanel, and how to send email from WordPress, Laravel and other PHP websites through SMTP."
---

# PHP mail() Doesn't Work: Send Email from Websites Through SMTP

PHP's native `mail()` function is not supported on OpenPanel. It returns `false`, with this error in the log:

```
sh: 1: /usr/sbin/sendmail: not found
```

Websites have to send email through **SMTP with a mailbox login** instead.

## Why

On Linux, `mail()` doesn't use SMTP. It passes the message to a `sendmail` program on the same system, and the `openpanel/php-fpm` images don't include one. This applies to all PHP versions. The `sendmail_path` value shown in `phpinfo()` is only PHP's default, and the `SMTP` and `smtp_port` settings in `php.ini` only work on Windows.

With SMTP, each message is linked to the mailbox that sent it. Mail sent through the OpenPanel mail server also counts in the account's hourly limit, and it's easier to find which mailbox is sending spam if a website gets hacked.

:::info
The `shinsenter/php` images used before OpenPanel 2.0.26 included `msmtp`, which could send mail from `mail()` after an SMTP server was configured in it. If you used a custom `/etc/msmtprc`, move those settings to the application.
:::

## SMTP settings

Create a mailbox on the website's domain, for example `noreply@example.com`, and use:

| Setting | Value |
|---|---|
| Host | your mail server hostname, for example `mail.example.com` |
| Port | `587` (STARTTLS) or `465` (SSL/TLS) |
| Username | the full email address |
| Password | the mailbox password |
| From address | the same email address |

If the connection is refused although the same settings work from your computer, see [Connect websites to the local mail server](/docs/articles/email/connect-to-local-mail-server-from-websites/).

You can also use an outside service such as Brevo, SendGrid or Gmail with its own SMTP settings.

## Set it up in the application

These settings are saved with the website, so they stay in place after PHP containers are recreated or updated.

### WordPress

WordPress uses `mail()` by default. Install an SMTP plugin (*WP Mail SMTP*, *FluentSMTP* or *Post SMTP*), enter the settings above and send a test email from the plugin.

### Laravel

In `.env`:

```
MAIL_MAILER=smtp
MAIL_HOST=mail.example.com
MAIL_PORT=587
MAIL_USERNAME=noreply@example.com
MAIL_PASSWORD=mailbox-password
MAIL_FROM_ADDRESS=noreply@example.com
```

### PHPMailer

PHPMailer also uses `mail()` by default, `isSMTP()` switches it to SMTP:

```php
$mail = new PHPMailer\PHPMailer\PHPMailer(true);
$mail->isSMTP();
$mail->Host       = 'mail.example.com';
$mail->Port       = 587;
$mail->SMTPSecure = 'tls';
$mail->SMTPAuth   = true;
$mail->Username   = 'noreply@example.com';
$mail->Password   = 'mailbox-password';
$mail->setFrom('noreply@example.com', 'Example');
```

### Custom code

Code that calls `mail()` directly doesn't use the settings above, even if the rest of the website sends through SMTP. Change it to PHPMailer or another SMTP library.

## Related

- [SMTP restrictions](/docs/admin/security/smtp-restrictions/): stop websites from sending directly to other mail servers on port 25
- [Port 25 blocked: use an SMTP relay](/docs/articles/email/port-25-blocked-smtp-relay/)
- [Why do my emails go to spam?](/docs/articles/email/why-emails-go-to-spam/)
