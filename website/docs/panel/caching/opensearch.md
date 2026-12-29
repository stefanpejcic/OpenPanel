---
sidebar_position: 6
---

# OpenSearch

[OpenSearch](https://opensearch.org) is an open-source search and analytics engine, fully compatible with Elasticsearch. It is ideal for:

- Full-text search  
- Log analytics  
- Real-time data exploration  

![OpenSearch page with the service status, TCP server and port](/img/openpanel-screenshots/caching/opensearch-page.png#gh-light-mode-only)
![OpenSearch page with the service status, TCP server and port](/img/openpanel-screenshots/caching/opensearch-page_dark.png#gh-dark-mode-only)

You can manage the OpenSearch service through **OpenPanel > Cache & search > OpenSearch**, enabling fast, scalable search capabilities for your applications and systems.

---

## Status

Enable or disable the OpenSearch service.

- The current status is displayed.  
- Click **Click to enable** or **Click to disable**. Disabling asks you to confirm first, since it stops and removes the service until you enable it again.

---

## Connection

The **Connection** section shows the details for accessing the OpenSearch API:

- **Host:** `opensearch`  
- **Port:** `9200`

Use these settings in external tools like `curl`, Kibana, Grafana, or application SDKs to query or manage data.

---

## Container

While the service is running, real-time resource usage (CPU, memory, network and block I/O) is displayed. Click **Edit limits** to adjust the container's resource limits from the Containers page.

The Java heap can grow to half of the RAM limit, so 512 MB with 1 GB of RAM. Changing the limit restarts OpenSearch, the indexes are kept. Accounts created before OpenPanel 2.0.36 always have a heap of up to 512 MB.

---

## Logs

Monitor service activity and debug issues by viewing OpenSearch logs.

- Click **View container log** to see the latest output of the service.
