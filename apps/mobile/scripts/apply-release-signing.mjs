// After `npx expo prebuild -p android`, point release builds at the upload
// keystore. The android/ directory is generated and not committed.
//
//   TRAZIM_UPLOAD_CREDENTIALS=/path/to/credentials.txt node scripts/apply-release-signing.mjs
//
// The credentials file is Java properties: alias, storePassword, keyPassword,
// keystoreFile (absolute, or relative to the credentials file).
// PKCS12 uses one password: keyPassword must equal storePassword.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const gradlePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../android/app/build.gradle",
);
let src = readFileSync(gradlePath, "utf8");
if (src.includes("TRAZIM_UPLOAD_CREDENTIALS")) {
  console.log("release signing already configured");
  process.exit(0);
}

const releaseConfig = `
        release {
            def credsPath = System.getenv("TRAZIM_UPLOAD_CREDENTIALS")
            def creds = new Properties()
            if (credsPath) {
                file(credsPath).withInputStream { creds.load(it) }
            }
            def keystoreName = creds.getProperty("keystoreFile")
            if (keystoreName) {
                def store = new File(keystoreName)
                if (!store.isAbsolute()) {
                    store = new File(file(credsPath).parentFile, keystoreName)
                }
                storeFile store
                storePassword creds.getProperty("storePassword")
                keyAlias creds.getProperty("alias")
                keyPassword creds.getProperty("keyPassword")
            }
        }`;

const debugBlock = "keyPassword 'android'\n        }\n    }";
if (!src.includes(debugBlock)) {
  throw new Error("Could not find the debug signingConfig block");
}
src = src.replace(
  debugBlock,
  `keyPassword 'android'\n        }${releaseConfig}\n    }`,
);

const releaseLine = "signingConfig signingConfigs.debug";
const first = src.indexOf(releaseLine);
const second = src.indexOf(releaseLine, first + 1);
if (second < 0)
  throw new Error("Could not find the release signingConfig line");
src =
  src.slice(0, second) +
  'signingConfig System.getenv("TRAZIM_UPLOAD_CREDENTIALS") ? signingConfigs.release : signingConfigs.debug' +
  src.slice(second + releaseLine.length);

src += `
tasks.matching { it.name == "assembleRelease" || it.name == "bundleRelease" }.configureEach { task ->
    task.doFirst {
        if (!System.getenv("TRAZIM_UPLOAD_CREDENTIALS")) {
            throw new GradleException("TRAZIM_UPLOAD_CREDENTIALS must point at the upload keystore credentials before a release build.")
        }
    }
}
`;

writeFileSync(gradlePath, src);
console.log("configured release signing in android/app/build.gradle");
