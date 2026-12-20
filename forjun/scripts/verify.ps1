[CmdletBinding()]
param(
    [ValidateSet('unit', 'full')]
    [string]$Suite = 'unit',
    [string]$GradleUserHome
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path $PSScriptRoot -Parent
Push-Location $repositoryRoot
try {
    $gradleTask = if ($Suite -eq 'unit') { 'unitTest' } else { 'test' }
    $gradleArguments = @('--console=plain', $gradleTask)
    if ($GradleUserHome) {
        $gradleArguments += @('--gradle-user-home', $GradleUserHome)
    }
    & .\gradlew.bat @gradleArguments
    if ($LASTEXITCODE -ne 0) { throw "Gradle verification failed (exit $LASTEXITCODE)." }
    Write-Host "PASS: backend $Suite verification"
} finally {
    Pop-Location
}
