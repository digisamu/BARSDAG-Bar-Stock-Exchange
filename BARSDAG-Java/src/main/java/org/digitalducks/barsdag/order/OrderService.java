package org.digitalducks.barsdag.order;

import org.digitalducks.barsdag.common.ApiException;
import org.digitalducks.barsdag.common.BusinessDay;
import org.digitalducks.barsdag.drink.Drink;
import org.digitalducks.barsdag.drink.DrinkRepository;
import org.digitalducks.barsdag.market.PriceHistory;
import org.digitalducks.barsdag.market.PricingEngine;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);
    private static final int MAX_LIST_SIZE = 200;

    private final OrderRepository orders;
    private final SaleRepository sales;
    private final DrinkRepository drinks;
    private final PricingEngine pricing;
    private final BusinessDay businessDay;
    private final PriceHistory priceHistory;

    public OrderService(OrderRepository orders, SaleRepository sales, DrinkRepository drinks, PricingEngine pricing,
                        BusinessDay businessDay, PriceHistory priceHistory) {
        this.orders = orders;
        this.sales = sales;
        this.drinks = drinks;
        this.pricing = pricing;
        this.businessDay = businessDay;
        this.priceHistory = priceHistory;
    }

    /**
     * Sells the drinks of an order. Each line is charged the drink's current price, then the
     * market moves before the next line, exactly as if they had been rung up one after another.
     */
    public OrderResponse place(PlaceOrderRequest request, String username) {
        Map<Long, Integer> quantities = new LinkedHashMap<>();
        request.items().forEach(item -> quantities.merge(item.drinkId(), item.quantity(), Integer::sum));

        // Locks every price until this order is committed, so concurrent sales are applied one at a time.
        List<Drink> market = drinks.lockActive();
        Map<Long, Drink> menu = market.stream().collect(Collectors.toMap(Drink::getId, Function.identity()));
        Map<Long, BigDecimal> pricesBefore = priceHistory.snapshot(market);

        LocalDateTime now = businessDay.now();
        LocalDate day = businessDay.dateOf(now);
        Order order = new Order(orders.lastNumberOn(day) + 1, day, now, username, blankToNull(request.note()));

        quantities.forEach((drinkId, quantity) -> {
            Drink drink = menu.get(drinkId);
            if (drink == null) {
                throw ApiException.badRequest("Drink " + drinkId + " is not on the menu.");
            }
            order.addSale(new Sale(drink, quantity, drink.getCurrentPrice(), now));
            pricing.applySale(drink, quantity, market);
        });

        Order saved = orders.save(order);
        priceHistory.recordChanges(market, pricesBefore, now);
        log.info("Order {} by {}: {} line(s), total {}", saved.getNumber(), username, saved.getSales().size(),
                saved.getTotal());
        return OrderResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> latest(int limit) {
        int size = Math.clamp(limit, 1, MAX_LIST_SIZE);
        return orders.findAllByOrderByIdDesc(PageRequest.ofSize(size)).stream().map(OrderResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse get(Long id) {
        return OrderResponse.from(find(id));
    }

    /**
     * Cancels a mistaken order. It stays on record (who voided it and when) but no longer counts as a sale.
     * Prices are not rolled back: the market has moved on since.
     */
    public OrderResponse voidOrder(Long id, String username) {
        Order order = find(id);
        if (order.isVoided()) {
            throw ApiException.conflict("Order " + OrderResponse.format(order.getNumber()) + " is already voided.");
        }
        order.markVoided(businessDay.now(), username);
        log.info("Order {} of {} ({}) voided by {}", order.getNumber(), order.getBusinessDate(), order.getTotal(),
                username);
        return OrderResponse.from(order);
    }

    @Transactional(readOnly = true)
    public SalesSummary summary(LocalDate day) {
        LocalDate date = day != null ? day : businessDay.today();
        List<DrinkSales> perDrink = sales.salesPerDrinkOn(date);
        long units = perDrink.stream().mapToLong(DrinkSales::unitsSold).sum();
        BigDecimal revenue = perDrink.stream().map(DrinkSales::revenue).reduce(BigDecimal.ZERO, BigDecimal::add);
        OrderTotals voided = orders.voidedTotalsOn(date);
        return new SalesSummary(date, businessDay.startOf(date), businessDay.endOf(date),
                orders.totalsOn(date).count(), units, PricingEngine.money(revenue),
                voided.count(), PricingEngine.money(voided.total()), perDrink, perHour(date));
    }

    /** Orders and revenue per clock hour, from the first to the last hour with a sale, empty hours included. */
    private List<HourSales> perHour(LocalDate day) {
        TreeMap<LocalDateTime, List<OrderMoment>> byHour = orders.momentsOn(day).stream()
                .collect(Collectors.groupingBy(moment -> moment.createdAt().truncatedTo(ChronoUnit.HOURS),
                        TreeMap::new, Collectors.toList()));
        if (byHour.isEmpty()) {
            return List.of();
        }
        List<HourSales> hours = new ArrayList<>();
        for (LocalDateTime hour = byHour.firstKey(); !hour.isAfter(byHour.lastKey()); hour = hour.plusHours(1)) {
            List<OrderMoment> inHour = byHour.getOrDefault(hour, List.of());
            BigDecimal total = inHour.stream().map(OrderMoment::total).reduce(BigDecimal.ZERO, BigDecimal::add);
            hours.add(new HourSales(hour, inHour.size(), PricingEngine.money(total)));
        }
        return hours;
    }

    private Order find(Long id) {
        return orders.findById(id).orElseThrow(() -> ApiException.notFound("Order " + id + " not found."));
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
