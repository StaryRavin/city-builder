# Сборка архива для раздачи: dist/CitySim-win64.zip (citysim.exe, mods/, ПРОЧТИ.txt, CHECKLIST.md).
# Запуск из папки game:  powershell -ExecutionPolicy Bypass -File pack\pack.ps1
# Собирает родной Windows-бинарник (MSVC) — сборки mingw из Linux антивирусы чаще принимают за угрозу.
$ErrorActionPreference = 'Stop'
$game = Split-Path -Parent $PSScriptRoot
Push-Location $game
try {
    cargo build --release -p citysim
    if ($LASTEXITCODE -ne 0) { throw "сборка не удалась" }
    $stage = Join-Path ([System.IO.Path]::GetTempPath()) ("citysim_pack_" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $stage | Out-Null
    Copy-Item "target\release\citysim.exe" $stage
    Copy-Item "mods" (Join-Path $stage "mods") -Recurse
    Copy-Item "pack\ПРОЧТИ.txt" $stage
    Copy-Item "CHECKLIST.md" $stage
    New-Item -ItemType Directory -Path "dist" -Force | Out-Null
    $zip = Join-Path $game "dist\CitySim-win64.zip"
    if (Test-Path $zip) { Remove-Item $zip -Confirm:$false }
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    # имена в UTF-8 (чтобы «ПРОЧТИ.txt» читался в любом распаковщике) и с «/» между папками —
    # CreateFromDirectory в Windows PowerShell пишет «\», и вне Windows папка mods не распаковывается
    $fs = [System.IO.File]::Open($zip, [System.IO.FileMode]::CreateNew)
    $za = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create, $false, [System.Text.Encoding]::UTF8)
    Get-ChildItem $stage -Recurse -File | ForEach-Object {
        $name = $_.FullName.Substring($stage.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($za, $_.FullName, $name, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null }
    $za.Dispose(); $fs.Dispose()
    Remove-Item $stage -Recurse -Confirm:$false
    "Готово: $zip ($([math]::Round((Get-Item $zip).Length / 1MB, 1)) МБ)"
} finally { Pop-Location }
