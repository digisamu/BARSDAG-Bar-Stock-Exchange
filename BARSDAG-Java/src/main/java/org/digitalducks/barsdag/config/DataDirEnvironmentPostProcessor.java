package org.digitalducks.barsdag.config;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.nio.file.Path;
import java.util.Map;

/**
 * Turns {@code barsdag.data-dir} into an absolute path before anything uses it. The embedded database refuses
 * relative folders such as {@code data} (only {@code ./data} works), and log and backup paths are clearer too.
 */
public class DataDirEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    static final String PROPERTY = "barsdag.data-dir";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String dataDir = environment.getProperty(PROPERTY);
        if (dataDir == null || dataDir.isBlank()) {
            return;
        }
        String absolute = Path.of(dataDir.strip()).toAbsolutePath().normalize().toString();
        if (!absolute.equals(dataDir)) {
            environment.getPropertySources().addFirst(new MapPropertySource("barsdagDataDir", Map.of(PROPERTY, absolute)));
        }
    }

    @Override
    public int getOrder() {
        // After application.properties and environment variables have been loaded.
        return ConfigDataEnvironmentPostProcessor.ORDER + 1;
    }
}
