[CmdletBinding()]
param([switch]$Preview)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$configFile = Join-Path $projectRoot '.local/server.json'
if (-not (Test-Path -LiteralPath $configFile)) {
    throw 'Create .local/server.json using deploy/server.example.json first.'
}
$config = Get-Content -LiteralPath $configFile -Raw | ConvertFrom-Json
if ($config.host -notmatch '^[A-Za-z0-9.-]+$' -or $config.user -notmatch '^[A-Za-z0-9_-]+$') {
    throw 'Invalid SSH host or user in the local deployment configuration.'
}
$target = '{0}@{1}' -f $config.user, $config.host
$knownHosts = Join-Path $projectRoot $config.knownHostsFile
$archive = Join-Path $projectRoot '.local/pond-next-source.tar.gz'
$releaseScript = Join-Path $projectRoot 'deploy/server-release.sh'
if ($Preview) {
    Write-Output "Project: $projectRoot"
    Write-Output "Target: $target (port $($config.port))"
    Write-Output "Archive: $archive"
    Write-Output 'Plan: package source, upload, build remotely, health-check and switch release.'
    return
}
foreach ($file in @($config.identityFile, $knownHosts, $releaseScript)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing file: $file" }
}
foreach ($command in @('tar', 'scp', 'ssh')) {
    Get-Command $command -ErrorAction Stop | Out-Null
}
$sshOptions = @(
    '-i', $config.identityFile,
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=yes',
    '-o', "UserKnownHostsFile=$knownHosts"
)
Push-Location $projectRoot
try {
    # Shell scripts must retain LF even when edited from Windows without Git.
    foreach ($shellScript in Get-ChildItem -LiteralPath (Join-Path $projectRoot 'deploy') -Filter '*.sh' -File) {
        $scriptText = [System.IO.File]::ReadAllText($shellScript.FullName)
        [System.IO.File]::WriteAllText(
            $shellScript.FullName,
            $scriptText.Replace("`r`n", "`n"),
            [System.Text.UTF8Encoding]::new($false)
        )
    }
    $tarExcludes = @(
        '--exclude=node_modules',
        '--exclude=.next',
        '--exclude=.git',
        '--exclude=docs',
        '--exclude=.env*',
        '--exclude=*.pem',
        '--exclude=*.key',
        '--exclude=*.tsbuildinfo'
    )
    $localDir = Join-Path $projectRoot '.local'
    if (Test-Path -LiteralPath $localDir) {
        $allowedLocal = @('site-config.json', 'games-data.json')
        foreach ($entry in Get-ChildItem -LiteralPath $localDir -Force) {
            if ($allowedLocal -notcontains $entry.Name) {
                $tarExcludes += "--exclude=.local/$($entry.Name)"
            }
        }
    }
    & tar -czf $archive @tarExcludes -C $projectRoot .
    if ($LASTEXITCODE -ne 0) { throw 'Source packaging failed.' }
    & scp @sshOptions -P $config.port $archive $releaseScript "${target}:/tmp/"
    if ($LASTEXITCODE -ne 0) { throw 'Upload failed.' }
    & ssh @sshOptions -p $config.port $target 'bash /tmp/server-release.sh'
    if ($LASTEXITCODE -ne 0) { throw 'Remote deployment failed; inspect the output above.' }
} finally {
    Pop-Location
}
