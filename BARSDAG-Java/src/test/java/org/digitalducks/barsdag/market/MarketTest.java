package org.digitalducks.barsdag.market;

import com.jayway.jsonpath.JsonPath;
import org.digitalducks.barsdag.day.DayCloseService;
import org.digitalducks.barsdag.drink.DrinkRequest;
import org.digitalducks.barsdag.drink.DrinkService;
import org.digitalducks.barsdag.order.HourSales;
import org.digitalducks.barsdag.order.OrderService;
import org.digitalducks.barsdag.order.PlaceOrderRequest;
import org.digitalducks.barsdag.order.SalesSummary;
import org.digitalducks.barsdag.support.MovableClock;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "barsdag.data-dir=target/test-data",
        "spring.datasource.url=jdbc:h2:mem:barsdag-market;DB_CLOSE_DELAY=-1",
        "barsdag.admin.password=admin-password",
        "barsdag.auto-close-day=false",
        "barsdag.pricing.adjust-interval=1h"
})
@AutoConfigureMockMvc
class MarketTest {

    @TestConfiguration
    static class TestClock {
        @Bean
        @Primary
        MovableClock movableClock() {
            return new MovableClock(LocalDateTime.parse("2026-12-05T17:00:00"));
        }
    }

    @Autowired
    private MockMvc mvc;
    @Autowired
    private MovableClock clock;
    @Autowired
    private DrinkService drinkService;
    @Autowired
    private OrderService orders;
    @Autowired
    private DayCloseService dayClose;

    @Test
    void theBoardSeesTodaysPricesAndHowTheyMoved() throws Exception {
        long lager = drinkService.create(new DrinkRequest("Lager", null, new BigDecimal("4.00"), null)).id();
        long cola = drinkService.create(new DrinkRequest("Cola", null, new BigDecimal("2.00"), null)).id();

        String first = mvc.perform(get("/api/market"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.businessDay").value("2026-12-05"))
                .andExpect(jsonPath("$.sessionStart").value(millis("2026-12-05T06:00:00")))
                .andExpect(jsonPath("$.ticks.length()").value(2))
                .andReturn().getResponse().getContentAsString();
        long cursor = ((Number) JsonPath.read(first, "$.lastTickId")).longValue();

        at("2026-12-05T18:10:00");
        sell(lager, 2);

        // Only the two new price changes come back; the drinks show how far they moved since opening.
        mvc.perform(get("/api/market?after=" + cursor))
                .andExpect(jsonPath("$.ticks.length()").value(2))
                .andExpect(jsonPath("$.ticks[0].at").value(millis("2026-12-05T18:10:00")))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].openPrice").value(4.00))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].currentPrice").value(4.16))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].dayHigh").value(4.16))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].changePercent").value(4.0))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].unitsToday").value(2))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Cola')].dayLow").value(1.92))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Cola')].changePercent").value(-4.0));

        at("2026-12-05T20:30:00");
        sell(cola, 1);
        SalesSummary summary = orders.summary(LocalDate.parse("2026-12-05"));
        assertThat(summary.hours()).extracting(HourSales::hour).containsExactly(
                LocalDateTime.parse("2026-12-05T18:00"), LocalDateTime.parse("2026-12-05T19:00"),
                LocalDateTime.parse("2026-12-05T20:00"));
        assertThat(summary.hours()).extracting(HourSales::orders).containsExactly(1L, 0L, 1L);
        assertThat(summary.hours().get(0).revenue()).isEqualByComparingTo("8.00");

        // Closing the day starts a new session: back at base, no movement, an empty chart.
        at("2026-12-06T02:00:00");
        dayClose.closeNow("boss");
        mvc.perform(get("/api/market"))
                .andExpect(jsonPath("$.sessionStart").value(millis("2026-12-06T02:00:00")))
                .andExpect(jsonPath("$.ticks.length()").value(0))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].openPrice").value(4.00))
                .andExpect(jsonPath("$.drinks[?(@.name == 'Lager')].changePercent").value(0.0));
    }

    private void at(String moment) {
        clock.set(LocalDateTime.parse(moment));
    }

    private void sell(long drinkId, int quantity) {
        orders.place(new PlaceOrderRequest(null, List.of(new PlaceOrderRequest.Item(drinkId, quantity))), "anna");
    }

    private static long millis(String moment) {
        return LocalDateTime.parse(moment).toInstant(ZoneOffset.UTC).toEpochMilli();
    }
}
