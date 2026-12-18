param([string]$Peca, [string]$Medidas, [string]$Rhino = "C:\Program Files\Rhino 7\System\Rhino.exe")
$ErrorActionPreference = "Stop"
$env:BF_PROTOTIPO = $Peca
$env:BF_MEDIDAS = ""
if ($Medidas) {
    if (!$Peca) { throw "Informe -Peca com -Medidas." }
    $env:BF_MEDIDAS = (Resolve-Path -LiteralPath $Medidas).Path
}
$env:BF_GH_RESULT = Join-Path ([IO.Path]::GetTempPath()) ("bf-gh-" + [guid]::NewGuid() + ".json")
$scriptPath = Join-Path $PSScriptRoot "gerar_gh.py"
$macro = '_-RunPythonScript "' + $scriptPath + '" _-Exit'
$instance = Start-Process -PassThru -WindowStyle Hidden -FilePath $Rhino -ArgumentList @('/new','/nosplash','/notemplate',('/runscript="' + $macro.Replace('"','""') + '"'))
try {
    $timeout = (Get-Date).AddMinutes(20)
    while (!(Test-Path -LiteralPath $env:BF_GH_RESULT)) {
        if ($instance.HasExited -or (Get-Date) -gt $timeout) { throw "Rhino encerrou ou excedeu 20 minutos sem resultado." }
        Start-Sleep -Milliseconds 500
    }
    $result = Get-Content -LiteralPath $env:BF_GH_RESULT -Raw | ConvertFrom-Json
    if (!$result.ok) { throw $result.error }
    Write-Output "$($result.count) arquivo(s) GH salvo(s) e validado(s)."
} finally {
    if (Test-Path -LiteralPath $env:BF_GH_RESULT) { Remove-Item -LiteralPath $env:BF_GH_RESULT }
}
