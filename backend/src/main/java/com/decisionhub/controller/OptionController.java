
package com.decisionhub.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/options")
public class OptionController {

    @PostMapping
    public void addOption() {

        throw new ResponseStatusException(
                HttpStatus.GONE,
                "Options must be added during decision creation. "
                        + "Use POST /api/decisions."
        );
    }
}
