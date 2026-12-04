package appinstall

import (
	"html/template"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
)

// .NET runs a published dll with `dotnet App.dll` on the SDK image, the optional install step publishes the project into ./out so the startup file is then out/App.dll
const dotnetIconSVG = `<i class="ri-code-box-line text-2xl text-gray-500 dark:text-gray-400" aria-hidden="true"></i>`

var dotnetDisplay = kindDisplay{
	Icon:  template.HTML(dotnetIconSVG), //nolint:gosec // static, server-defined markup, not user input
	Label: ".NET", RunCommand: "dotnet", RequiredExtension: ".dll",
	RequirementsLabel:   "Run dotnet publish before starting the app",
	RequirementsTooltip: "When enabled, this option will first run dotnet publish -c Release -o out using the project file, then launch the application. Set the startup file to out/YourApp.dll. If you uploaded an already published app, you can skip this option.",
}

var DotNet = Kind{
	AppType: "dotnet", DisplayAppType: "DotNet", Name: ".NET", PyOrNode: "DOTNET", Title: "Install .NET application",
	InstallToken: websites.DotNetPublishCmd, RunToken: "dotnet", DefaultStartupFile: "App.dll",
}
