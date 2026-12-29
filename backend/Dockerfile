# ---------- Build Stage ----------
    FROM maven:3.9-eclipse-temurin-17 AS builder
    WORKDIR /app
    
    # Copy Maven wrapper and pom first for dependency caching
    COPY mvnw .
    COPY .mvn .mvn
    COPY pom.xml .
    
    # Download dependencies (cached layer)
    RUN chmod +x mvnw && ./mvnw dependency:go-offline -B
    
    # Copy source and build the JAR
    COPY src ./src
    RUN ./mvnw clean package -DskipTests
    
    # ---------- Runtime Stage ----------
    FROM eclipse-temurin:17-jre
    WORKDIR /app
    
    # Copy the built JAR from the builder stage
    COPY --from=builder /app/target/*.jar app.jar
    
    # Expose port (Render injects PORT, but this documents it)
    EXPOSE 8080
    
    # Run the application
    ENTRYPOINT ["java", "-jar", "app.jar"]