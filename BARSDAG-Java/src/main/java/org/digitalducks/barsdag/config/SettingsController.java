package org.digitalducks.barsdag.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public venue settings the board and staff pages need for display. */
@RestController
public class SettingsController {

    private final BarsdagProperties properties;

    public SettingsController(BarsdagProperties properties) {
        this.properties = properties;
    }

    @GetMapping("/api/settings")
    public Settings settings() {
        return new Settings(properties.barName(), properties.currency());
    }

    public record Settings(String barName, String currency) {
    }
}
