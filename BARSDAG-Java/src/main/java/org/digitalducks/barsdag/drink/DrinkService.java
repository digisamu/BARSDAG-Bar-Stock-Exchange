package org.digitalducks.barsdag.drink;

import org.digitalducks.barsdag.common.ApiException;
import org.digitalducks.barsdag.config.BarsdagProperties;
import org.digitalducks.barsdag.order.DrinkVolume;
import org.digitalducks.barsdag.order.SaleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.digitalducks.barsdag.drink.PricingEngine.money;

@Service
@Transactional
public class DrinkService {

    private static final Logger log = LoggerFactory.getLogger(DrinkService.class);

    private final DrinkRepository drinks;
    private final SaleRepository sales;
    private final PricingEngine pricing;
    private final Clock clock;
    private final Duration adjustInterval;

    public DrinkService(DrinkRepository drinks, SaleRepository sales, PricingEngine pricing, Clock clock,
                        BarsdagProperties properties) {
        this.drinks = drinks;
        this.sales = sales;
        this.pricing = pricing;
        this.clock = clock;
        this.adjustInterval = properties.pricing().adjustInterval();
    }

    @Transactional(readOnly = true)
    public List<DrinkResponse> menu() {
        return toResponses(drinks.findByActiveOrderByNameAsc(true));
    }

    @Transactional(readOnly = true)
    public List<DrinkResponse> archived() {
        return toResponses(drinks.findByActiveOrderByNameAsc(false));
    }

    @Transactional(readOnly = true)
    public DrinkResponse get(Long id) {
        return toResponse(drinks.findById(id).orElseThrow(() -> notFound(id)));
    }

    public DrinkResponse create(DrinkRequest request) {
        String name = request.name().strip();
        if (drinks.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("There is already a drink called " + name + ". Restore it from the archive instead.");
        }
        Drink drink = new Drink(name, blankToNull(request.description()), money(request.basePrice()));
        return toResponse(drinks.save(drink));
    }

    public DrinkResponse update(Long id, DrinkRequest request) {
        Drink drink = drinks.lockById(id).orElseThrow(() -> notFound(id));
        String name = request.name().strip();
        if (drinks.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw ApiException.conflict("There is already a drink called " + name + ".");
        }
        drink.setName(name);
        drink.setDescription(blankToNull(request.description()));

        BigDecimal basePrice = money(request.basePrice());
        boolean restored = Boolean.TRUE.equals(request.active()) && !drink.isActive();
        if (basePrice.compareTo(drink.getBasePrice()) != 0 || restored) {
            // A new base price (or a drink coming back from the archive) starts again from its base.
            drink.setBasePrice(basePrice);
            drink.setCurrentPrice(basePrice);
        }
        if (request.active() != null) {
            drink.setActive(request.active());
        }
        return toResponse(drink);
    }

    /** Takes a drink off the menu. It is archived rather than deleted so past sales keep their drink. */
    public void archive(Long id) {
        drinks.lockById(id).orElseThrow(() -> notFound(id)).setActive(false);
    }

    /** Ends the business day: every drink remembers its closing price and goes back to its base price. */
    public List<DrinkResponse> closeDay() {
        List<Drink> market = drinks.lockActive();
        market.forEach(pricing::closeDay);
        log.info("Day closed: {} drink prices reset to base", market.size());
        return toResponses(market.stream().sorted(Comparator.comparing(Drink::getName)).toList());
    }

    /** The periodic market move, run by {@link MarketScheduler}. */
    public void applyIntervalAdjustment() {
        LocalDateTime since = LocalDateTime.now(clock).minus(adjustInterval);
        Map<Long, Long> unitsSold = sales.unitsSoldPerDrinkSince(since).stream()
                .collect(Collectors.toMap(DrinkVolume::drinkId, DrinkVolume::units));
        int changed = 0;
        for (Drink drink : drinks.lockActive()) {
            if (pricing.applyInterval(drink, unitsSold.getOrDefault(drink.getId(), 0L))) {
                changed++;
            }
        }
        log.debug("Periodic price adjustment changed {} drink(s)", changed);
    }

    /** A starter menu for trying the app out, added only when there are no drinks at all. */
    public void addDemoDrinksIfEmpty() {
        if (drinks.count() > 0) {
            return;
        }
        drinks.saveAll(List.of(
                new Drink("Lager", "Draught lager, 0.5 l", new BigDecimal("4.00")),
                new Drink("IPA", "Hoppy pale ale, 0.4 l", new BigDecimal("5.00")),
                new Drink("Cider", "Dry apple cider, 0.4 l", new BigDecimal("4.50")),
                new Drink("Mojito", "Rum, lime, mint, soda", new BigDecimal("8.00")),
                new Drink("Gin & Tonic", "Gin, tonic, lime", new BigDecimal("7.50")),
                new Drink("Espresso", "Double shot", new BigDecimal("2.50")),
                new Drink("Lemonade", "House-made", new BigDecimal("3.00"))));
        log.info("Added demo drinks to the empty menu");
    }

    private List<DrinkResponse> toResponses(List<Drink> list) {
        return list.stream().map(this::toResponse).toList();
    }

    private DrinkResponse toResponse(Drink drink) {
        return DrinkResponse.from(drink, pricing);
    }

    private static ApiException notFound(Long id) {
        return ApiException.notFound("Drink " + id + " not found.");
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
