param(
    [string]$OutputPath = (Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'build\siteground-node-manual.zip')
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$workspaceRoot = Split-Path $projectRoot -Parent
$outputPath = [System.IO.Path]::GetFullPath($OutputPath)

if (Test-Path -LiteralPath $outputPath) {
    throw "L'archivio esiste gia: $outputPath. Scegli un altro percorso."
}
if (-not (Test-Path -LiteralPath (Join-Path $projectRoot 'dist\index.js'))) {
    throw 'Build non trovata. Esegui npm run build prima di creare il pacchetto.'
}

$temporary = Join-Path ([System.IO.Path]::GetTempPath()) ('webimmobili-package-' + [guid]::NewGuid().ToString('N'))
try {
    $app = Join-Path $temporary 'webimmobili-node'
    $assets = Join-Path $temporary 'webimmobili\public'
    New-Item -ItemType Directory -Path $app, $assets -Force | Out-Null
    foreach ($name in @('dist', 'views', 'public', 'database')) {
        Copy-Item -LiteralPath (Join-Path $projectRoot $name) -Destination (Join-Path $app $name) -Recurse
    }
    Copy-Item -LiteralPath (Join-Path $projectRoot 'package.json') -Destination (Join-Path $app 'package.json')
    Copy-Item -LiteralPath (Join-Path $workspaceRoot 'webimmobili\public\assets') -Destination (Join-Path $assets 'assets') -Recurse
    Copy-Item -LiteralPath (Join-Path $workspaceRoot 'webimmobili\public\images') -Destination (Join-Path $assets 'images') -Recurse
    Copy-Item -LiteralPath (Join-Path $projectRoot 'package-lock.json') -Destination (Join-Path $temporary 'package-lock.json')

    $package = Get-Content -LiteralPath (Join-Path $projectRoot 'package.json') -Raw | ConvertFrom-Json
    $package.scripts = [pscustomobject]@{ start = 'node webimmobili-node/dist/index.js' }
    $json = $package | ConvertTo-Json -Depth 100
    [System.IO.File]::WriteAllText((Join-Path $temporary 'package.json'), $json, [System.Text.UTF8Encoding]::new($false))

    $outputDirectory = Split-Path $outputPath -Parent
    New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
    Compress-Archive -Path (Join-Path $temporary '*') -DestinationPath $outputPath -CompressionLevel Optimal
    Write-Output "Archivio creato: $outputPath"
} finally {
    if (Test-Path -LiteralPath $temporary) {
        Remove-Item -LiteralPath $temporary -Recurse -Force
    }
}