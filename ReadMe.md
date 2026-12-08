> cd /d D:\MotoVault_app\android

> gradlew assembleRelease

> npx tsc --noEmit
> 
```ts
# android/app/build.gradle
externalNativeBuild {
cmake {
version "3.31.6"
}
}
```

```ts 
# android/Gradle.properties
org.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m
```