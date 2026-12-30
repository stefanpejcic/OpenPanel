/* OpenPanel UI product tour - step definitions, grouped by page in walkthrough order.
   Add new pages by appending more entries with the matching `path`. Steps whose
   `element` selector isn't found on the page (feature disabled for this user,
   Enterprise-only, widget hidden, etc.) are skipped automatically by tour.js.
   `view` is the dashboard view a step lives in, tour.js switches to it. */
window.TOUR_HOOKS = {
    openProfileMenu: function () {
        var btn = document.getElementById('user-btn-info');
        var menu = document.getElementById('popup-menu');
        if (btn && menu && menu.classList.contains('hidden')) btn.click();
    },
    closeProfileMenu: function () {
        var btn = document.getElementById('user-btn-info');
        var menu = document.getElementById('popup-menu');
        if (btn && menu && !menu.classList.contains('hidden')) btn.click();
    },
    // the MCP form starts folded, the connect snippets live inside it
    openMcpForm: function () {
        // not aria-expanded, driver.js sets that on the button it points at
        var b = document.getElementById('mcp-add-button');
        var form = document.getElementById('mcp-add');
        if (b && form && !form.offsetHeight) b.click();
    },
    // on a computer the star shows only while the mouse is over the tool
    showStar: function () {
        var s = document.querySelector('#dash-tools [data-star]:not([hidden])');
        if (s) s.style.opacity = 1;
    },
    hideStar: function () {
        var s = document.querySelector('#dash-tools [data-star]:not([hidden])');
        if (s) s.style.opacity = '';
    },
    openSearchBox: function () {
        var btn = document.getElementById('openSearchBtn');
        if (btn && btn.offsetParent !== null) btn.click();
    }
};

window.TOUR_STEPS = [
    {
        path: '/dashboard',
        element: '#tour-dashboard-view',
        title: 'Overview and Tools',
        description: 'Switch between the Overview, with your sites and plan at a glance, and Tools, with every feature as a shortcut. The panel remembers the one you used last.',
        side: 'bottom',
        align: 'end',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#tour-plan-usage',
        title: 'Plan Usage',
        description: 'How much of your plan you use. A number turns yellow at 90% of its limit and red once the limit is reached. Click one to open that page.',
        side: 'bottom',
        align: 'end',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#tour-add-buttons',
        title: 'Add a Domain or Website',
        description: 'Start here to add a domain or install a new website. A short form opens right here, so you stay on the dashboard. When your plan is full, the button explains why it is unavailable.',
        side: 'bottom',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_sites',
        title: 'Your Websites',
        description: 'Your busiest websites first, with what they run on and whether they are up. On plans without websites this shows your email accounts, databases, FTP accounts or containers instead.',
        side: 'top',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_sites tbody td:last-child button, #dashboard_sites tbody td:last-child a',
        title: 'Row shortcuts',
        description: 'Open what you need straight from the row, like files, DNS and SSL for a website or webmail for an email account.',
        side: 'left',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_sites button[aria-expanded]',
        title: 'Collapse a Widget',
        description: 'Every widget here can be folded away. The panel remembers what you collapsed.',
        side: 'left',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_usage',
        title: 'Usage',
        description: 'Disk space, inodes, CPU and memory for your account, compared to your plan.',
        side: 'top',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_quick',
        title: 'Quick Actions',
        description: 'Shortcuts to the tools people open most often.',
        side: 'top',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_twofa',
        title: 'Two-Factor Authentication',
        description: 'Add an extra layer of security to your account with 2FA. Click the button here to enable it.',
        side: 'left',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_info',
        title: 'General Information',
        description: 'Your username, plan, IP address, last login and nameservers. Copy buttons are on the right.',
        side: 'left',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#dashboard_howto',
        title: 'General How-to',
        description: 'Short guides for common tasks. They open in a new tab.',
        side: 'left',
        align: 'start',
        view: 'overview'
    },
    {
        path: '/dashboard',
        element: '#tour-tool-finder',
        title: 'Find a Tool',
        description: 'Type a few letters to filter every tool on this page. Press / from anywhere on the dashboard to jump here.',
        side: 'bottom',
        align: 'end',
        view: 'tools'
    },
    {
        path: '/dashboard',
        element: '#tools-look',
        title: 'Details or Columns',
        description: 'Details says what each tool does, Columns fits more of them on the screen. The panel remembers your choice.',
        side: 'bottom',
        align: 'end',
        view: 'tools'
    },
    {
        path: '/dashboard',
        element: '#dashboard-sortable-area',
        title: 'Your Shortcuts',
        description: 'Every feature you have access to, grouped into sections like Domains, Websites, Email and Files.',
        side: 'top',
        align: 'start',
        view: 'tools'
    },
    {
        path: '/dashboard',
        element: '#dash-tools [data-tool]:has([data-star]:not([hidden]))',
        title: 'Star a tool',
        description: 'Click the star next to a tool to keep it in Favorites, in the sidebar and at the top of this page. Click it again to remove it.',
        side: 'bottom',
        align: 'start',
        view: 'tools',
        beforeShow: 'showStar',
        beforeHide: 'hideStar'
    },
    {
        path: '/dashboard',
        element: '#dashboard-sortable-area [id^="section-title-"]',
        title: 'Reorder Sections',
        description: 'Drag a section by its title to move it. Your order is remembered for next time.',
        side: 'top',
        align: 'start',
        view: 'tools'
    },
    {
        path: '/dashboard',
        element: '#tour-dashboard-layout',
        title: 'Layout',
        description: 'Lock the layout so sections can no longer be dragged, or reset it to the default order.',
        side: 'top',
        align: 'end',
        view: 'tools'
    },
    {
        path: '/dashboard',
        element: '#favorites-list',
        title: 'Favorites',
        description: 'Pages you star are pinned here at the top of the sidebar for one-click access.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/dashboard',
        element: '#tour-main-menu',
        title: 'Main Menu',
        description: 'All your enabled features live here - Domains, Websites, Email, Files and more.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/dashboard',
        element: '#tour-upgrade',
        title: 'Upgrade',
        description: 'See what a higher plan adds - more features and higher limits - compared side by side with your current plan.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/dashboard',
        element: '#theme-modes',
        title: 'Theme',
        description: 'Click your profile at the bottom of the sidebar, then pick Light, Dark, or Split (dark sidebar, light content).',
        side: 'top',
        align: 'start',
        beforeShow: 'openProfileMenu',
        beforeHide: 'closeProfileMenu'
    },
    {
        path: '/dashboard',
        element: '#tour-menu-style',
        title: 'Menu Style',
        description: 'Switch between the Classic menu, with expandable groups, and the Modern one, with one link per area and its pages as tabs at the top of each page.',
        side: 'top',
        align: 'start',
        beforeShow: 'openProfileMenu',
        beforeHide: 'closeProfileMenu'
    },
    {
        path: '/dashboard',
        element: '#searchInput',
        title: 'Search',
        description: 'Quickly find any feature or one of your websites by typing its name here.',
        side: 'bottom',
        align: 'end',
        beforeShow: 'openSearchBox'
    },
    {
        path: '/dashboard',
        element: '#addFavoriteBtn',
        title: 'Add to Favorites',
        description: 'Left-click to add the current page to your Favorites, right-click an already-favorited page to remove it.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/files',
        element: '#page-tabs',
        title: 'Page Tabs',
        description: 'Related pages are tabs up here - switch between File Manager, Upload, Trash, FTP and more without going back to the menu.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/files',
        element: '#tour-fm-breadcrumbs',
        title: 'File Manager',
        description: 'Browse your website files. Click any part of the path to jump back to that folder.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/files',
        element: '#newFileButton',
        title: 'New File / Folder / Upload',
        description: 'Create a new file or folder, or upload files from your device, directly into the current folder.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/files',
        element: '#dropdownToggleButton',
        title: 'Show columns',
        description: 'Choose which columns to display, like owner or permissions.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/files',
        element: '#searchIcon',
        title: 'Search',
        description: 'Search for a file or folder by name within the current path, or a specific subfolder.',
        side: 'bottom',
        align: 'end'
    },
    {
        path: '/files',
        element: '#filemanager_table',
        title: 'Files & Folders',
        description: 'Select one or more rows to reveal actions like copy, move, rename, compress, set permissions or delete. Click a folder to open it, or a file to preview/edit it.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/domains',
        element: '#domains-table',
        title: 'Domains',
        description: 'View all your domains - their status, PHP version, SSL and more, depending on which columns you show.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/domains',
        element: '[data-php-pick]',
        title: 'PHP version',
        description: 'Pick another version here to switch the domain to it. It takes a few seconds.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/domains',
        element: '#dropdownToggleButton',
        title: 'Show columns',
        description: 'Choose which columns to display, like HSTS status or PHP version.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/domains',
        element: '#tour-domains-actions',
        title: 'Actions',
        description: 'Each domain row has actions to edit DNS, manage SSL, suspend/unsuspend, edit the vhost, or delete it.',
        side: 'left',
        align: 'start'
    },
    {
        path: '/domains',
        element: 'a[href="/domains/new"]',
        title: 'Add Domain',
        description: 'Click here to add a new domain to your account.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/mysql',
        element: '#databases-table',
        title: 'Databases',
        description: 'Lists your MySQL/MariaDB databases. Click a database name to manage its tables.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/mysql',
        element: '#showAllCheckbox',
        title: 'System Databases',
        description: 'Show system databases (like information_schema) in the list - usually only needed for troubleshooting.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/mysql',
        element: '#showSizesCheckbox',
        title: 'Database Sizes',
        description: 'Show the size of each database. This can be slower to load on servers with many databases.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/postgresql',
        element: '#databases-table',
        title: 'Databases',
        description: 'Lists your PostgreSQL databases. Click a database name to manage it.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/postgresql',
        element: '#showAllCheckbox',
        title: 'System Databases',
        description: 'Show system databases (like postgres or template0/template1) in the list.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/mongodb',
        element: '#databases-table',
        title: 'Databases',
        description: 'Lists your MongoDB databases.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/sites',
        element: '#sites-table',
        title: 'Site manager',
        description: 'All your websites - WordPress, Node.js, Python and others - grouped by type, with their admin email, version, speed score and actions.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/sites',
        element: '#sites-search-input',
        title: 'Search',
        description: 'Filter the list by site type or name.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/sites',
        element: '#sites-new-button, main a[href="/auto-installer"]',
        title: 'Add a Website',
        description: 'Install WordPress or another app, or bring a website you already have.',
        side: 'bottom',
        align: 'end'
    }
];

(function () {
    // Redis, Valkey, Memcached, Varnish, OpenSearch and ElasticSearch share cache/service.html so one step set covers all
    var cachePaths = ['/cache/redis', '/cache/valkey', '/cache/memcached', '/cache/varnish', '/cache/opensearch', '/cache/elasticsearch'];
    cachePaths.forEach(function (path) {
        window.TOUR_STEPS.push(
            {
                path: path,
                element: 'main form button[type="submit"]',
                title: 'Enable / Disable',
                description: 'Click here to turn this caching service on or off for your account.',
                side: 'bottom',
                align: 'end'
            },
            {
                path: path,
                element: '#service-page-status',
                title: 'Status',
                description: 'Shows whether the service is currently running.',
                side: 'bottom',
                align: 'start'
            },
            {
                path: path,
                element: '#port',
                title: 'Connection Details',
                description: 'Use this server and port (not localhost or 127.0.0.1) to connect from your application.',
                side: 'right',
                align: 'start'
            },
            {
                path: path,
                element: '#domains',
                title: 'Per-Domain Toggle',
                description: 'Turn this cache on or off individually for each of your domains.',
                side: 'top',
                align: 'start'
            }
        );
    });
})();

window.TOUR_STEPS.push(
    {
        path: '/emails',
        element: '#email-accounts',
        title: 'Email accounts',
        description: 'Lists your email accounts and their quota usage. Click an address to manage it.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/emails',
        element: '#emails-search-input',
        title: 'Search',
        description: 'Filter accounts by address.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/emails',
        element: '#showAddEmailFormBtn',
        title: 'New Email',
        description: 'Click here to create a new email account.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/php/domains',
        element: '#php-domains-table',
        title: 'Select PHP Version',
        description: 'Shows the PHP version each of your domains is currently using, and flags outdated or insecure versions.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/php/domains',
        element: '#new_php_version',
        title: 'Change Version',
        description: 'Pick a new PHP version for a domain here. Changing it restarts PHP for that site, which takes a few seconds.',
        side: 'left',
        align: 'start'
    },

    {
        path: '/php/default',
        element: '#current_default_version',
        title: 'Default PHP Version',
        description: 'The PHP version used for any new domain you create, unless you pick a different one for it.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/php/default',
        element: '#php_versions',
        title: 'Change Default',
        description: 'Pick another PHP version, then click Set as default to apply it.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/php/options',
        element: '#php_version',
        title: 'Select Version',
        description: 'Pick which PHP version to edit options for, then click Edit Options.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/php/extensions',
        element: '#php_version',
        title: 'Select Version',
        description: 'Pick a PHP version to see its extensions and install new ones.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/php/php_ini_editor',
        element: '#php_version',
        title: 'Select Version',
        description: 'Pick which PHP version’s php.ini file to open.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/php/snuffleupagus',
        element: 'main table',
        title: 'PHP Snuffleupagus',
        description: 'Extra protection that stops dangerous PHP calls. Click Manage to turn it on for a PHP version and see what it caught.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/containers',
        element: '#containers-table',
        title: 'Containers',
        description: 'Lists the Docker containers behind your account - webserver, database, cache and other services - with live CPU/RAM and status.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/containers',
        element: '#containers-table [id^="dropdownHoverButton-"]',
        title: 'Actions',
        description: 'Start, stop or restart a container, open its logs or terminal, or change its version.',
        side: 'left',
        align: 'start'
    },
    {
        path: '/containers',
        element: '#dropdownToggleButton',
        title: 'Show columns',
        description: 'Choose which columns to display, like Block I/O, Network I/O or PIDs.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/containers',
        element: 'a[href="/containers/new"]',
        title: 'New Service',
        description: 'Click here to add a new container/service to your account.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/services',
        element: '#services-table',
        title: 'Services',
        description: 'Every service on your account with its status and resource usage. Start, stop or restart one from its row.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/cronjobs',
        element: '#cronjobs-table',
        title: 'Cron Jobs',
        description: 'Lists your scheduled cron jobs and their schedule, command and last run status.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/cronjobs',
        element: 'a[href="/cronjobs/new"]',
        title: 'New Cron Job',
        description: 'Click here to schedule a new cron job.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/security/ip-blocker',
        element: '#blocked_ips',
        title: 'IP blocker',
        description: 'List IP addresses (one per line) that should be blocked from accessing your websites.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/security/ip-blocker',
        element: '#save-ips',
        title: 'Save',
        description: 'Click Save to apply the blocklist.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/server/usage',
        element: '#cpuGauge',
        title: 'CPU Usage',
        description: 'Real-time CPU usage for your account.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/server/usage',
        element: '#ramGauge',
        title: 'RAM Usage',
        description: 'Real-time memory usage for your account.',
        side: 'left',
        align: 'start'
    },

    {
        path: '/summary',
        element: 'section[aria-label]:has(h1)',
        title: 'Daily summary',
        description: 'What happened on your account and websites each day, with what needs fixing first.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/error-logs',
        element: '#errorLogsTable',
        title: 'Error logs',
        description: 'Errors from all your websites and services in one place. Search or filter them above the table.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/process-manager',
        element: '#process-manager-table',
        title: 'Process Manager',
        description: 'Lists running processes with their CPU/memory usage. Sort by a column, or click a process to view its full command or take action.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/server/waf',
        element: '#waf-domains-table',
        title: 'Web firewall',
        description: 'Turn the Coraza Web Application Firewall on or off for each of your domains individually.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/server/bot-control',
        element: 'main table',
        title: 'AI & bot control',
        description: 'Allow, slow down or block AI crawlers for each website. Click Who’s hitting me to see their visits.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/server/info',
        element: 'main table',
        title: 'Server Information',
        description: 'General info about the server your account runs on - hostname, load, uptime, IP and OS.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/server/webserver_conf',
        element: '#editor-container',
        title: 'Webserver configuration',
        description: 'Edit the main webserver configuration file directly. Click Save Changes when done.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/account',
        element: '#email',
        title: 'Email & password',
        description: 'Update the email address and password used to log into your account.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/account',
        element: '#save-button',
        title: 'Update',
        description: 'Click Update to save your changes.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/account/language',
        element: 'main form[action="/account/language"]',
        title: 'Change language',
        description: 'Pick the language used across the panel interface. Click a language to switch right away.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/account/notifications',
        element: 'form button[type="submit"]',
        title: 'Email notifications',
        description: 'Choose which email notifications you want to receive, then click Save Preferences.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/account/2fa',
        element: '#qrcode',
        title: 'Two-Factor Authentication',
        description: 'Scan this QR code with an authenticator app, then enter the generated code to enable 2FA on your account.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/account/2fa',
        element: 'main:not(:has(#qrcode)) form[action="/account/2fa"]:not([data-confirm]) button[type="submit"]',
        title: 'Two-Factor Authentication',
        description: 'Add an extra layer of security to your account with 2FA. Click the button here to enable it.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/account/sessions',
        element: '#sessions-table',
        title: 'Active sessions',
        description: 'Shows every device/browser currently logged into your account. End a session here if you don’t recognize it.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/account/favorites',
        element: '#favorites-table',
        title: 'Favorite pages',
        description: 'Pages you’ve starred for quick access from the sidebar. Remove one from here, or by right-clicking its star.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/account/activity',
        element: '#activitySearchForm',
        title: 'Activity log',
        description: 'Search and filter the full activity log for your account.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/account/login-history',
        element: '#login-log-table',
        title: 'Login history',
        description: 'Shows past logins to your account, including the IP address and time.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/ftp',
        element: '#ftp-table',
        title: 'FTP Accounts',
        description: 'Lists your FTP accounts and the folder each one has access to.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/ftp',
        element: 'a[href="/ftp/new"]',
        title: 'New Account',
        description: 'Click here to create a new FTP account.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/backups',
        element: '#backups-steps',
        title: 'Backups',
        description: 'Walks you through connecting a backup destination, then scheduling and restoring backups.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/disk-usage',
        element: '#folders_to_navigate',
        title: 'Disk Usage',
        description: 'Browse folders to see how much space each one uses. Click a folder to drill into it.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/disk-usage',
        element: '#folderChart',
        title: 'Usage Breakdown',
        description: 'A visual breakdown of disk usage for the current folder.',
        side: 'left',
        align: 'start'
    },

    {
        path: '/inodes-explorer',
        element: '#folders_to_navigate',
        title: 'Inode Usage',
        description: 'Browse folders to see how many inodes (files) each one contains.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/inodes-explorer',
        element: '#folderChart',
        title: 'Inodes Breakdown',
        description: 'A visual breakdown of inode usage for the current folder.',
        side: 'left',
        align: 'start'
    },

    {
        path: '/malware-scanner',
        element: '#folderPickerToggle',
        title: 'Malware Scanner',
        description: 'Click to pick the folder you want to scan for malware.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/malware-scanner',
        element: '#start-scan-btn',
        title: 'Start scan',
        description: 'Click here to start scanning the selected folder. Infected files get quarantined.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/fix-permissions',
        element: '#folderPickerToggle',
        title: 'Fix Permissions',
        description: 'Click to pick the folder whose file and folder permissions should be reset to the recommended defaults.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/fix-permissions',
        element: '#start-scan-btn',
        title: 'Fix Permissions',
        description: 'Click here to apply the fix.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/files.trash',
        element: '#SelectAll-button',
        title: 'Trash',
        description: 'Deleted files are kept here. Select one or more items to restore or permanently delete them.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/files.trash',
        element: '#restoreAllButton',
        title: 'Restore / Delete All',
        description: 'Restore everything in Trash back to its original location, or empty the Trash completely.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/domains/redirect',
        element: 'button[aria-controls="new-redirect"]',
        title: 'Redirects',
        description: 'Click New redirect, pick a domain, then enter the address visitors should be sent to.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/domains/dynamic-dns',
        element: '#add-entry',
        title: 'Dynamic DNS',
        description: 'Add an entry that automatically keeps a DNS record updated with a changing IP address.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/domains/ssl',
        element: 'main table',
        title: 'SSL certificates',
        description: 'Every domain with its certificate and when it expires. Click a domain for details, or install your own certificate from its Actions menu.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/domains/docroot',
        element: 'main table',
        title: 'Change docroot',
        description: 'Click Change next to a domain to serve its website from a different folder.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/domains/vhosts',
        element: 'main table',
        title: 'Edit virtual hosts',
        description: 'Click Edit vhost next to a domain to edit its virtual host file.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/domains/log',
        element: 'main table',
        title: 'Access logs',
        description: 'Click View log next to a domain to see every request it received, newest first.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/mysql/users',
        element: '#users-table',
        title: 'MySQL Users',
        description: 'Lists your MySQL users and which databases each one has access to.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/mysql/wizard',
        element: '#databaseWizardForm',
        title: 'Database Wizard',
        description: 'Create a database, a user and grant access between them - all in one step.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/mysql/processlist',
        element: '#processlist-table',
        title: 'Running queries',
        description: 'Shows currently running MySQL queries/connections, useful for spotting slow or stuck queries.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/mysql/remote-mysql',
        element: '#remote',
        title: 'Remote access',
        description: 'Connection details for accessing this MySQL server remotely, and which users are allowed to.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/mysql/configuration',
        element: '#mysql-config-table',
        title: 'MySQL configuration',
        description: 'Tune MySQL server configuration values directly.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/mysql/root-password',
        element: '#password',
        title: 'Change Root Password',
        description: 'Set a new root password for this MySQL server.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/postgresql/users',
        element: '#users-table',
        title: 'PostgreSQL Users',
        description: 'Lists your PostgreSQL users and which databases each one has access to.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/postgresql/wizard',
        element: '#databaseWizardForm',
        title: 'Database Wizard',
        description: 'Create a database, a user and grant access between them - all in one step.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/postgresql/processlist',
        element: '#processlist-table',
        title: 'Running queries',
        description: 'Shows currently running PostgreSQL queries/connections.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/mongodb/processlist',
        element: '#processlist-table',
        title: 'Running queries',
        description: 'Shows currently running MongoDB operations. Click Kill to stop a slow one.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/postgresql/remote-postgresql',
        element: '#remote',
        title: 'Remote access',
        description: 'Connection details for accessing this PostgreSQL server remotely.',
        side: 'right',
        align: 'start'
    },
    {
        path: '/postgresql/configuration',
        element: '#postgresql-config-table',
        title: 'PostgreSQL configuration',
        description: 'Tune PostgreSQL server configuration values directly.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/auto-installer',
        element: '#autoinstaller-apps',
        title: 'Install app',
        description: 'Pick an application to install - WordPress and others depending on what’s enabled for your plan.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/auto-installer',
        element: '#apps-search-input',
        title: 'Search',
        description: 'Search by name, or narrow the list with the filters next to it.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/auto-installer',
        element: 'main div.grid:has(> a[href="/files"], > a[href="/git"])',
        title: 'Already have a website?',
        description: 'Upload its files or deploy it from Git instead of installing an app.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/wordpress',
        element: '#wp-search',
        title: 'WordPress manager',
        description: 'Your WordPress sites with their version and quick actions. Search here to find one.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/wordpress',
        element: '#scanButton',
        title: 'Scan for Existing Installations',
        description: 'Already have WordPress installed outside the panel? Scan to detect and manage it from here.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/git',
        element: '#add-repository',
        title: 'Add repository',
        description: 'Deploy a website from GitHub or any other Git address.',
        side: 'bottom',
        align: 'end'
    },
    {
        path: '/git',
        element: '#github-accounts',
        title: 'GitHub accounts',
        description: 'Connect your GitHub account once, then pick a repository from a list.',
        side: 'bottom',
        align: 'end'
    },

    {
        path: '/emails/aliases',
        element: '#aliases-table',
        title: 'Aliases',
        description: 'Lists email aliases - addresses that forward mail to another address - for your domains.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/emails/filter',
        element: '#domains',
        title: 'Filters',
        description: 'Pick an email account to manage its filters (sieve rules) for sorting or rejecting incoming mail.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/emails/deliverability',
        element: '#deliverabilityTableBody',
        title: 'Email Deliverability',
        description: 'Checks SPF, DKIM and DMARC records for your domains to help your mail avoid the spam folder.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/emails/track',
        element: '#email-track-table',
        title: 'Track Delivery',
        description: 'Every sent and received email with its status. Click one to see each step and why it was not delivered.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/emails/track',
        element: '#track-filter',
        title: 'Search',
        description: 'Find an email by its sender or recipient.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/emails/default',
        element: '#domains',
        title: 'Default address',
        description: 'Pick a domain, then set a catch-all address for mail sent to addresses that don’t exist on it.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/emails/import',
        element: '#toAddActive',
        title: 'Address importer',
        description: 'Bulk-import email accounts from a CSV file.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/containers/terminal',
        element: '#service-select',
        title: 'Terminal',
        description: 'Pick a container, then use the terminal below to run commands inside it.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/containers/logs',
        element: '#log-select',
        title: 'Select a Container',
        description: 'Pick which container’s logs to view.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/containers/logs',
        element: '#log-content',
        title: 'Log Content',
        description: 'Once a container is selected, its log output is shown here.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/containers/image/change',
        element: '#versions-table',
        title: 'Software Versions',
        description: 'Each service with the image tag it runs. Pick another tag to switch to it, a running service starts again on the new version.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/containers/webserver',
        element: 'main form',
        title: 'Change Webserver',
        description: 'Switch the webserver used across your account - this restarts all affected domains.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/containers/mysql',
        element: 'main form',
        title: 'Change MySQL type',
        description: 'Choose the database server for your MySQL databases.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/mysql/import',
        element: '#file',
        title: 'Import database',
        description: 'Upload a .sql file to import into an existing database.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/postgresql/import',
        element: '#file',
        title: 'Import database',
        description: 'Upload a .sql file to import into an existing database.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/domains/suspend',
        element: 'main table',
        title: 'Suspend a domain',
        description: 'Click Suspend next to a domain and confirm. Visitors will see a suspended page instead of the site.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/domains/unsuspend',
        element: 'main table',
        title: 'Unsuspend a domain',
        description: 'Suspended domains are listed here. Click Unsuspend next to one to bring it back online.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/domains/new',
        element: '#domain_url',
        title: 'Domain Name',
        description: 'Enter the domain name you want to add, e.g. example.com.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/domains/new',
        element: '#docroot',
        title: 'Document Root',
        description: 'The folder this domain will serve its website from. Defaults to a folder named after the domain.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/domains/new',
        element: '#installButton',
        title: 'Add Domain',
        description: 'Click here to create the domain. Progress is streamed below - use Show Details to follow along.',
        side: 'top',
        align: 'end'
    },

    {
        path: '/domains/edit-dns-zone',
        element: '#domains',
        title: 'DNS zone editor',
        description: 'Pick a domain to view and edit its DNS records - as a table, or as a raw zone file.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/domains/stats',
        element: '#domains',
        title: 'Visitor statistics',
        description: 'Pick a domain to view its visitor statistics report, generated from that domain\'s access logs.',
        side: 'bottom',
        align: 'start'
    },

    {
        path: '/backup-wizard',
        element: '#generate-backup-btn',
        title: 'Generate Backup',
        description: 'Click here to create a compressed backup of all your account files. This runs in the background - the page refreshes automatically when it finishes.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/backup-wizard',
        element: '#existing-backups-section',
        title: 'Existing Backups',
        description: 'Previously generated backups are listed here - click Download to grab a copy.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/file-manager/upload',
        element: '#uploadForm',
        title: 'Upload from Device',
        description: 'Click to browse, or drag and drop files here to upload them into the current folder.',
        side: 'bottom',
        align: 'start'
    },
    {
        path: '/file-manager/upload',
        element: '#change_to_wget',
        title: 'Download from URL Instead',
        description: 'Fetch a file straight from a URL instead of uploading it from your device.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/account/passkeys',
        element: '#add-passkey-btn',
        title: 'Add a Passkey',
        description: 'Register a fingerprint, face scan, screen lock, or hardware security key to sign in without a password.',
        side: 'bottom',
        align: 'end'
    },
    {
        path: '/account/passkeys',
        element: '#passkeys-list',
        title: 'Your Passkeys',
        description: 'Lists the passkeys registered to your account. Remove one here if you no longer use that device.',
        side: 'top',
        align: 'start'
    },

    {
        path: '/account/mcp',
        element: '#mcp-add-button',
        title: 'Generate a Token',
        description: 'Click Generate token, name it, optionally set an expiry or make it read-only, then create it to let an MCP client like Claude connect to your account.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/account/mcp',
        element: '#mcp-connect-section',
        title: 'Connecting a Client',
        description: 'Copy-paste snippets for pointing Claude Code or Claude Desktop at this panel using your generated token.',
        side: 'top',
        align: 'start',
        beforeShow: 'openMcpForm'
    },

    {
        path: '/account/api',
        element: '#swagger-ui-container',
        title: 'API reference',
        description: 'Browse every API endpoint and try requests live against this server - pre-authorized with a token for your account.',
        side: 'top',
        align: 'start'
    },
    {
        path: '/account/api',
        element: '#download-spec-btn',
        title: 'Download Spec',
        description: 'Download the raw OpenAPI spec file, e.g. to import into Postman or another API client.',
        side: 'bottom',
        align: 'end'
    }
);
