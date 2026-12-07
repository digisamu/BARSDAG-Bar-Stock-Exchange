package org.digitalducks.barsdag.market;

import org.digitalducks.barsdag.common.BusinessDay;
import org.digitalducks.barsdag.config.BarsdagProperties;
import org.digitalducks.barsdag.drink.Drink;
import org.digitalducks.barsdag.drink.DrinkRepository;
import org.digitalducks.barsdag.day.MarketState;
import org.digitalducks.barsdag.day.MarketStateRepository;
import org.digitalducks.barsdag.order.DrinkSales;
import org.digitalducks.barsdag.order.SaleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Builds the price board's view of the market: prices, today's movement and the price history for the charts. */
@Service
@Transactional(readOnly = true)
public class MarketService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final DrinkRepository drinks;
    private final PriceTickRepository ticks;
    private final SaleRepository sales;
    private final MarketStateRepository states;
    private final PricingEngine pricing;
    private final BusinessDay businessDay;
    private final Clock clock;
    private final BarsdagProperties properties;

    public MarketService(DrinkRepository drinks, PriceTickRepository ticks, SaleRepository sales,
                         MarketStateRepository states, PricingEngine pricing, BusinessDay businessDay, Clock clock,
                         BarsdagProperties properties) {
        this.drinks = drinks;
        this.ticks = ticks;
        this.sales = sales;
        this.states = states;
        this.pricing = pricing;
        this.businessDay = businessDay;
        this.clock = clock;
        this.properties = properties;
    }

    public MarketResponse market(long after) {
        LocalDateTime now = businessDay.now();
        LocalDate today = businessDay.dateOf(now);
        LocalDateTime sessionStart = sessionStart(today);

        List<PriceTick> sessionTicks = ticks.findByRecordedAtAfterAndIdGreaterThanOrderByIdAsc(sessionStart, after);
        Map<Long, BigDecimal> open = ticks.lastPricesAt(sessionStart).stream()
                .collect(Collectors.toMap(PriceTick::getDrinkId, PriceTick::getPrice));
        Map<Long, PriceRange> ranges = ticks.rangesSince(sessionStart).stream()
                .collect(Collectors.toMap(PriceRange::drinkId, Function.identity()));
        Map<Long, Long> units = new HashMap<>();
        for (DrinkSales line : sales.salesPerDrinkOn(today)) {
            units.put(line.drinkId(), line.unitsSold());
        }

        List<MarketResponse.MarketDrink> board = drinks.findByActiveOrderByNameAsc(true).stream()
                .map(drink -> describe(drink, openPrice(drink, open, sessionStart), ranges.get(drink.getId()),
                        units.getOrDefault(drink.getId(), 0L)))
                .toList();
        List<MarketResponse.Tick> changes = sessionTicks.stream()
                .map(tick -> new MarketResponse.Tick(tick.getId(), tick.getDrinkId(), epochMillis(tick.getRecordedAt()),
                        tick.getPrice()))
                .toList();
        return new MarketResponse(properties.barName(), properties.currency(), today, epochMillis(sessionStart),
                epochMillis(now), board, changes, Math.max(after, ticks.lastId()));
    }

    /** Trading starts at the start of the business day, or later if the day was closed by hand after that. */
    private LocalDateTime sessionStart(LocalDate today) {
        LocalDateTime start = businessDay.startOf(today);
        LocalDateTime lastClose = states.findById(1L).map(MarketState::getLastClosedAt).orElse(null);
        return lastClose != null && lastClose.isAfter(start) ? lastClose : start;
    }

    /** The price at the start of the session; a drink added later opened at the first price it had. */
    private BigDecimal openPrice(Drink drink, Map<Long, BigDecimal> openPrices, LocalDateTime sessionStart) {
        BigDecimal open = openPrices.get(drink.getId());
        if (open != null) {
            return open;
        }
        return ticks.findFirstByDrinkIdAndRecordedAtAfterOrderByIdAsc(drink.getId(), sessionStart)
                .map(PriceTick::getPrice)
                .orElse(drink.getCurrentPrice());
    }

    private MarketResponse.MarketDrink describe(Drink drink, BigDecimal open, PriceRange range, long unitsToday) {
        BigDecimal current = drink.getCurrentPrice();
        BigDecimal low = min(open, current, range == null ? null : range.low());
        BigDecimal high = max(open, current, range == null ? null : range.high());
        BigDecimal change = open.signum() == 0 ? BigDecimal.ZERO
                : current.subtract(open).multiply(HUNDRED).divide(open, 1, RoundingMode.HALF_UP);
        return new MarketResponse.MarketDrink(drink.getId(), drink.getName(), drink.getDescription(),
                drink.getBasePrice(), current, open, low, high, pricing.floorOf(drink), pricing.ceilingOf(drink),
                change, unitsToday);
    }

    private static BigDecimal min(BigDecimal a, BigDecimal b, BigDecimal c) {
        BigDecimal low = a.min(b);
        return c == null ? low : low.min(c);
    }

    private static BigDecimal max(BigDecimal a, BigDecimal b, BigDecimal c) {
        BigDecimal high = a.max(b);
        return c == null ? high : high.max(c);
    }

    private long epochMillis(LocalDateTime moment) {
        return moment.atZone(clock.getZone()).toInstant().toEpochMilli();
    }
}
