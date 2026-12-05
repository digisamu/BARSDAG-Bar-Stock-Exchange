package org.digitalducks.barsdag.security;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.digitalducks.barsdag.config.BarsdagProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Optional;

/**
 * Issues and checks the login tokens the staff app sends as {@code Authorization: Bearer <token>}.
 * Tokens are signed with a local key; there is no external identity provider.
 * <p>
 * The key is {@code barsdag.security.jwt-secret} if set, otherwise one generated on first start and kept in
 * {@code <data-dir>/jwt.secret}, so staff stay logged in when the app restarts.
 */
@Component
public class JwtService {

    static final String KEY_FILE = "jwt.secret";

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final int MIN_SECRET_BYTES = 32;
    private static final int GENERATED_KEY_BYTES = 64;

    private final SecretKey key;
    private final Duration ttl;
    private final Clock clock;

    @Autowired
    public JwtService(BarsdagProperties properties, Clock clock) {
        this(properties.security().jwtSecret(), properties.security().tokenTtl(), Path.of(properties.dataDir()), clock);
    }

    public JwtService(String configuredSecret, Duration ttl, Path dataDir, Clock clock) {
        this.key = configuredSecret.isBlank() ? storedKey(dataDir) : configuredKey(configuredSecret);
        this.ttl = ttl;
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

    private static SecretKey configuredKey(String secret) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "barsdag.security.jwt-secret must be at least " + MIN_SECRET_BYTES + " characters long");
        }
        return Keys.hmacShaKeyFor(bytes);
    }

    private static SecretKey storedKey(Path dataDir) {
        Path file = dataDir.resolve(KEY_FILE);
        try {
            if (Files.exists(file)) {
                byte[] stored = Base64.getDecoder().decode(Files.readString(file).strip());
                if (stored.length >= MIN_SECRET_BYTES) {
                    return Keys.hmacShaKeyFor(stored);
                }
                log.warn("{} is too short; replacing it (everyone has to log in again)", file);
            }
            byte[] generated = new byte[GENERATED_KEY_BYTES];
            new SecureRandom().nextBytes(generated);
            Files.createDirectories(dataDir);
            Files.writeString(file, Base64.getEncoder().encodeToString(generated));
            restrictToOwner(file);
            log.info("Created the login signing key {}", file.toAbsolutePath());
            return Keys.hmacShaKeyFor(generated);
        } catch (IOException | IllegalArgumentException ex) {
            log.warn("Cannot use {} ({}): using a temporary key, so staff will log in again after a restart",
                    file.toAbsolutePath(), ex.getMessage());
            return Jwts.SIG.HS256.key().build();
        }
    }

    private static void restrictToOwner(Path file) throws IOException {
        if (file.getFileSystem().supportedFileAttributeViews().contains("posix")) {
            Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-------"));
        }
    }

    public record IssuedToken(String value, Instant expiresAt) {
    }
}
