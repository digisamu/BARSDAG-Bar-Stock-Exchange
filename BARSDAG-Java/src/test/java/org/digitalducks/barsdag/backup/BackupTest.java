package org.digitalducks.barsdag.backup;

import com.jayway.jsonpath.JsonPath;
import org.digitalducks.barsdag.drink.DayCloseService;
import org.digitalducks.barsdag.support.MovableClock;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Runs on a real database file, since that is what gets backed up. */
@SpringBootTest(properties = {
        // Log files go here; the database and backups go to the fresh folder below
        "barsdag.data-dir=target/test-data",
        "barsdag.admin.username=boss",
        "barsdag.admin.password=boss-password",
        "barsdag.backup.keep=2",
        "barsdag.auto-close-day=false",
        "barsdag.pricing.adjust-interval=1h"
})
@AutoConfigureMockMvc
class BackupTest {

    @DynamicPropertySource
    static void freshDataFolder(DynamicPropertyRegistry registry) {
        // Absolute, because dynamic properties are applied after the app makes the data folder absolute
        Path folder = Path.of("target", "test-data", "backup-" + UUID.randomUUID()).toAbsolutePath();
        registry.add("barsdag.data-dir", folder::toString);
    }

    @TestConfiguration
    static class TestClock {
        @Bean
        @Primary
        MovableClock movableClock() {
            return new MovableClock(LocalDateTime.parse("2026-12-05T23:00:00"));
        }
    }

    @Autowired
    private BackupService backups;
    @Autowired
    private DayCloseService dayClose;
    @Autowired
    private MovableClock clock;
    @Autowired
    private MockMvc mvc;

    @Test
    void backsUpWhenTheDayIsClosedAndKeepsOnlyTheNewest() throws Exception {
        assertThat(backups.list()).isEmpty();

        backups.create();
        clock.advance(Duration.ofSeconds(1));
        backups.create();
        clock.advance(Duration.ofHours(4));
        dayClose.closeNow("boss");

        assertThat(backups.list()).extracting(BackupFile::name)
                .containsExactly("barsdag-20261206-030001.zip", "barsdag-20261205-230001.zip");

        String token = JsonPath.read(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"boss\",\"password\":\"boss-password\"}"))
                .andReturn().getResponse().getContentAsString(), "$.token");
        byte[] zip = mvc.perform(get("/api/backups/barsdag-20261206-030001.zip")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/zip"))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(entries(zip)).contains("barsdag.mv.db");

        mvc.perform(get("/api/backups/jwt.secret").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    private static List<String> entries(byte[] zip) throws IOException {
        List<String> names = new ArrayList<>();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry entry = in.getNextEntry(); entry != null; entry = in.getNextEntry()) {
                names.add(entry.getName());
            }
        }
        return names;
    }
}
