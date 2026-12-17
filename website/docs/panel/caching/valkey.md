---
description: "Enable Valkey for your OpenPanel account, connect your website to it, set its memory limit and read the service logs."
sidebar_position: 3
---

# Valkey

![Valkey page with the service status, TCP server and port](/img/openpanel-screenshots/caching/valkey-page.png#gh-light-mode-only)
![Valkey page with the service status, TCP server and port](/img/openpanel-screenshots/caching/valkey-page_dark.png#gh-dark-mode-only)

Valkey is a high-performance, open-source in-memory key–value store designed as a community-driven fork of Redis for fast caching and data structure operations.

With its capability to store and serve data from RAM, it minimizes the need for time-consuming database queries, significantly enhancing website performance.

## Enable / Disable

You have the option to enable or disable the Valkey service container as necessary. Choosing to disable it will promptly clear (delete) all existing Valkey data from memory. Click **Click to disable** and confirm in the dialog to turn it off.

Enabling the Valkey service container will initiate the Valkey container service on the default port, which is _6379_.

![Valkey Status row with the Click to Enable or Click to Disable button](/img/openpanel-screenshots/caching/valkey-status.png#gh-light-mode-only)
![Valkey Status row with the Click to Enable or Click to Disable button](/img/openpanel-screenshots/caching/valkey-status_dark.png#gh-dark-mode-only)

## Set Memory Limits

Upon initialization the Valkey container has default memory limits set, it is advisable to set memory limits appropriate to your use case and needs.

While the service is running, real-time resource usage (CPU, memory, network and block I/O) is displayed on this page. Click **Edit limits** to set new limits on the /containers interface, which is accessible through the user panel navigation under **Containers**.

:::info
Modifying the memory limit will require the Valkey container to be restarted to apply the new restrictions, resulting in the removal of all existing data from the cache.
:::

### Cache size

The cache uses 60% of the container's RAM limit, the rest is for connections and memory fragmentation. With the limit at 1 GB that is 614 MB. When the cache is full, the keys that were not used for the longest time are removed to make room, including sessions or queues if you keep them there.

Accounts created before OpenPanel 2.0.36 keep their old settings: Valkey has no size of its own there and is restarted, with an empty cache, when it reaches the container's limit.

## Connect to Valkey

To establish a connection to your Valkey instance, use the following details:

- Server address: **valkey** (not 127.0.0.1)
- Port: **6379** (the default Valkey port)

For testing the connection to the Valkey server, you can use the 'telnet' command in your terminal or refer to example scripts bellow.

### Test connection with PHP

1. Using FileManager enter the directory of your website
2. Create a new file named _valkey-test.php_
3. Add the following code in the newly created file and save:
```php
<?php 
   //Connecting to Valkey server on localhost 
   $redis = new Redis(); 
   $redis->connect('redis', 6379); 
   echo "Connection to server successfully"; 
   //check whether server is running or not 
   echo "Server is running: ".$redis->ping(); 
?>
```

4. In your browser navigate to your website and add /valkey-test.php for example, if your website is example.com you should open example.com/valkey-test.php

You should see the _Server is running message.._ indicating that the Valkey service is active and connection is established.


### WordPress plugins

To incorporate Valkey caching into your WordPress website, a WordPress plugin is required. Below are some of the WordPress plugins we evaluated for Valkey/Redis caching:

- [Redis Object Cache](https://wordpress.org/plugins/redis-cache/)
- [Use Redis](https://plugins.club/premium-wordpress-plugins/use-redis/)
   
## View Logs

You have the option to view the Valkey service logs. By doing so, you can identify any service errors or, for instance, determine whether memory limits have been reached.
