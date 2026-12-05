package org.digitalducks.barsdag.security;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private static final Duration TTL = Duration.ofHours(12);
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-05T20:00:00Z"), ZoneOffset.UTC);

    @TempDir
    Path dataDir;

    @Test
    void staffStayLoggedInAcrossRestarts() {
        String token = new JwtService("", TTL, dataDir, clock).issue("anna").value();

        JwtService afterRestart = new JwtService("", TTL, dataDir, clock);

        assertThat(afterRestart.usernameFrom(token)).contains("anna");
        assertThat(dataDir.resolve(JwtService.KEY_FILE)).exists();
    }

    @Test
    void tokensFromAnotherInstallationAreRejected(@TempDir Path otherDataDir) {
        String token = new JwtService("", TTL, otherDataDir, clock).issue("anna").value();

        assertThat(new JwtService("", TTL, dataDir, clock).usernameFrom(token)).isEmpty();
    }

    @Test
    void expiredTokensAreRejected() {
        String token = new JwtService("", TTL, dataDir, clock).issue("anna").value();

        Clock nextDay = Clock.offset(clock, TTL.plusMinutes(1));
        assertThat(new JwtService("", TTL, dataDir, nextDay).usernameFrom(token)).isEmpty();
    }

    @Test
    void aConfiguredSecretMustBeLongEnough() {
        assertThatThrownBy(() -> new JwtService("too-short", TTL, dataDir, clock))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void garbageIsNotAToken() {
        assertThat(new JwtService("", TTL, dataDir, clock).usernameFrom("not-a-token")).isEmpty();
    }
}
