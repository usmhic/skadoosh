import type { ExpoConfig } from "expo/config";

// Settings come from the environment at build time (see .env.example). CI passes the run number
// as the build number, so every upload to Google Play has a higher versionCode than the last.
const buildNumber = Number(
  process.env.MOBILE_BUILD_NUMBER ?? process.env.GITHUB_RUN_NUMBER ?? 1,
);
const scheme = process.env.EXPO_PUBLIC_APP_SCHEME || "skadoosh";
const androidPackage =
  process.env.ANDROID_PACKAGE_NAME || "com.osascloud.skadoosh.play";
const iosBundle =
  process.env.IOS_BUNDLE_IDENTIFIER || "com.osascloud.skadoosh.play";

const config: ExpoConfig = {
  name: "skadoosh",
  slug: "skadoosh-play",
  version: process.env.APP_VERSION || "0.1.0",
  scheme,
  icon: "./assets/icon.png",
  orientation: "default",
  userInterfaceStyle: "automatic",
  platforms: ["android", "ios", "web"],
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#FAF7F2",
  },
  android: {
    package: androidPackage,
    versionCode: buildNumber,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#FAF7F2",
    },
    // Only the network: no location, camera, contacts or storage.
    permissions: ["android.permission.INTERNET"],
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
    ],
  },
  ios: {
    bundleIdentifier: iosBundle,
    buildNumber: String(buildNumber),
    supportsTablet: true,
    usesAppleSignIn: true,
    config: { usesNonExemptEncryption: false },
  },
  plugins: ["expo-secure-store", "expo-web-browser"],
  extra: process.env.EAS_PROJECT_ID
    ? { eas: { projectId: process.env.EAS_PROJECT_ID } }
    : {},
};

export default config;
