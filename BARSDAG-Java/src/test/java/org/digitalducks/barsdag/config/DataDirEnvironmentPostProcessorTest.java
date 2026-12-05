package org.digitalducks.barsdag.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;

import java.nio.file.Path;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DataDirEnvironmentPostProcessorTest {

    @Test
    void aRelativeDataFolderBecomesAbsoluteEverywhereItIsUsed() {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().addFirst(new MapPropertySource("test", Map.of(
                "barsdag.data-dir", "data",
                "spring.datasource.url", "jdbc:h2:file:${barsdag.data-dir}/barsdag")));

        new DataDirEnvironmentPostProcessor().postProcessEnvironment(environment, new SpringApplication());

        String expected = Path.of("data").toAbsolutePath().toString();
        assertThat(environment.getProperty("barsdag.data-dir")).isEqualTo(expected);
        assertThat(environment.getProperty("spring.datasource.url")).isEqualTo("jdbc:h2:file:" + expected + "/barsdag");
    }
}
