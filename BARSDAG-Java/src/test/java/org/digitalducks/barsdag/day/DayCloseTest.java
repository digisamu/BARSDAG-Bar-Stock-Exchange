package org.digitalducks.barsdag.day;

import org.digitalducks.barsdag.drink.Drink;
import org.digitalducks.barsdag.drink.DrinkRepository;
import org.digitalducks.barsdag.order.OrderService;
import org.digitalducks.barsdag.order.PlaceOrderRequest;
import org.digitalducks.barsdag.support.MovableClock;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.digitalducks.barsdag.day.DayCloseService.AUTOMATIC;

/** Business days start at 06:00 (the default), and the clock is moved by hand. */
@SpringBootTest(properties = {
        "barsdag.data-dir=target/test-data",
        "spring.datasource.url=jdbc:h2:mem:barsdag-day-close;DB_CLOSE_DELAY=-1",
        "barsdag.admin.password=admin-password",
        "barsdag.auto-close-day=false",
        "barsdag.pricing.adjust-interval=1h"
})
@RecordApplicationEvents
class DayCloseTest {

    @TestConfiguration
    static class TestClock {
        @Bean
        @Primary
        MovableClock movableClock() {
            return new MovableClock(LocalDateTime.parse("2026-12-05T20:00:00"));
        }
    }

    @Autowired
    private MovableClock clock;
    @Autowired
    private DayCloseService dayClose;
    @Autowired
    private OrderService orders;
    @Autowired
    private DrinkRepository drinks;
    @Autowired
    private ApplicationEvents events;

    @Test
    void everyDayOpensAtBasePrices() {
        long lager = drinks.save(new Drink("Lager", null, new BigDecimal("4.00"))).getId();

        // The very first start only sets the starting point.
        assertThat(dayClose.closeIfDue()).isEmpty();

        sell(lager, 2);
        at("2026-12-06T02:00"); // still the night of the 5th
        assertThat(dayClose.closeIfDue()).isEmpty();
        assertThat(price(lager)).isEqualByComparingTo("4.16");

        // Nobody closed the 5th: it is closed by itself once the 6th has started, and only once.
        at("2026-12-06T06:05");
        assertThat(dayClose.closeIfDue()).contains(LocalDate.parse("2026-12-05"));
        assertThat(price(lager)).isEqualByComparingTo("4.00");
        assertThat(closingPrice(lager)).isEqualByComparingTo("4.16");
        assertThat(dayClose.closeIfDue()).isEmpty();

        // Closed by hand at the end of the night with nothing sold after: left alone in the morning.
        at("2026-12-06T22:00");
        sell(lager, 1);
        at("2026-12-07T02:00");
        dayClose.closeNow("boss");
        assertThat(closingPrice(lager)).isEqualByComparingTo("4.08");
        at("2026-12-07T06:05");
        assertThat(dayClose.closeIfDue()).isEmpty();
        assertThat(closingPrice(lager)).isEqualByComparingTo("4.08");

        // Closed by hand, but a late sale came in afterwards: closed again in the morning.
        at("2026-12-07T23:00");
        sell(lager, 1);
        at("2026-12-08T01:00");
        dayClose.closeNow("boss");
        at("2026-12-08T03:00");
        sell(lager, 1);
        at("2026-12-08T06:05");
        assertThat(dayClose.closeIfDue()).contains(LocalDate.parse("2026-12-07"));
        assertThat(price(lager)).isEqualByComparingTo("4.00");

        // The computer was off for a few days: one catch-up close when it is back.
        at("2026-12-11T19:00");
        assertThat(dayClose.closeIfDue()).contains(LocalDate.parse("2026-12-10"));
        assertThat(dayClose.closeIfDue()).isEmpty();

        assertThat(events.stream(DayClosedEvent.class).map(DayClosedEvent::closedBy))
                .containsExactly(AUTOMATIC, "boss", "boss", AUTOMATIC, AUTOMATIC);
    }

    private void at(String moment) {
        clock.set(LocalDateTime.parse(moment));
    }

    private void sell(long drinkId, int quantity) {
        orders.place(new PlaceOrderRequest(null, List.of(new PlaceOrderRequest.Item(drinkId, quantity))), "anna");
    }

    private BigDecimal price(long drinkId) {
        return drinks.findById(drinkId).orElseThrow().getCurrentPrice();
    }

    private BigDecimal closingPrice(long drinkId) {
        return drinks.findById(drinkId).orElseThrow().getClosingPrice();
    }
}
