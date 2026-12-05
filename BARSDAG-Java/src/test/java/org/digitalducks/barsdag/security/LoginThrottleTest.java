package org.digitalducks.barsdag.security;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginThrottleTest {

    private static final String TILL = "192.168.1.20";

    private final MovableClock clock = new MovableClock(Instant.parse("2026-12-05T21:00:00Z"));
    private final LoginThrottle throttle = new LoginThrottle(3, Duration.ofMinutes(1), clock);

    @Test
    void locksAfterTooManyWrongPasswordsAndUnlocksLater() {
        failTimes(3, "anna", TILL);

        assertThatThrownBy(() -> throttle.check("anna", TILL))
                .isInstanceOf(TooManyLoginAttemptsException.class)
                .hasMessageContaining("60 seconds");

        clock.advance(Duration.ofSeconds(61));
        assertThatCode(() -> throttle.check("anna", TILL)).doesNotThrowAnyException();
    }

    @Test
    void usernamesAreMatchedCaseInsensitively() {
        failTimes(2, "Anna", TILL);
        throttle.failed(" anna ", TILL);

        assertThatThrownBy(() -> throttle.check("ANNA", TILL)).isInstanceOf(TooManyLoginAttemptsException.class);
    }

    @Test
    void otherDevicesAndAccountsAreNotAffected() {
        failTimes(3, "anna", TILL);

        assertThatCode(() -> throttle.check("anna", "192.168.1.21")).doesNotThrowAnyException();
        assertThatCode(() -> throttle.check("boss", TILL)).doesNotThrowAnyException();
    }

    @Test
    void aSuccessfulLoginStartsTheCountAgain() {
        failTimes(2, "anna", TILL);
        throttle.succeeded("anna", TILL);
        failTimes(2, "anna", TILL);

        assertThatCode(() -> throttle.check("anna", TILL)).doesNotThrowAnyException();
    }

    @Test
    void oldFailuresAreForgotten() {
        failTimes(2, "anna", TILL);
        clock.advance(Duration.ofHours(1));
        throttle.failed("anna", TILL);

        assertThatCode(() -> throttle.check("anna", TILL)).doesNotThrowAnyException();
    }

    @Test
    void afterALockoutOneMoreWrongPasswordDoesNotLockAgainStraightAway() {
        failTimes(3, "anna", TILL);
        clock.advance(Duration.ofMinutes(2));
        throttle.failed("anna", TILL);

        assertThatCode(() -> throttle.check("anna", TILL)).doesNotThrowAnyException();
    }

    private void failTimes(int times, String username, String address) {
        for (int i = 0; i < times; i++) {
            throttle.failed(username, address);
        }
    }

    private static final class MovableClock extends Clock {
        private Instant now;

        MovableClock(Instant start) {
            this.now = start;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
