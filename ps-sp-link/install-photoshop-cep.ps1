$ErrorActionPreference = 'Stop'

$source = Join-Path $PSScriptRoot 'photoshop-cep'
$targetRoot = Join-Path $env:APPDATA 'Adobe\CEP\extensions'
$target = Join-Path $targetRoot 'com.local.ps-sp-link'

if (-not (Test-Path (Join-Path $source 'CSXS\manifest.xml'))) {
    throw "Cannot find photoshop-cep\CSXS\manifest.xml next to this installer."
}

New-Item -ItemType Directory -Force -Path $targetRoot | Out-Null
Copy-Item -Path $source -Destination $target -Recurse -Force

# This extension is local and unsigned. PlayerDebugMode permits Photoshop to load
# it from the per-user CEP extensions folder; no administrator rights are needed.
foreach ($version in @('CSXS.11', 'CSXS.12')) {
    $key = "HKCU:\Software\Adobe\$version"
    New-Item -Path $key -Force | Out-Null
    New-ItemProperty -Path $key -Name 'PlayerDebugMode' -Value '1' -PropertyType String -Force | Out-Null
}

Write-Host 'PS–SP Link installed. Restart Photoshop, then open Window > Extensions (Legacy) > PS–SP Link.'
