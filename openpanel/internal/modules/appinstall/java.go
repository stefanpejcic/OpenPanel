package appinstall

import (
	"html/template"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
)

// Java runs a single .java file by default (since Java 11), Maven projects need their own run command like java -jar target/app.jar
const javaIconSVG = `<i class="ri-java-line text-2xl text-gray-500 dark:text-gray-400" aria-hidden="true"></i>`

var javaDisplay = kindDisplay{
	Icon:  template.HTML(javaIconSVG), //nolint:gosec // static, server-defined markup, not user input
	Label: "Java", RunCommand: "java", RequiredExtension: ".java",
	RequirementsLabel:   "Run Maven install before starting the app",
	RequirementsTooltip: "When enabled, this option will first run mvn install using the pom.xml file, then launch the application. If the application is already built, you can skip this option.",
}

var Java = Kind{
	AppType: "java", DisplayAppType: "Java", PyOrNode: "JAVA", Title: "Install Java application",
	InstallToken: "mvn install", InstallCmd: websites.MavenInstallCmd, RunToken: "java", DefaultStartupFile: "Main.java",
}
