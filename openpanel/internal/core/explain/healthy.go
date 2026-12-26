package explain

// healthy are logs no rule may match, all of them are easy to mistake for a failure
var healthy = map[string]string{
	"an engine warning, npm goes on": `npm warn EBADENGINE Unsupported engine {
npm warn EBADENGINE   package: undefined,
npm warn EBADENGINE   required: { node: '>=99' },
npm warn EBADENGINE   current: { node: 'v24.24.0', npm: '11.21.3' }
npm warn EBADENGINE }

up to date, audited 1 package in 2s
Listening on port 3000`,
	"Vite's warning about an old Node.js, it builds anyway": `You are using Node.js 18.20.8. Vite requires Node.js version 20.19+ or 22.12+. Please upgrade your Node.js version.
vite v7.3.8 building client environment for production...
✓ built in 20ms`,
	"a chat app": `user 12 joined room lobby
GET /zoom/callback 200
Room memory-game is open`,
	"a worker": `Killed 2 idle workers
Worker 4 was killed by the scheduler`,
	"the limit of watched files, not disk space": `Error: ENOSPC: System limit for number of file watchers reached, watch '/var/www/html/app/index.js'`,
	"a KeyError of a plain dict": `Traceback (most recent call last):
  File "/var/www/html/app/app.py", line 12, in index
    return data["SECRET_KEY"]
           ~~~~^^^^^^^^^^^^^^
KeyError: 'SECRET_KEY'`,
	"an app that stops its own workers": `worker 3 exited with signal SIGKILL, starting a new one
Listening on port 3000`,
	"a missing file of a Python app's own package": `ModuleNotFoundError: No module named 'app.settings'`,
	"the quota of an outside API":                  `Error: Quota exceeded for quota metric 'Queries' of service 'sheets.googleapis.com'`,
	"a missing file of the app itself": `Error: Cannot find module './db'
Require stack:
- /var/www/html/app/index.js`,
	"a build that is still running": `added 214 packages in 9s

> app@1.0.0 build
> next build

   Creating an optimized production build ...`,
}
