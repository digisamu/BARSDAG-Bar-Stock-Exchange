package org.digitalducks.barsdag.drink;

import org.digitalducks.barsdag.config.BarsdagProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;

/**
 * Closes the previous business day by itself when {@code barsdag.auto-close-day} is on: right after startup, and
 * then every few minutes (so a computer that was asleep at the start hour still catches up when it wakes).
 */
@Component
public class DayCloseScheduler {

    private static final Logger log = LoggerFactory.getLogger(DayCloseScheduler.class);

    private final DayCloseService dayClose;
    private final boolean enabled;

    public DayCloseScheduler(DayCloseService dayClose, BarsdagProperties properties) {
        this.dayClose = dayClose;
        this.enabled = properties.autoCloseDay();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void atStartup() {
        closeIfDue();
    }

    @Scheduled(initialDelay = 5, fixedDelay = 5, timeUnit = TimeUnit.MINUTES)
    public void closeIfDue() {
        if (!enabled) {
            return;
        }
        try {
            dayClose.closeIfDue();
        } catch (RuntimeException ex) {
            log.error("Could not close the business day automatically; trying again in 5 minutes", ex);
        }
    }
}
