package org.digitalducks.barsdag.drink;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Published inside the transaction that closed a business day.
 *
 * @param closedBy a username, or {@value DayCloseService#AUTOMATIC}
 */
public record DayClosedEvent(LocalDate day, LocalDateTime closedAt, String closedBy) {
}
