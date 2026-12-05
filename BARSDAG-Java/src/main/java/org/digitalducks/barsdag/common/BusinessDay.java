package org.digitalducks.barsdag.common;

import org.digitalducks.barsdag.config.BarsdagProperties;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * A bar's "day" does not end at midnight. With a start hour of 6, everything sold
 * between 06:00 today and 05:59 tomorrow belongs to today.
 */
@Component
public class BusinessDay {

    private final Clock clock;
    private final int startHour;

    public BusinessDay(Clock clock, BarsdagProperties properties) {
        this.clock = clock;
        this.startHour = properties.businessDayStartHour();
    }

    public LocalDateTime now() {
        return LocalDateTime.now(clock);
    }

    public LocalDate today() {
        return dateOf(now());
    }

    public LocalDate dateOf(LocalDateTime moment) {
        return moment.minusHours(startHour).toLocalDate();
    }

    public LocalDateTime startOf(LocalDate day) {
        return day.atTime(startHour, 0);
    }

    public LocalDateTime endOf(LocalDate day) {
        return startOf(day).plusDays(1);
    }
}
