package com.decisionhub.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/pros-cons")
public class ProsConsController {

    @PostMapping
    public void addProsCons() {

        throw new ResponseStatusException(
                HttpStatus.GONE,
                "Use PUT /api/decisions/{id}/comparison"
        );
    }
}