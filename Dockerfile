# ==============================================================================
# AUREVIA — Production Multi-Stage Dockerfile (Java 21)
# Optimized for Oracle Cloud Infrastructure Always Free Compute (ARM64 & AMD64)
# ==============================================================================

# Stage 1: Build with Maven and Eclipse Temurin JDK 21
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app

# Cache Maven dependencies first for faster rebuilds
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy application source and package JAR
COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Minimal Runtime Image (Eclipse Temurin JRE 21)
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

# Install curl for container health checks and create non-root user
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system aurevia \
    && useradd --system --gid aurevia --home-dir /app --shell /sbin/nologin aurevia

# Copy packaged artifact
COPY --from=build /app/target/aurevia.jar /app/app.jar
RUN chown -R aurevia:aurevia /app

USER aurevia

EXPOSE 8080

# Sensible container-aware JVM memory defaults (override via JAVA_OPTS in .env)
ENV JAVA_OPTS="-XX:MaxRAMPercentage=70.0 -XX:InitialRAMPercentage=25.0 -XX:+UseG1GC -Djava.security.egd=file:/dev/./urandom"
ENV PORT=8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fsS http://127.0.0.1:${PORT}/api/health > /dev/null || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -Dserver.port=${PORT} -jar /app/app.jar"]
