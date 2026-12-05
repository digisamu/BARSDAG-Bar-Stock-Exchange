package org.digitalducks.barsdag.drink;

import org.digitalducks.barsdag.config.BarsdagProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PricingEngineTest {

    private final PricingEngine pricing = new PricingEngine(new BarsdagProperties(
            "Test bar", "", false, 6,
            new BarsdagProperties.Admin("admin", "", false),
            new BarsdagProperties.Security("", Duration.ofHours(12)),
            new BarsdagProperties.Pricing(
                    new BigDecimal("0.02"), new BigDecimal("0.02"),
                    new BigDecimal("0.70"), new BigDecimal("1.30"),
                    Duration.ofMinutes(10), new BigDecimal("0.01"), 8, 3)));

    private Drink beer;
    private Drink wine;

    @BeforeEach
    void setUp() {
        beer = new Drink("Beer", null, new BigDecimal("4.00"));
        wine = new Drink("Wine", null, new BigDecimal("6.00"));
    }

    @Test
    void saleRaisesTheSoldDrinkAndLowersTheOthers() {
        pricing.applySale(beer, 1, List.of(beer, wine));

        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("4.08");
        assertThat(wine.getCurrentPrice()).isEqualByComparingTo("5.88");
    }

    @Test
    void everyUnitSoldCounts() {
        pricing.applySale(beer, 3, List.of(beer, wine));

        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("4.24"); // 4.00 * 1.02^3
        assertThat(wine.getCurrentPrice()).isEqualByComparingTo("5.65"); // 6.00 * 0.98^3
    }

    @Test
    void pricesStayBetweenFloorAndCeiling() {
        pricing.applySale(beer, 99, List.of(beer, wine));

        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("5.20"); // 4.00 * 1.30
        assertThat(wine.getCurrentPrice()).isEqualByComparingTo("4.20"); // 6.00 * 0.70
    }

    @Test
    void hotDrinkClimbsEachInterval() {
        assertThat(pricing.applyInterval(beer, 8)).isTrue();
        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("4.04");
    }

    @Test
    void quietDrinkAboveBaseDriftsDownButNotBelowBase() {
        beer.setCurrentPrice(new BigDecimal("4.02"));

        assertThat(pricing.applyInterval(beer, 0)).isTrue();
        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("4.00");
    }

    @Test
    void quietDrinkBelowBaseRecoversTowardBase() {
        beer.setCurrentPrice(new BigDecimal("3.00"));

        assertThat(pricing.applyInterval(beer, 0)).isTrue();
        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("3.03");
    }

    @Test
    void steadyDrinkDoesNotMove() {
        beer.setCurrentPrice(new BigDecimal("4.40"));

        assertThat(pricing.applyInterval(beer, 5)).isFalse();
        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("4.40");
    }

    @Test
    void closingTheDayRemembersTheLastPriceAndResetsToBase() {
        beer.setCurrentPrice(new BigDecimal("4.76"));

        pricing.closeDay(beer);

        assertThat(beer.getClosingPrice()).isEqualByComparingTo("4.76");
        assertThat(beer.getCurrentPrice()).isEqualByComparingTo("4.00");
    }
}
