package org.digitalducks.barsdag.security;

import org.digitalducks.barsdag.config.BarsdagProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Slows down password guessing: after {@code max-failed-logins} wrong passwords in a row for the same username from
 * the same address, that pair is locked out for {@code login-lockout}. Other devices, and other accounts, are not
 * affected, so a guest cannot lock the bartenders out of the till.
 * <p>
 * Kept in memory: a restart clears it, which is fine for slowing down guessing.
 */
@Component
public class LoginThrottle {

    /** Forget failures this long after the last one, unless locked. */
    private static final Duration MEMORY = Duration.ofMinutes(15);
    /** Tidy up once the map grows past this many entries (someone trying lots of usernames). */
    private static final int TIDY_ABOVE = 1_000;

    private static final Logger log = LoggerFactory.getLogger(LoginThrottle.class);

    private final int maxFailures;
    private final Duration lockout;
    private final Clock clock;
    private final Map<Key, Failures> failures = new ConcurrentHashMap<>();

    @Autowired
    public LoginThrottle(BarsdagProperties properties, Clock clock) {
        this(properties.security().maxFailedLogins(), properties.security().loginLockout(), clock);
    }

    public LoginThrottle(int maxFailures, Duration lockout, Clock clock) {
        this.maxFailures = maxFailures;
        this.lockout = lockout;
        this.clock = clock;
    }

    /** Throws if this username is locked out on this address. */
    public void check(String username, String address) {
        Failures entry = failures.get(new Key(username, address));
        Instant now = clock.instant();
        if (entry != null && entry.lockedUntil() != null && now.isBefore(entry.lockedUntil())) {
            throw new TooManyLoginAttemptsException(Duration.between(now, entry.lockedUntil()));
        }
    }

    public void failed(String username, String address) {
        Instant now = clock.instant();
        Key key = new Key(username, address);
        Failures updated = failures.compute(key, (k, previous) -> {
            boolean fresh = previous == null
                    || (previous.lockedUntil() != null && !now.isBefore(previous.lockedUntil()))
                    || previous.last().plus(MEMORY).isBefore(now);
            int count = fresh ? 1 : previous.count() + 1;
            Instant lockedUntil = count >= maxFailures ? now.plus(lockout) : null;
            return new Failures(count, now, lockedUntil);
        });
        if (updated.lockedUntil() != null) {
            log.warn("{} wrong passwords for \"{}\" from {}: locked for {}",
                    updated.count(), key.username(), key.address(), lockout);
        }
        if (failures.size() > TIDY_ABOVE) {
            failures.values().removeIf(entry -> entry.isStale(now));
        }
    }

    public void succeeded(String username, String address) {
        failures.remove(new Key(username, address));
    }

    private record Key(String username, String address) {
        Key {
            username = username.strip().toLowerCase(Locale.ROOT);
        }
    }

    private record Failures(int count, Instant last, Instant lockedUntil) {
        boolean isStale(Instant now) {
            return (lockedUntil == null || !now.isBefore(lockedUntil)) && last.plus(MEMORY).isBefore(now);
        }
    }
}
