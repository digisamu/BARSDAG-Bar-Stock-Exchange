package org.digitalducks.barsdag.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.digitalducks.barsdag.config.BarsdagProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;

/**
 * Issues and checks the login tokens the staff app sends as {@code Authorization: Bearer <token>}.
 * Tokens are signed with a local secret; there is no external identity provider.
 */
@Component
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final int MIN_SECRET_BYTES = 32;

    private final SecretKey key;
    private final Duration ttl;
    private final Clock clock;

    public JwtService(BarsdagProperties properties, Clock clock) {
        this.key = signingKey(properties.security().jwtSecret());
        this.ttl = properties.security().tokenTtl();
        this.clock = clock;
    }

    public IssuedToken issue(String username) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(ttl);
        String token = Jwts.builder()
                .subject(username)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(key)
                .compact();
        return new IssuedToken(token, expiresAt);
    }

    /** The username in a valid, unexpired token, or empty for anything else. */
    public Optional<String> usernameFrom(String token) {
        try {
            String subject = Jwts.parser()
                    .verifyWith(key)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload()
                    .getSubject();
            return Optional.ofNullable(subject);
        } catch (JwtException | IllegalArgumentException ex) {
            log.debug("Rejected token: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    private static SecretKey signingKey(String secret) {
        if (secret.isBlank()) {
            log.info("barsdag.security.jwt-secret is not set: using a random key. Staff will log in again after a restart.");
            return Jwts.SIG.HS256.key().build();
        }
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "barsdag.security.jwt-secret must be at least " + MIN_SECRET_BYTES + " characters long");
        }
        return Keys.hmacShaKeyFor(bytes);
    }

    public record IssuedToken(String value, Instant expiresAt) {
    }
}
