package org.digitalducks.barsdag.day;

import org.digitalducks.barsdag.common.BusinessDay;
import org.digitalducks.barsdag.config.BarsdagProperties;
import org.digitalducks.barsdag.drink.Drink;
import org.digitalducks.barsdag.drink.DrinkRepository;
import org.digitalducks.barsdag.drink.DrinkResponse;
import org.digitalducks.barsdag.market.PriceHistory;
import org.digitalducks.barsdag.market.PricingEngine;
import org.digitalducks.barsdag.order.OrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Ends a business day: every drink remembers its closing price and goes back to its base price.
 * <p>
 * An admin can do it by hand at the end of the night. If nobody did, {@link DayCloseScheduler} does it once the
 * next business day has started, so every day opens at base prices even if the staff forget or the computer was off.
 */
@Service
@Transactional
public class DayCloseService {

    public static final String AUTOMATIC = "automatic";

    private static final Logger log = LoggerFactory.getLogger(DayCloseService.class);

    private final MarketStateRepository states;
    private final DrinkRepository drinks;
    private final OrderRepository orders;
    private final PricingEngine pricing;
    private final BusinessDay businessDay;
    private final ApplicationEventPublisher events;
    private final PriceHistory priceHistory;
    private final int historyDays;

    public DayCloseService(MarketStateRepository states, DrinkRepository drinks, OrderRepository orders,
                           PricingEngine pricing, BusinessDay businessDay, ApplicationEventPublisher events,
                           PriceHistory priceHistory, BarsdagProperties properties) {
        this.states = states;
        this.drinks = drinks;
        this.orders = orders;
        this.pricing = pricing;
        this.businessDay = businessDay;
        this.events = events;
        this.priceHistory = priceHistory;
        this.historyDays = properties.pricing().historyDays();
    }

    /** An admin closes the current business day. This always resets the prices. */
    public List<DrinkResponse> closeNow(String closedBy) {
        List<Drink> market = close(lockState(), businessDay.today(), closedBy);
        return market.stream()
                .sorted(Comparator.comparing(Drink::getName))
                .map(drink -> DrinkResponse.from(drink, pricing))
                .toList();
    }

    /**
     * Closes the previous business day unless it is already done: nothing happens if the day was closed by hand and
     * nothing was sold after that, or if a close already happened during the current business day.
     *
     * @return the day that was closed, if any
     */
    public Optional<LocalDate> closeIfDue() {
        MarketState state = lockState();
        LocalDateTime now = businessDay.now();
        LocalDate today = businessDay.dateOf(now);
        LocalDate yesterday = today.minusDays(1);

        if (state.getLastClosedAt() == null) {
            // First start: the prices are whatever they are; the first automatic close is tomorrow morning.
            state.record(yesterday, now, null);
            return Optional.empty();
        }
        if (!state.getLastClosedAt().isBefore(businessDay.startOf(today))) {
            return Optional.empty();
        }
        boolean closedByHand = !state.getLastClosedDay().isBefore(yesterday);
        if (closedByHand && !orders.existsByCreatedAtAfter(state.getLastClosedAt())) {
            return Optional.empty();
        }
        close(state, yesterday, AUTOMATIC);
        return Optional.of(yesterday);
    }

    private List<Drink> close(MarketState state, LocalDate day, String closedBy) {
        List<Drink> market = drinks.lockActive();
        Map<Long, BigDecimal> before = priceHistory.snapshot(market);
        market.forEach(pricing::closeDay);
        LocalDateTime now = businessDay.now();
        priceHistory.recordChanges(market, before, now);
        priceHistory.forgetBefore(now.minusDays(historyDays));
        state.record(day, now, closedBy);
        events.publishEvent(new DayClosedEvent(day, now, closedBy));
        log.info("Business day {} closed ({}): {} drink price(s) back to base", day, closedBy, market.size());
        return market;
    }

    private MarketState lockState() {
        return states.lock().orElseGet(() -> states.save(new MarketState()));
    }
}
