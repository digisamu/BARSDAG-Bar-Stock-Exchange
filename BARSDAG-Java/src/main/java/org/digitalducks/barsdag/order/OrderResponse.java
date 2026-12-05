package org.digitalducks.barsdag.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * @param number the day's order number as shown at the bar, e.g. "007"
 */
public record OrderResponse(
        Long id,
        String number,
        LocalDateTime createdAt,
        String createdBy,
        String note,
        BigDecimal total,
        List<Line> items) {

    public record Line(Long drinkId, String drinkName, int quantity, BigDecimal unitPrice, BigDecimal lineTotal) {
    }

    static OrderResponse from(Order order) {
        List<Line> lines = order.getSales().stream()
                .map(sale -> new Line(sale.getDrink().getId(), sale.getDrinkName(), sale.getQuantity(),
                        sale.getUnitPrice(), sale.getLineTotal()))
                .toList();
        return new OrderResponse(order.getId(), "%03d".formatted(order.getNumber()), order.getCreatedAt(),
                order.getCreatedBy(), order.getNote(), order.getTotal(), lines);
    }
}
