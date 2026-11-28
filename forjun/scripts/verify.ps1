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
    $gradleArguments = @('--console=plain', 'test')
    if ($GradleUserHome) {
        $gradleArguments += @('--gradle-user-home', $GradleUserHome)
    }
    if ($Suite -eq 'unit') {
        $testClasses = @(
            'forjun.web.module.blog.api.BlogApiTest',
            'forjun.web.module.blog.api.BlogSiteSettingsApiTest',
            'forjun.web.module.blog.application.BlogCategoryServiceTest',
            'forjun.web.module.blog.application.BlogServiceTest',
            'forjun.web.module.blog.infrastructure.BlogAuthorLookupAdapterTest',
            'forjun.web.module.history.application.HistoryServiceTest',
            'forjun.web.module.history.api.HistoryRequestValidationTest',
            'forjun.web.module.pageview.application.PageViewServiceTest',
            'forjun.web.module.personal.application.PersonalImageTest',
            'forjun.web.module.profilesummary.api.ProfileAiApiTest',
            'forjun.web.module.profilesummary.application.ProfileAiServiceTest',
            'forjun.web.module.profilesummary.infrastructure.AesProfileAiKeyCipherTest',
            'forjun.web.module.profilesummary.infrastructure.OpenAiProfileProviderTest',
            'forjun.web.module.system.application.FileQueryServiceTest',
            'forjun.web.module.system.application.FileUploadServiceTest',
            'forjun.web.module.system.infrastructure.storage.LocalFileStorageAdapterTest',
            'forjun.web.module.user.api.UserSettingsApiTest',
            'forjun.web.module.user.application.UserSettingsServiceTest'
        )
        foreach ($testClass in $testClasses) {
            $gradleArguments += @('--tests', $testClass)
        }
    }
    & .\gradlew.bat @gradleArguments
    if ($LASTEXITCODE -ne 0) { throw "Gradle verification failed (exit $LASTEXITCODE)." }
    Write-Host "PASS: backend $Suite verification"
} finally {
    Pop-Location
}
