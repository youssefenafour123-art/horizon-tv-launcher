import java.util.Properties

plugins {
    id("com.android.application")
}

// The permanent signing key lives outside this (public) repo. Every update must be signed with it, so a release
// build stops when it is missing, instead of quietly using a throwaway key. Your own fork: -PdebugSign
val keyFile = File(System.getProperty("user.home"), "Documents/Horizon signing key/key.properties")

android {
    namespace = "com.horizon.launcher"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.horizon.tvlauncher"   // 1.13: new ID, because the key of com.horizon.launcher (up to 1.12) was lost
        minSdk = 24
        targetSdk = 36
        versionCode = 15
        versionName = "1.14"
    }

    signingConfigs {
        if (keyFile.exists()) create("horizon") {
            val p = Properties().apply { keyFile.inputStream().use { load(it) } }
            storeFile = File(keyFile.parentFile, p.getProperty("storeFile"))
            storePassword = p.getProperty("password")
            keyAlias = p.getProperty("keyAlias")
            keyPassword = p.getProperty("password")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName(if (project.hasProperty("debugSign") || !keyFile.exists()) "debug" else "horizon")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets["main"].assets.srcDir(file("build/webassets"))
}

// bundle the Horizon web UI (the same files as the browser preview) into the APK
val copyWeb by tasks.registering(Sync::class) {
    val root = rootProject.projectDir.parentFile
    from(root) {
        include("horizon/**", "shared/**", "assets/athan.mp3", "assets/verses/*.webp", "assets/athan/*", "wallpapers/live/*.webp", "wallpapers/*.jpg", "wallpapers/ai/*.jpg")
    }
    into(layout.buildDirectory.dir("webassets/web"))
}
tasks.named("preBuild") { dependsOn(copyWeb) }

val missingKey = !keyFile.exists() && !project.hasProperty("debugSign")
tasks.matching { it.name == "assembleRelease" || it.name == "packageRelease" }.configureEach {
    doFirst { if (missingKey) throw GradleException("Horizon's signing key is missing. Put the \"Horizon signing key\" folder back in Documents, or build your own copy with -PdebugSign") }
}
