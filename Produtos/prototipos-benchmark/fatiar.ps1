param([string]$Orca = $env:ORCA_SLICER_PATH, [switch]$EnsaioCarga)
# Price the workshop samples separately from the production site's dataset.
$ErrorActionPreference = "Stop"
$repo = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$work = Join-Path $PSScriptRoot "trabalho"
if ($EnsaioCarga) { $work = Join-Path $work "preenchimento-35" }
[void](New-Item -Type Directory -Path $work -Force)
$env:TRACO_BASE_REPO = $repo
$env:ORCA_DATASET_PATH = Join-Path $work "fatias.csv"
$env:ORCA_SLICER_OUTPUT_DIR = Join-Path $work "gcode"
$env:ORCA_SLICE_ONLY_MISSING = "true"
$env:ORCA_SLICER_PROFILE_ID = "p2s-0.4-tpu-220c-layer-0.2-infill-8-walls-2-shells-3"
if (!$Orca) { $Orca = Join-Path $repo "Produtos/tools/OrcaSlicer_Windows_V2.3.1_portable/orca-slicer.exe" }
$env:ORCA_SLICER_PATH = (Resolve-Path -LiteralPath $Orca).Path
$profileDir = Join-Path $repo "Produtos/orca-cli-profiles"
$machine = Join-Path $profileDir "p2s-04-tpu-machine-cli-estimate.json"
$process = Join-Path $profileDir "p2s-020-process.json"
$filament = Join-Path $profileDir "generic-tpu-220.json"
if ($EnsaioCarga) {
    $profile = Get-Content -Raw -Encoding UTF8 -LiteralPath $process | ConvertFrom-Json
    $profile.sparse_infill_density = "35%"
    $process = Join-Path $work "process-35.json"
    [IO.File]::WriteAllText($process, ($profile | ConvertTo-Json -Depth 10), (New-Object Text.UTF8Encoding($false)))
    $env:ORCA_SLICER_PROFILE_ID = $env:ORCA_SLICER_PROFILE_ID.Replace("infill-8-", "infill-35-")
}
$env:ORCA_SLICER_LOAD_SETTINGS = "$machine;$process"
$env:ORCA_SLICER_LOAD_FILAMENTS = $filament
$env:ORCA_SLICER_EXTRA_ARGS = "--allow-newer-file"
$profileHash = ((Get-FileHash -LiteralPath @($machine, $process, $filament, $env:ORCA_SLICER_PATH)).Hash -join "-")
$previous = @{}
if (Test-Path $env:ORCA_DATASET_PATH) {
    foreach ($row in (Import-Csv $env:ORCA_DATASET_PATH -Encoding UTF8)) { $previous[$row.sample_id] = $row }
}
$rows = foreach ($index in Get-ChildItem "$PSScriptRoot/*/index.json") {
    foreach ($piece in (Get-Content -Raw -Encoding UTF8 $index.FullName | ConvertFrom-Json)) {
        $id = $piece.id
        if ($EnsaioCarga -and $id -notin @("apoio-vaso-drenante","ponteira-inclinada","pe-equipamento-porca")) { continue }
        $base = "Produtos/prototipos-benchmark"
        $ghHash = (Get-FileHash -LiteralPath "$PSScriptRoot/definicoes/$id.gh").Hash
        $samples = Get-Content -Raw -Encoding UTF8 "$PSScriptRoot/amostras/$id/medidas.json" | ConvertFrom-Json
        foreach ($sample in $samples) {
            $name = $sample.sample
            if ($EnsaioCarga -and $name -notin @("min","default","max")) { continue }
            $sampleId = "$id--$name"
            $stl = "$base/amostras/$id/$name.stl"
            $stlHash = (Get-FileHash -LiteralPath (Join-Path $repo $stl)).Hash
            if ($sample.stl_sha256 -ne $stlHash -or $sample.gh_sha256 -ne $ghHash) {
                throw "Amostra sem correspondencia com o CAD: $sampleId. Execute gerar-gh.ps1 -Peca $id."
            }
            $fingerprint = $stlHash + "-" + $profileHash
            $old = $previous[$sampleId]
            $values = $sample.values | ConvertTo-Json -Compress
            $cached = $old -and $old.fingerprint -eq $fingerprint -and $old.slider_values -eq $values -and $old.gcode_file -and (Test-Path -LiteralPath (Join-Path $repo $old.gcode_file))
            $row = [ordered]@{source_gh="$base/definicoes/$id.gh"; sample_id=$sampleId; category_slug="prototipos"; format_slug=$id; variant_slug="corpo-tpu"; model_file=$stl; stl_file=$stl; material_grams=""; print_minutes=""; fingerprint=$fingerprint; slider_values=$values; sample=$name; gcode_file=""; orca_version=""; profile_id=""; slice_status=""; slice_error=""; sliced_at=""; filament_mm=""; parser=""; printer_id=""; material_id=""; nozzle_temp_c=""; bed_temp_c=""}
            if ($cached) {
                foreach ($key in @("gcode_file","material_grams","print_minutes","filament_mm","orca_version","profile_id","slice_status","slice_error","sliced_at","parser","printer_id","material_id","nozzle_temp_c","bed_temp_c")) { $row[$key] = $old.$key }
            }
            [pscustomobject]$row
        }
    }
}
if (!$rows) { throw "Nenhuma amostra selecionada." }
$rows | Export-Csv -NoTypeInformation -Encoding UTF8 -LiteralPath $env:ORCA_DATASET_PATH
$ErrorActionPreference = "Continue" # Windows PowerShell can wrap redirected native stderr as errors.
& node (Join-Path $repo "Produtos/scripts/orca-slice-dataset.mjs")
$ErrorActionPreference = "Stop"
if ($LASTEXITCODE) { throw "Falha ao executar o Orca." }
$sliced = @(Import-Csv -Encoding UTF8 -LiteralPath $env:ORCA_DATASET_PATH)
$bad = @($sliced | Where-Object { $_.slice_status -ne "ok" -or [double]$_.material_grams -le 0 -or [double]$_.print_minutes -le 0 -or !$_.gcode_file })
if ($bad.Count) { throw ("Fatias sem resultado: " + ($bad.sample_id -join ", ")) }
$sliced | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 (Join-Path $work "fatias.json")
$priceArgs = @()
if ($EnsaioCarga) { $priceArgs = @("--ensaio-carga") }
& node (Join-Path $PSScriptRoot "precos.mjs") @priceArgs
if ($LASTEXITCODE) { throw "Falha ao calcular os precos." }
