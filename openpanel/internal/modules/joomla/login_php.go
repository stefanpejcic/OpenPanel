package joomla

// openpanelLoginFileName is the login helper in the docroot
const openpanelLoginFileName = "openpanel-login.php"

// openpanelLoginPHP logs in by token over HTTP since Joomla has no CLI for it, the redirect is absolute because $app->redirect() drops the subfolder
const openpanelLoginPHP = `<?php
/**
 * OpenPanel one-time admin login handler.
 * Managed by OpenPanel - do not edit, will be overwritten on next install.
 */
define('_JEXEC', 1);
define('JPATH_BASE', __DIR__ . '/administrator');
require_once JPATH_BASE . '/includes/defines.php';
require_once JPATH_BASE . '/includes/framework.php';

use Joomla\CMS\Factory;
use Joomla\CMS\User\User;
use Joomla\CMS\Application\AdministratorApplication;

$token = isset($_GET['op_login']) ? preg_replace('/[^a-zA-Z0-9]/', '', $_GET['op_login']) : '';
if ($token === '') {
    http_response_code(400);
    die('Invalid login token.');
}
$tokenHash = hash('sha256', $token);

$container = Factory::getContainer();
$container->alias('session.web', 'session.web.administrator')
    ->alias('session', 'session.web.administrator')
    ->alias('JSession', 'session.web.administrator')
    ->alias(\Joomla\CMS\Session\Session::class, 'session.web.administrator')
    ->alias(\Joomla\Session\Session::class, 'session.web.administrator')
    ->alias(\Joomla\Session\SessionInterface::class, 'session.web.administrator');

$app = $container->get(AdministratorApplication::class);
Factory::$application = $app;

$db = Factory::getDbo();

$query = $db->getQuery(true)
    ->select(['user_id', 'expires'])
    ->from($db->quoteName('#__openpanel_login_tokens'))
    ->where($db->quoteName('token_hash') . ' = ' . $db->quote($tokenHash));
$db->setQuery($query);
$row = $db->loadObject();

$delQuery = $db->getQuery(true)
    ->delete($db->quoteName('#__openpanel_login_tokens'))
    ->where($db->quoteName('token_hash') . ' = ' . $db->quote($tokenHash));
$db->setQuery($delQuery)->execute();

if (!$row || (int) $row->expires < time()) {
    http_response_code(403);
    die('This login link is invalid or has expired.');
}

$user = User::getInstance((int) $row->user_id);
if (!$user || (int) $user->id === 0 || $user->block) {
    http_response_code(403);
    die('This login link is invalid.');
}

$session = $app->getSession();
$session->set('user', $user);
$app->checkSession();

$base = dirname($_SERVER['SCRIPT_NAME']);
if ($base === '/' || $base === '\\') {
    $base = '';
}
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
header('Location: ' . $scheme . '://' . $_SERVER['HTTP_HOST'] . $base . '/administrator/index.php', true, 303);
exit;
`
