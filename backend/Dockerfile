# ---- build ----
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B -DskipTests package

# ---- runtime ----
FROM eclipse-temurin:21-jre
# DejaVu fonts render Cyrillic text in PDF receipts/reports; curl is used by the health check.
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core curl \
    && apt-get clean && useradd --system --uid 10001 voltconnect
WORKDIR /app
COPY --from=build /src/target/voltconnect-backend.jar app.jar
USER voltconnect
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=10 CMD curl -fs http://localhost:8080/actuator/health || exit 1
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
