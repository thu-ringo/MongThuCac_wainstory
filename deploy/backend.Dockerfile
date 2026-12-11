FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY backend/pom.xml ./pom.xml
COPY backend/src ./src
RUN mvn -B -DskipTests package
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN mkdir -p /app/runtime/covers && chown -R 10001:10001 /app
COPY --from=build --chown=10001:10001 /build/target/cham-trang-api-0.1.0.jar /app/api.jar
USER 10001:10001
EXPOSE 8090
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=65", "-jar", "/app/api.jar"]
