plugins {
    id("com.android.application")
}

android {
    namespace = "app.mhywa"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.mhywa"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    // Repo ini publik, jadi kunci tanda tangan rilis tidak pernah disimpan di sini.
    // APK rilis dibangun tanpa tanda tangan lalu ditandatangani terpisah oleh pemiliknya.
    buildTypes {
        release {
            isMinifyEnabled = false
            ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
        }
        debug {
            ndk { abiFilters += listOf("x86_64", "arm64-v8a") }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    // Mesin WhatsApp (Go) yang dibangun dengan gomobile
    implementation(files("libs/engine.aar"))
}
