package org.digitalducks.barsdag.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class AppConfig {

    /** The venue's local time. Injected everywhere instead of calling now() directly, so it can be fixed in tests. */
    @Bean
    public Clock clock() {
        return Clock.systemDefaultZone();
    }
}
