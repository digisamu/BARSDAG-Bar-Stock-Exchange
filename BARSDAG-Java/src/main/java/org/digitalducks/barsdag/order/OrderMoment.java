package org.digitalducks.barsdag.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** When an order was taken and what it came to. */
public record OrderMoment(LocalDateTime createdAt, BigDecimal total) {
}
