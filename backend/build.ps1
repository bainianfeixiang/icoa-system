$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.11.10-hotspot"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
$mvn = "C:\Program Files\JetBrains\IntelliJ IDEA 2025.2\plugins\maven\lib\maven3\bin\mvn.cmd"
& $mvn -f "C:\Users\world\icoa-system\backend\pom.xml" clean package -DskipTests -q 2>&1
Write-Output "BUILD_EXIT_CODE=$LASTEXITCODE"
