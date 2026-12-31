$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/lab-config.ps1"
$dir = '/var/backups/orderops'
$id = ssh -o BatchMode=yes $vm "ls -1 $dir | grep -E '^[0-9]{8}T[0-9]{6}Z$' | tail -1"
if ($LASTEXITCODE -or $id -notmatch '^\d{8}T\d{6}Z$') { throw 'Missing backup' }
$dest = Join-Path $PSScriptRoot "../backups/$id"
New-Item -Force -ItemType Directory $dest | Out-Null
scp -q -B "$vm`:$dir/$id/*" $dest
if ($LASTEXITCODE) { throw 'scp failed' }
$checks = Get-Content "$dest/SHA256SUMS"
foreach ($file in 'orders.dump','expected') {
    $hash = (Get-FileHash "$dest/$file" -Algorithm SHA256).Hash
    if ($checks -notcontains "$hash  $file") { throw "Invalid $file" }
}
Write-Output "Verified $id"
Get-Content "$dest/metrics"
