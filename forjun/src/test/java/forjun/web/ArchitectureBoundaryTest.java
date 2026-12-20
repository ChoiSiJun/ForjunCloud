package forjun.web;

import com.tngtech.archunit.core.domain.Dependency;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

@AnalyzeClasses(packages = "forjun.web.module", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureBoundaryTest {

    private static final String MODULE_PACKAGE_PREFIX = "forjun.web.module.";

    @ArchTest
    static final ArchRule domainShouldNotDependOnSpringOrPersistence = noClasses()
            .that().resideInAPackage("..domain..")
            .and().doNotHaveFullyQualifiedName("forjun.web.module.user.domain.User")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "org.springframework..",
                    "jakarta.persistence..",
                    "javax.persistence.."
            );

    @ArchTest
    static final ArchRule applicationShouldNotDependOnInfrastructureOrApi = noClasses()
            .that().resideInAPackage("..application..")
            .and().doNotHaveFullyQualifiedName("forjun.web.module.content.application.ContentService")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "..infrastructure..",
                    "..api.."
            );

    @ArchTest
    static final ArchRule modulesShouldNotDependOnOtherModulesInfrastructure = classes()
            .that().resideInAPackage("forjun.web.module..")
            .should(notDependOnOtherModulesInfrastructure());

    private static ArchCondition<JavaClass> notDependOnOtherModulesInfrastructure() {
        return new ArchCondition<>("not depend on another module's infrastructure package") {
            @Override
            public void check(JavaClass item, ConditionEvents events) {
                String sourceModule = extractModuleName(item.getPackageName());
                if (sourceModule == null) {
                    return;
                }
                for (Dependency dependency : item.getDirectDependenciesFromSelf()) {
                    String targetPackage = dependency.getTargetClass().getPackageName();
                    String targetModule = extractModuleName(targetPackage);
                    if (targetModule == null || sourceModule.equals(targetModule)) {
                        continue;
                    }
                    String targetInfraPrefix = MODULE_PACKAGE_PREFIX + targetModule + ".infrastructure";
                    if (targetPackage.equals(targetInfraPrefix) || targetPackage.startsWith(targetInfraPrefix + ".")) {
                        events.add(SimpleConditionEvent.violated(dependency, dependency.getDescription()));
                    }
                }
            }
        };
    }

    private static String extractModuleName(String packageName) {
        if (packageName == null || !packageName.startsWith(MODULE_PACKAGE_PREFIX)) {
            return null;
        }
        String remainder = packageName.substring(MODULE_PACKAGE_PREFIX.length());
        int dotIndex = remainder.indexOf('.');
        return dotIndex < 0 ? remainder : remainder.substring(0, dotIndex);
    }
}
