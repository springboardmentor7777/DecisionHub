package com.decisionhub;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
@EnableScheduling
@SpringBootApplication
public class DecisionhubApiApplication {

	public static void main(String[] args) {
		SpringApplication.run(DecisionhubApiApplication.class, args);
	}

}
