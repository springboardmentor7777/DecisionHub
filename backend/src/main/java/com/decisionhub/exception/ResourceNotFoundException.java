package com.decisionhub.exception;

/**
 * Thrown when a requested domain entity cannot be found (mapped to HTTP 404).
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
