package org.digitalducks.barsdag.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Orders taken in one clock hour, e.g. 22:00-22:59. */
public record HourSales(LocalDateTime hour, long orders, BigDecimal revenue) {
}
