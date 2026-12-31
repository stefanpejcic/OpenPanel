package docker

// databasePortEnv are the .env values for remote access on or off, the number stays in <DB>_PORT so no other account gets it
func databasePortEnv(db, containerPort, port string, on bool) (dbPort, publish string) {
	if on {
		return port + ":" + containerPort, "${" + db + "_PORT}"
	}
	return "127.0.0.1:" + port + ":" + containerPort, ""
}

// SetDatabasePort opens or closes the port of MYSQL or POSTGRES from the next recreate on, it writes both values since compose files from before 2.1.4 use only <DB>_PORT
func SetDatabasePort(userContext, db, containerPort, port string, on bool) {
	dbPort, publish := databasePortEnv(db, containerPort, port, on)
	SetEnvValue(userContext, db+"_PORT", dbPort)
	SetEnvValue(userContext, db+"_PUBLISH", publish)
}
